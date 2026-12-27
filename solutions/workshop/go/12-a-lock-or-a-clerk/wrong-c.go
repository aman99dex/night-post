package lowmere

import (
	"errors"
	"sync"
	"time"
)

var ErrTooFew = errors.New("not enough coins")

// Till keeps the coins of the customers. Many goroutines use it at the same time.
type Till struct {
	mutex sync.Mutex // protects coins
	coins map[string]int
}

func NewTill() *Till {
	return &Till{coins: map[string]int{}}
}

// Add puts coins into the purse of a customer and tells how many are in it now.
func (t *Till) Add(name string, coins int) int {
	t.mutex.Lock()
	defer t.mutex.Unlock()
	t.coins[name] += coins
	return t.coins[name]
}

// Move takes coins from one customer and gives them to another. It is one step for everybody else.
// When there are not enough coins, it returns ErrTooFew and nothing changes.
func (t *Till) Move(from, to string, coins int) error {
	t.mutex.Lock()
	defer t.mutex.Unlock()
	if t.coins[from] < coins {
		return ErrTooFew
	}
	t.coins[from] -= coins
	t.coins[to] += coins
	return nil
}

// Sum tells how many coins these customers have together, at one moment.
func (t *Till) Sum(names ...string) int {
	t.mutex.Lock()
	defer t.mutex.Unlock()
	sum := 0
	for _, name := range names {
		sum += t.coins[name]
	}
	return sum
}

const (
	fullSack = 10
	longWait = time.Second
)

// Post collects letters in a sack. A sack leaves with `send` when it has fullSack letters,
// or when its first letter has waited for longWait. There is one cart, so sacks leave one after the other, in order.
type Post struct {
	letters chan string
	done    chan struct{}
	send    func(sack []string)
}

// NewPost opens the post office. send can be slow, and it may keep the sack.
func NewPost(send func(sack []string)) *Post {
	p := &Post{letters: make(chan string), done: make(chan struct{}), send: send}
	go p.clerk()
	return p
}

// clerk is the only one who touches the sack, so the sack needs no lock.
func (p *Post) clerk() {
	defer close(p.done)
	var sack []string
	var late <-chan time.Time // nil is never ready: no letter, no timer
	leave := func() {
		if len(sack) > 0 {
			p.send(sack)
		}
		sack, late = sack[:0], nil // the old sack still belongs to the cart
	}
	for {
		select {
		case letter, open := <-p.letters:
			if !open {
				leave()
				return
			}
			if len(sack) == 0 {
				late = time.After(longWait)
			}
			if sack = append(sack, letter); len(sack) == fullSack {
				leave()
			}
		case <-late:
			leave()
		}
	}
}

// Drop puts a letter into the sack. It may wait while the cart is away.
func (p *Post) Drop(letter string) {
	p.letters <- letter
}

// Close sends what is left and returns when the last cart is back. Nobody drops a letter after that.
func (p *Post) Close() {
	close(p.letters)
	<-p.done
}

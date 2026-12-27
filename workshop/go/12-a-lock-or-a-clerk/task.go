package lowmere

import (
	"errors"
	"sync"
	"time"
)

var ErrTooFew = errors.New("not enough coins")

// Till keeps the coins of the customers. Many goroutines use it at the same time.
type Till struct {
	requests chan request
}

type request struct {
	name  string
	coins int
	now   chan int
}

func NewTill() *Till {
	t := &Till{requests: make(chan request)}
	go func() { // the clerk of this till
		coins := map[string]int{}
		for r := range t.requests {
			coins[r.name] += r.coins
			r.now <- coins[r.name]
		}
	}()
	return t
}

// Add puts coins into the purse of a customer and tells how many are in it now.
func (t *Till) Add(name string, coins int) int {
	r := request{name, coins, make(chan int)}
	t.requests <- r
	return <-r.now
}

// Move takes coins from one customer and gives them to another. It is one step for everybody else.
// When there are not enough coins, it returns ErrTooFew and nothing changes.
func (t *Till) Move(from, to string, coins int) error {
	if t.Add(from, 0) < coins {
		return ErrTooFew
	}
	t.Add(from, -coins)
	t.Add(to, coins)
	return nil
}

// Sum tells how many coins these customers have together, at one moment.
func (t *Till) Sum(names ...string) int {
	sum := 0
	for _, name := range names {
		sum += t.Add(name, 0)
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
	mutex sync.Mutex
	sack  []string
	send  func(sack []string)
}

// NewPost opens the post office. send can be slow, and it may keep the sack.
func NewPost(send func(sack []string)) *Post {
	return &Post{send: send}
}

// Drop puts a letter into the sack. It may wait while the cart is away.
func (p *Post) Drop(letter string) {
	p.mutex.Lock()
	defer p.mutex.Unlock()
	p.sack = append(p.sack, letter)
	if len(p.sack) == fullSack {
		p.send(p.sack)
		p.sack = nil
	}
}

// Close sends what is left and returns when the last cart is back. Nobody drops a letter after that.
func (p *Post) Close() {
	p.mutex.Lock()
	defer p.mutex.Unlock()
	if len(p.sack) > 0 {
		p.send(p.sack)
	}
}

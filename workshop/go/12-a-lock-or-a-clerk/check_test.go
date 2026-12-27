package lowmere

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

const lockedTwice = "Somebody uses the till and waits forever. Does a method lock the mutex and then call another method that locks it too?"

func TestTill(t *testing.T) {
	within(3*time.Second, lockedTwice, func() { quietDay() })
}

func quietDay() {
	till := NewTill()
	if a, b := till.Add("Ann", 5), till.Add("Ann", 2); a != 5 || b != 7 {
		quit("Add(\"Ann\", 5) and then Add(\"Ann\", 2) gave %d and %d, but it should be 5 and 7.", a, b)
	}
	if err := till.Move("Ann", "Bo", 3); err != nil || till.Sum("Ann") != 4 || till.Sum("Bo") != 3 {
		quit("Ann has 7 coins, then Move(\"Ann\", \"Bo\", 3). The error is %v, Ann has %d and Bo has %d. It should be <nil>, 4 and 3.", err, till.Sum("Ann"), till.Sum("Bo"))
	}
	if err := till.Move("Ann", "Bo", 5); !errors.Is(err, ErrTooFew) || till.Sum("Ann") != 4 || till.Sum("Bo") != 3 {
		quit("Ann has 4 coins, then Move(\"Ann\", \"Bo\", 5). The error is %v, Ann has %d and Bo has %d. It should be ErrTooFew, 4 and 3.", err, till.Sum("Ann"), till.Sum("Bo"))
	}
}

func TestTillInTheRush(t *testing.T) {
	till := NewTill()
	till.Add("Ann", 1000)
	stop := time.Now().Add(400 * time.Millisecond)
	var group sync.WaitGroup
	var bad atomic.Int64
	bad.Store(-1)
	within(6*time.Second, lockedTwice, func() {
		for _, pair := range [][2]string{{"Ann", "Bo"}, {"Bo", "Ann"}, {"Ann", "Bo"}} {
			group.Go(func() {
				for time.Now().Before(stop) {
					till.Move(pair[0], pair[1], 1)
				}
			})
		}
		for range 3 {
			group.Go(func() {
				for time.Now().Before(stop) && bad.Load() < 0 {
					if sum := till.Sum("Ann", "Bo"); sum != 1000 {
						bad.Store(int64(sum))
					}
				}
			})
		}
		group.Wait()
	})
	if n := bad.Load(); n >= 0 {
		t.Fatalf("Ann and Bo have 1000 coins together and send them to each other all day.\nSomebody asked for the sum and got %d. He looked in the middle of a Move, or a Move happened in the middle of his Sum.\n"+
			"Taking, giving and counting must each be one step for everybody else.", n)
	}
	till.Add("Cy", 500)
	var ok atomic.Int64
	for range 4 {
		group.Go(func() {
			for range 400 {
				if till.Move("Cy", "Di", 1) == nil {
					ok.Add(1)
				}
			}
		})
	}
	group.Wait()
	if ok.Load() != 500 || till.Sum("Cy") != 0 {
		t.Fatalf("Cy has 500 coins, and 4 goroutines try to move 400 each. %d moves went well, and Cy has %d now. It should be 500 and 0.", ok.Load(), till.Sum("Cy"))
	}
}

func TestTillLeavesNobodyBehind(t *testing.T) {
	for range 100 {
		NewTill().Add("Ann", 1)
	}
	time.Sleep(20 * time.Millisecond)
	if still := stuck(); still != "" {
		t.Fatalf("The numbers are right. But 100 tills were opened, used and forgotten, and their clerks are still there.\n%s\n"+
			"A few numbers that belong together need a lock, and a lock needs no goroutine.", still)
	}
}

// cart remembers what it got, when, and if two were on the way at the same time.
type cart struct {
	start time.Time
	slow  time.Duration
	away  atomic.Int32
	sacks [][]string
	first []string
	at    []time.Duration
}

func (c *cart) send(sack []string) {
	if c.away.Add(1) > 1 {
		quit("A sack left while the cart was still away with another one. There is only one cart.")
	}
	defer c.away.Add(-1)
	c.sacks, c.first, c.at = append(c.sacks, sack), append(c.first, strings.Join(sack, " ")), append(c.at, time.Since(c.start))
	time.Sleep(c.slow)
}

func (c *cart) left(about string, want ...string) {
	synctest.Wait() // until everybody has done what can be done now
	got := []string{}
	for i, sack := range c.first {
		got = append(got, fmt.Sprintf("after %v: %s", c.at[i], sack))
	}
	if !slices.Equal(got, want) {
		quit("%s\n  These sacks left:\n    %s\n  It should be:\n    %s", about, strings.Join(got, "\n    "), strings.Join(want, "\n    "))
	}
	for i, sack := range c.sacks {
		if now := strings.Join(sack, " "); now != c.first[i] {
			quit("%s\nSack number %d left with the letters %q. Later the same slice says %q.\n"+
				"The new letters were written into the array of a sack that is already on its way. Start each sack with a new slice.", about, i+1, c.first[i], now)
		}
	}
}

func post(t *testing.T, slow time.Duration, day func(*Post, *cart)) {
	synctest.Test(t, func(t *testing.T) {
		c := &cart{start: time.Now(), slow: slow}
		p := NewPost(c.send)
		within(24*time.Hour, "Drop or Close waits forever.", func() { day(p, c) })
		time.Sleep(time.Hour)
		synctest.Wait()
		if still := stuck(); still != "" {
			quit("The post office was closed an hour ago, and somebody is still there.\n%s", still)
		}
	})
}

func TestPost(t *testing.T) {
	post(t, 0, func(p *Post, c *cart) {
		time.Sleep(500 * time.Millisecond)
		p.Drop("a")
		time.Sleep(300 * time.Millisecond)
		p.Drop("b")
		time.Sleep(time.Hour)
		about := "Letter a comes after 0.5 seconds, letter b 0.3 seconds later, and then nobody."
		c.left(about+" The first letter may wait for 1 second.", "after 1.5s: a b")
		p.Drop("c")
		time.Sleep(time.Hour)
		c.left(about+" An hour later comes letter c.", "after 1.5s: a b", "after 1h0m1.8s: c")
		p.Close()
		c.left(about+" An hour later comes letter c. Then the office closes, with an empty sack.", "after 1.5s: a b", "after 1h0m1.8s: c")
	})
	post(t, 0, func(p *Post, c *cart) {
		for _, letter := range strings.Fields("a b c d e f g h i j k l") {
			p.Drop(letter)
		}
		time.Sleep(200 * time.Millisecond)
		p.Close()
		c.left("12 letters come at once, and 0.2 seconds later the office closes. A full sack has 10 letters.", "after 0s: a b c d e f g h i j", "after 200ms: k l")
	})
	post(t, 0, func(p *Post, c *cart) {
		time.Sleep(900 * time.Millisecond)
		for _, letter := range strings.Fields("a b c d e f g h i j") {
			p.Drop(letter)
		}
		time.Sleep(700 * time.Millisecond)
		p.Drop("k")
		time.Sleep(time.Minute)
		c.left("10 letters come after 0.9 seconds and leave at once. Letter k comes after 1.6 seconds, into a new sack, and may wait for 1 second.",
			"after 900ms: a b c d e f g h i j", "after 2.6s: k")
		p.Close()
	})
	post(t, 3*time.Second, func(p *Post, c *cart) {
		for _, letter := range strings.Fields("a b c d e f g h i j k l m n o p q r s t u v") {
			p.Drop(letter)
		}
		p.Close()
		if c.away.Load() > 0 || len(c.sacks) != 3 {
			quit("22 letters, and the cart needs 3 seconds for each sack. Close came back after %v, and the last cart was not back yet.", time.Since(c.start))
		}
		c.left("22 letters come at once, and the cart needs 3 seconds for each sack. Then the office closes.",
			"after 0s: a b c d e f g h i j", "after 3s: k l m n o p q r s t", "after 6s: u v")
	})
}

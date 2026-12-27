package lowmere

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

// try asks n times at this moment and tells how many got through.
func try(n int, allow func() bool) (passed int) {
	for range n {
		if allow() {
			passed++
		}
	}
	return passed
}

func noStaff() {
	synctest.Wait()
	if still := stuck(); still != "" {
		quit("A limiter or a gate has goroutines of its own, and nobody ever sends them home.\n%s\n"+
			"You do not need one. When somebody asks, look at the clock and work out how much has come back since the last time.", still)
	}
}

func TestAllow(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		l := NewLimiter(10, 10)
		if n := try(15, l.Allow); n != 10 {
			quit("NewLimiter(10, 10): 15 people come at once, after a quiet time. %d got through, and it should be 10.", n)
		}

		l = NewLimiter(10, 10)
		first := try(1, l.Allow)
		time.Sleep(900 * time.Millisecond)
		first += try(9, l.Allow)
		time.Sleep(101 * time.Millisecond)
		if second := try(20, l.Allow); first != 10 || second > 2 {
			quit("NewLimiter(10, 10), 10 people a second:\n    after 0s     1 person\n    after 0.9s   9 more. %d of these 10 got through\n    after 1.001s 20 more. %d of them got through, and at most 2 may\n"+
				"Between 0.9 and 1.001 seconds that is %d people in a tenth of a second.\n"+
				"The counter starts at zero when a second is over. Who comes just before and just after that moment, passes twice.", first, second, first-1+second)
		}

		l = NewLimiter(10, 10)
		try(10, l.Allow)
		passed := 0
		for range 1000 {
			time.Sleep(10 * time.Millisecond)
			passed += try(1, l.Allow)
		}
		if passed < 99 || passed > 101 {
			quit("NewLimiter(10, 10), and all 10 are used up. Then somebody tries every 10 milliseconds, for 10 seconds.\n%d got through, and it should be 100.\n"+
				"In 10 milliseconds a tenth of a place comes back. What happens to it, when somebody asks in between?", passed)
		}

		l = NewLimiter(10, 10)
		try(10, l.Allow)
		time.Sleep(500 * time.Millisecond)
		if n := try(10, l.Allow); n < 4 || n > 6 {
			quit("NewLimiter(10, 10), and all 10 are used up. Half a second later 10 more come. %d got through, and it should be 5: places come back little by little.", n)
		}
		time.Sleep(time.Hour)
		if n := try(100, l.Allow); n != 10 {
			quit("NewLimiter(10, 10): nobody comes for an hour, and then 100 people at once. %d got through, and it should be 10. Free places do not pile up above the burst.", n)
		}

		l = NewLimiter(0.5, 1)
		now := try(3, l.Allow)
		time.Sleep(1900 * time.Millisecond)
		early := try(1, l.Allow)
		time.Sleep(200 * time.Millisecond)
		if late := try(2, l.Allow); now != 1 || early != 0 || late != 1 {
			quit("NewLimiter(0.5, 1), one person every 2 seconds. After 0s, 1.9s and 2.1s there got %d, %d and %d people through. It should be 1, 0 and 1.", now, early, late)
		}
		noStaff()
	})
}

func TestAllowInTheRush(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		for range 50 {
			l := NewLimiter(1, 1000)
			var passed atomic.Int64
			var group sync.WaitGroup
			for range 8 {
				group.Go(func() { passed.Add(int64(try(500, l.Allow))) })
			}
			group.Wait()
			if n := passed.Load(); n != 1000 {
				quit("NewLimiter(1, 1000): 8 goroutines ask 500 times each, at the same moment. %d got through, and it should be 1000. Two of them saw the same last place.", n)
			}
		}
	})
}

func TestWait(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		l := NewLimiter(10, 5)
		start := time.Now()
		var group sync.WaitGroup
		var mutex sync.Mutex
		times := []time.Duration{}
		within(time.Hour, "NewLimiter(10, 5): 25 people call Wait, and some of them wait forever.", func() {
			for range 25 {
				group.Go(func() {
					if err := l.Wait(t.Context()); err != nil {
						quit("Wait returned %v, but the context has not ended.", err)
					}
					mutex.Lock()
					defer mutex.Unlock()
					times = append(times, time.Since(start))
				})
			}
			group.Wait()
		})
		for i, at := range times {
			want := time.Duration(max(0, i-4)) * 100 * time.Millisecond
			if at < want-time.Millisecond || at > want+50*time.Millisecond {
				quit("NewLimiter(10, 5): 25 people call Wait at the same time. Number %d got through after %v, and it should be after %v.", i+1, at, want)
			}
		}

		l = NewLimiter(1, 1)
		l.Allow()
		ctx, cancel := context.WithCancel(t.Context())
		time.AfterFunc(300*time.Millisecond, cancel)
		start = time.Now()
		var err error
		within(time.Hour, "Wait never comes back.", func() { err = l.Wait(ctx) })
		if took := time.Since(start); !errors.Is(err, context.Canceled) || took > 300*time.Millisecond {
			quit("NewLimiter(1, 1), the one place is taken. Somebody calls Wait, and after 0.3 seconds his context is cancelled.\nWait came back after %v with %v. It should be 300ms and %q.", took, err, context.Canceled)
		}
		time.Sleep(710 * time.Millisecond)
		if !l.Allow() {
			quit("NewLimiter(1, 1), the one place is taken. Somebody waits for the next one, and gives up after 0.3 seconds.\nAfter 1 second the place is free again, but Allow says no. Who gave up still has a place in the line.")
		}
	})
}

func TestGate(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		g := NewGate(1, 5)
		ann := func() bool { return g.Allow("Ann") }
		if a, b := try(100, ann), try(5, func() bool { return g.Allow("Bo") }); a != 5 || b != 5 {
			quit("NewGate(1, 5): Ann comes 100 times, then Bo 5 times. %d and %d got through, and it should be 5 and 5.", a, b)
		}

		busy = "Many goroutines use one Gate, or many customers come. Is there a walk over all customers for each single one?"
		var group sync.WaitGroup
		for i := range 8 {
			group.Go(func() {
				for j := range 5000 {
					g.Allow(fmt.Sprint("customer ", i, " ", j))
				}
			})
		}
		group.Wait()
		if n := try(100, ann); n != 0 {
			quit("NewGate(1, 5): Ann has used up her 5 places. Then 40,000 others come in the same moment, and Ann tries again. %d more got through.\n"+
				"The gate forgot her too early, and a new customer has all 5 places. A crowd of other people must not give her new places.", n)
		}
		time.Sleep(3 * time.Second)
		g.Allow("Cy")
		if n := try(100, ann); n < 2 || n > 4 {
			quit("NewGate(1, 5): Ann has used up her 5 places. 3 seconds later, 3 places are back. She tries 100 times, and %d got through.", n)
		}

		passed := 0
		for range 30 {
			passed += try(20, func() bool { return g.Allow("Dora") })
			time.Sleep(700 * time.Millisecond)
		}
		if passed < 23 || passed > 27 {
			quit("NewGate(1, 5): Dora pushes at the door 20 times every 0.7 seconds, for 21 seconds. %d got through, and it should be 25: the 5 places of the beginning, and 1 more in each second.\n"+
				"Is she sometimes thrown out of the book while her bucket is not full? A new customer has all 5 places.", passed)
		}

		for range 3 { // some people keep coming, so the gate has a chance to clean up
			time.Sleep(time.Hour)
			g.Allow("Bo")
		}
		if n := g.Known(); n > 10 {
			quit("40,000 customers came once. Three hours later, the gate still remembers %d of them. Each new name costs memory, and anybody can invent names.\n"+
				"After 5 seconds of rest a limiter is full again. Then it says the same as a new one, and can go.", n)
		}
		noStaff()
	})
}

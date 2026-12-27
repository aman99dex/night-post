package lowmere

import (
	"context"
	"errors"
	"fmt"
	"runtime"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// yard counts what hangs in the air.
type yard struct {
	sync.Mutex
	now, most, started, routines int
}

func (y *yard) up() {
	y.Lock()
	defer y.Unlock()
	y.now++
	y.started++
	y.most = max(y.most, y.now)
	y.routines = max(y.routines, runtime.NumGoroutine())
}

func (y *yard) down() {
	y.Lock()
	defer y.Unlock()
	y.now--
}

func numbered(n int) []string {
	list := make([]string, n)
	for i := range list {
		list[i] = fmt.Sprint("crate ", i)
	}
	return list
}

func seconds(crate int) int { return 1 + crate*2%5 }

func TestAllGoesWell(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		for _, c := range []struct {
			crates, cranes int
		}{{40, 4}, {3, 8}, {5, 1}, {0, 4}, {2000, 4}} {
			// Crates need 1, 3, 5, 2, 4 seconds and so on. When no crane is idle while a crate waits, this is the longest it can take, in any order.
			all := 0
			for i := range c.crates {
				all += seconds(i)
			}
			limit := time.Duration(all+5*(c.cranes-1)) * time.Second / time.Duration(c.cranes)
			about := fmt.Sprintf("%d crates and %d cranes:", c.crates, c.cranes)
			y, crates := &yard{}, numbered(c.crates)
			before := runtime.NumGoroutine()
			start := time.Now()
			var got []int
			var err error
			within(time.Hour, about+" Unload never comes back.", func() {
				got, err = Unload(t.Context(), crates, c.cranes, func(ctx context.Context, crate string) (int, error) {
					y.up()
					defer y.down()
					var i int
					fmt.Sscanf(crate, "crate %d", &i)
					time.Sleep(time.Duration(seconds(i)) * time.Second)
					return i * 10, nil
				})
			})
			took := time.Since(start)
			if y.most > c.cranes {
				quit("%s at one moment %d crates hung in the air.", about, y.most)
			}
			if err != nil || len(got) != c.crates {
				quit("%s everything went well, but Unload gave %d weights and the error %v.", about, len(got), err)
			}
			for i, w := range got {
				if w != i*10 {
					quit("%s crate %d weighs %d, but Unload says %d in its place. The weights must be in the order of the crates.", about, i, i*10, w)
				}
			}
			if took > limit {
				quit("%s Unload needed %v. It can never take longer than %v when each free crane takes the next crate at once.\nSome crates need 5 seconds and some 1. Does a crane that is done wait for the others?", about, took, limit)
			}
			if y.routines-before > c.cranes+20 {
				quit("%s at one moment there were %d goroutines. Most of them only wait for a crane. A few workers who take one crate after the other are enough.", about, y.routines-before)
			}
		}
	})
}

var errRope = errors.New("the rope broke")

func TestARopeBreaks(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		y, crates := &yard{}, numbered(40)
		start := time.Now()
		var err error
		within(time.Hour, "40 crates, 4 cranes. The rope of crate 5 breaks. Unload never comes back.", func() {
			_, err = Unload(t.Context(), crates, 4, func(ctx context.Context, crate string) (int, error) {
				y.up()
				defer y.down()
				switch crate {
				case "crate 5":
					time.Sleep(time.Second)
					return 0, errRope
				case "crate 6": // this one looks at the context, and is done first
					select {
					case <-ctx.Done():
						return 0, ctx.Err()
					case <-time.After(time.Minute):
						quit("40 crates, 4 cranes. The rope of crate 5 broke, and crate 6 hung in the air for a whole minute more.\nIts context was never cancelled.")
					}
				case "crate 7": // this one is heavy and cannot be stopped
					time.Sleep(5 * time.Second)
				default:
					time.Sleep(time.Second)
				}
				return 1, nil
			})
		})
		about := "40 crates, 4 cranes. After 2 seconds the rope of crate 5 breaks, while crates 4 to 7 hang in the air.\n"
		if y.started > 12 {
			quit(about+"But %d crates were lifted in total. After an error no new crate may be started.", y.started)
		}
		if err == nil {
			quit(about + "But Unload returned no error.")
		}
		if y.now > 0 {
			quit(about+"Unload came back after %v, and %d crates still hang in the air. Wait for them before you return.", time.Since(start), y.now)
		}
		if !errors.Is(err, errRope) {
			quit(about+"Unload returned the error %q. That is only what happened to the others afterwards. The first error was %q.", err, errRope)
		}
	})
}

func TestTheCaptainSaysStop(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		captain, cancel := context.WithTimeout(t.Context(), 2500*time.Millisecond)
		defer cancel()
		y := &yard{}
		start := time.Now()
		var err error
		about := "40 crates, 4 cranes, 1 second for each crate. After 2.5 seconds the context of the captain ends.\n"
		within(time.Hour, about+"Unload never comes back.", func() {
			_, err = Unload(captain, numbered(40), 4, func(ctx context.Context, crate string) (int, error) {
				y.up()
				defer y.down()
				time.Sleep(time.Second)
				if captain.Err() != nil && ctx.Err() == nil {
					quit(about + "But the lifts that still run do not hear of it: their context is still open. Make it from the context of the captain, and not from context.Background().")
				}
				return 1, nil
			})
		})
		if y.started > 12 {
			quit(about+"But %d crates were lifted in total. It should be 12.", y.started)
		}
		if took := time.Since(start); y.now > 0 || took < 3*time.Second {
			quit(about+"Unload came back after %v, while %d crates were in the air.", took, y.now)
		}
		if !errors.Is(err, context.DeadlineExceeded) {
			quit(about+"Not all crates are on the quay, but the error is %v. It should be %q.", err, context.DeadlineExceeded)
		}
	})
}

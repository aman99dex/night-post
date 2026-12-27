package lowmere

import (
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

// pier sends the ships with a pause before each one, and closes at the end when it should. It gives up when stop is closed.
func pier(stop chan struct{}, pause time.Duration, end bool, ships ...string) <-chan string {
	out := make(chan string)
	go func() {
		for _, ship := range ships {
			time.Sleep(pause)
			select {
			case out <- ship:
			case <-stop:
				return
			}
		}
		if end {
			close(out)
		}
	}()
	return out
}

func watch(t *testing.T, why string, ships <-chan string, horn chan struct{}, after time.Duration, want ...string) {
	start := time.Now()
	var got []string
	within(24*time.Hour, why+"\nWatch should come back after "+after.String()+", but it waits forever.", func() { got = Watch(ships, horn, 10*time.Second) })
	if !slices.Equal(got, want) {
		quit("%s\nWatch gave %q, but it should be %q.", why, got, want)
	}
	if took := time.Since(start); took != after {
		quit("%s\nWatch came back after %v, but it should be after %v.", why, took, after)
	}
}

func TestWatch(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		stop, silent := make(chan struct{}), make(chan struct{})
		busy = "Three ships come, and the channel is closed. A closed channel is always ready: each receive gives \"\" at once, for ever.\n`ship, ok := <-ships` tells the difference."
		watch(t, "Three ships come, 2 seconds apart, and then the channel is closed.", pier(stop, 2*time.Second, true, "Tern", "Gull", "Rook"), silent, 6*time.Second, "Tern", "Gull", "Rook")
		busy = "Is there a loop that never ends? A select with a default does not wait."

		horn := make(chan struct{})
		time.AfterFunc(5*time.Second, func() { close(horn) })
		watch(t, "Ships come every 2 seconds, and the horn sounds after 5.", pier(stop, 2*time.Second, true, "Tern", "Gull", "Rook", "Heron"), horn, 5*time.Second, "Tern", "Gull")

		watch(t, "Two ships come, 1 second apart, and then nobody. The channel stays open. The patience is 10 seconds.", pier(stop, time.Second, false, "Tern", "Gull"), silent, 12*time.Second, "Tern", "Gull")

		watch(t, "Four ships come, 8 seconds apart, and then the channel is closed. The patience is 10 seconds, and each ship starts it again.", pier(stop, 8*time.Second, true, "Tern", "Gull", "Rook", "Heron"), silent, 32*time.Second, "Tern", "Gull", "Rook", "Heron")
		close(stop)
	})
}

// merge calls Merge, which must come back at once.
func merge(piers ...<-chan string) (all <-chan string) {
	within(24*time.Hour, "Merge does not come back. It must return the channel first, because nobody can read from it before that.", func() { all = Merge(piers...) })
	return all
}

func TestMerge(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		stop := make(chan struct{})
		start := time.Now()
		all := merge(pier(stop, time.Hour, true, "Whale"), pier(stop, time.Second, true, "Tern", "Gull"), pier(stop, time.Minute, true, "Rook"))
		for _, c := range []struct {
			ship string
			at   time.Duration
		}{{"Tern", time.Second}, {"Gull", 2 * time.Second}, {"Rook", time.Minute}, {"Whale", time.Hour}} {
			var got string
			within(24*time.Hour, "Merge of three piers: the "+c.ship+" never came through.", func() { got = <-all })
			if at := time.Since(start); got != c.ship || at != c.at {
				quit("Merge of three piers: the first one is silent for an hour, the others are not.\n"+
					"The next ship should be %q after %v, but it was %q after %v.\nA pier that is silent must not hold up the others.", c.ship, c.at, got, at)
			}
		}
		end := func(what string, all <-chan string) {
			within(24*time.Hour, what+", but the channel of Merge is still open. Whoever says `for ship := range all` waits forever.", func() {
				if ship, open := <-all; open {
					quit("%s, but one more ship came through: %q.", what, ship)
				}
			})
		}
		end("All three piers are closed", all)
		end("There are no piers at all", merge())

		// Many ships at the same moment, and a reader who takes his time.
		many := []<-chan string{}
		for range 20 {
			many = append(many, pier(stop, 0, true, "a", "b", "c", "d", "e"))
		}
		all, count := merge(many...), map[string]int{}
		within(24*time.Hour, "20 piers with 5 ships each: the channel of Merge was never closed.", func() {
			for ship := range all {
				time.Sleep(time.Second)
				count[ship]++
			}
		})
		for ship, n := range count {
			if n != 20 {
				quit("20 piers sent ship %q, but %d came through.", ship, n)
			}
		}
		if len(count) != 5 {
			quit("20 piers sent the ships a to e. Only %d of the 5 names came through.", len(count))
		}
		synctest.Wait()
		if still := stuck(); still != "" {
			quit("Everything has arrived and all channels are closed, but goroutines of Merge are still there.\n%s", still)
		}
	})
}

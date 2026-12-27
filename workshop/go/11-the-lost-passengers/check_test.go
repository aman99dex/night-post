package lowmere

import (
	"sync"
	"testing"
	"time"
)

func TestScenes(t *testing.T) {
	right, wrong := map[string]bool{"A": true, "B": false, "C": true, "D": false, "E": true, "F": false, "G": true}, 0
	for scene, race := range right {
		answer, given := HasRace[scene]
		if !given {
			t.Fatalf("HasRace has no answer for scene %s.", scene)
		}
		if answer != race {
			wrong++
		}
	}
	if wrong > 0 {
		t.Fatalf("Reading scenes.go: 7 answers, and the number of wrong ones is %d. The check does not say which.\n"+
			"For each scene: which variable do two goroutines share? Does one of them write? What makes one wait for the other?", wrong)
	}
}

func TestTurnstile(t *testing.T) {
	const people, each = 8, 500
	var turnstile Turnstile
	within(5*time.Second, "The people at the turnstile wait forever. Does a function lock the same mutex twice, or forget to unlock?", func() {
		var group sync.WaitGroup
		for range people {
			group.Go(func() {
				for range each {
					turnstile.Enter("north")
				}
			})
		}
		group.Wait()
		if got := turnstile.PerGate()["north"]; got != people*each {
			quit("%d goroutines counted %d passengers each. The book says %d and not %d.\n"+
				"Two of them read the same old number, both added one, and both wrote the same new number.", people, each, got, people*each)
		}
	})
	if n := turnstile.book.clashes.Load(); n > 0 {
		t.Fatalf("The number is right this time, but %d times somebody was at the book while another one was writing.", n)
	}

	mine := turnstile.PerGate()
	mine["north"] = 0
	if got := turnstile.PerGate()["north"]; got != people*each {
		t.Fatalf("Somebody took the numbers from PerGate and changed them, and now the turnstile itself says %d.\n"+
			"PerGate gave away the map of the book. The lock is open again when others read it, so give them a copy.", got)
	}

	within(5*time.Second, "Counting and reading at the same time never ends.", func() {
		var group sync.WaitGroup
		for range 2 {
			group.Go(func() {
				for range each {
					turnstile.Enter("south")
				}
			})
			group.Go(func() {
				for range each {
					_ = turnstile.PerGate()["south"]
				}
			})
		}
		group.Wait()
	})
	if n := turnstile.book.clashes.Load(); n > 0 {
		t.Fatalf("One goroutine counts, another one asks PerGate. %d times somebody read the book while another one was writing. Readers need the lock too.", n)
	}
}

package lowmere

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

// polite looks at the context, stubborn does not.
func polite(after time.Duration, answer string, err error, stopped *atomic.Int32) Runner {
	return func(ctx context.Context, question string) (string, error) {
		select {
		case <-time.After(after):
			return answer, err
		case <-ctx.Done():
			stopped.Add(1)
			return "", ctx.Err()
		}
	}
}

func stubborn(after time.Duration, answer string, err error) Runner {
	return func(ctx context.Context, question string) (string, error) {
		time.Sleep(after)
		return answer, err
	}
}

var errLost = errors.New("lost the way")

func ask(about string, ctx context.Context, runners []Runner, answer string, want error, after time.Duration) {
	var got string
	var err error
	start := time.Now()
	within(24*time.Hour, about+"\nAsk waits forever.", func() { got, err = Ask(ctx, "Where is the horse?", runners) })
	if took := time.Since(start); got != answer || !errors.Is(err, want) || took != after {
		quit("%s\n  Ask gave      %q, %v, after %v\n  It should be  %q, %v, after %v", about, got, err, took, answer, want, after)
	}
	time.Sleep(48 * time.Hour) // everybody has time to come home
	synctest.Wait()
	if still := stuck(); still != "" {
		quit("%s\nAsk gave the right answer. Two days later, everybody is home, and there are still goroutines of this call.\n%s\nThey will stand there until the program ends, and the next call leaves more of them.", about, still)
	}
}

func TestAsk(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var stopped atomic.Int32
		ask("Three runners. The answers come after 1, 2 and 3 seconds.", t.Context(),
			[]Runner{stubborn(2*time.Second, "in the shed", nil), stubborn(time.Second, "on the ferry", nil), stubborn(3*time.Second, "sold", nil)},
			"on the ferry", nil, time.Second)
		ask("Two runners. The first gets lost after 1 second, the second has an answer after 2.", t.Context(),
			[]Runner{stubborn(time.Second, "", errLost), stubborn(2*time.Second, "in the shed", nil)}, "in the shed", nil, 2*time.Second)
		ask("Three runners. One has the answer after 1 second, and the two others would need an hour.", t.Context(),
			[]Runner{polite(time.Hour, "sold", nil, &stopped), polite(time.Second, "on the ferry", nil, &stopped), polite(time.Hour, "sold", nil, &stopped)},
			"on the ferry", nil, time.Second)
		if stopped.Load() != 2 {
			quit("One runner has the answer after 1 second, and two others would need an hour. They look at their context, but it was never cancelled, so they ran for the whole hour.")
		}
		ask("Three runners, and all get lost.", t.Context(),
			[]Runner{stubborn(time.Second, "", errLost), stubborn(3*time.Second, "", errLost), stubborn(2*time.Second, "", errLost)}, "", ErrNobody, 3*time.Second)
		ask("There are no runners.", t.Context(), nil, "", ErrNobody, 0)
		ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
		defer cancel()
		ask("Two runners need a minute and do not look at the context. The caller has a deadline of 5 seconds.", ctx,
			[]Runner{stubborn(time.Minute, "sold", nil), stubborn(time.Minute, "", errLost)}, "", context.DeadlineExceeded, 5*time.Second)
	})
}

func TestTickets(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithCancel(t.Context())
		tickets := Tickets(ctx)
		for want := 1; want <= 3; want++ {
			within(time.Hour, "Tickets: no number comes.", func() {
				if got := <-tickets; got != want {
					quit("Tickets gave %d, but it should be %d.", got, want)
				}
			})
		}
		time.Sleep(time.Second)
		cancel()
		time.Sleep(time.Second)
		if still := stuck(); still != "" {
			quit("3 tickets were taken, and then the context was cancelled. The goroutine that writes the tickets is still there, with number 4 in its hand.\n%s", still)
		}
		within(time.Hour, "The context of Tickets is cancelled, but the channel was not closed. Whoever says `for n := range tickets` waits forever.", func() {
			if n, open := <-tickets; open {
				quit("The context of Tickets was cancelled long ago, but there came one more number: %d.", n)
			}
		})
	})
}

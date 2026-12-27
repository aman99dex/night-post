package lowmere

import (
	"context"
	"errors"
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

func TestWait(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		start := time.Now()
		if err := Wait(t.Context(), 5*time.Second); err != nil || time.Since(start) != 5*time.Second {
			quit("Wait(ctx, 5s) came back after %v with %v. Nobody said stop, so it should be 5s and <nil>.", time.Since(start), err)
		}
		ctx, cancel := context.WithCancel(t.Context())
		time.AfterFunc(2*time.Second, cancel)
		start = time.Now()
		err := Wait(ctx, time.Minute)
		if took := time.Since(start); took != 2*time.Second || !errors.Is(err, context.Canceled) {
			quit("Wait(ctx, 1m), and after 2 seconds ctx is cancelled. Wait came back after %v with %v.\nIt should be 2s and %q. time.Sleep cannot be woken up.", took, err, context.Canceled)
		}
	})
}

var errRope = errors.New("the rope broke")

type day struct {
	about  string
	crates []string
	needs  map[string]time.Duration // the usual crate needs 2 seconds
	broken string
	stop   time.Duration // the captain changes his mind
	limit  bool          // he said it before, as a deadline

	left []string
	took time.Duration
	err  error
}

func TestLoad(t *testing.T) {
	three := []string{"tea", "piano", "rope"}
	for _, d := range []day{
		{about: "Three crates, 2 seconds each, 1 second of rest between them.", crates: three, took: 8 * time.Second},
		{about: "The rope of the piano breaks after 2 seconds.", crates: three, broken: "piano", left: three[1:2], took: 8 * time.Second},
		{about: "The piano is stuck: it would need an hour. After 10 seconds the crane gives up on it and goes on.", crates: three,
			needs: map[string]time.Duration{"piano": time.Hour}, left: three[1:2], took: 16 * time.Second},
		{about: "The captain cancels after 4 seconds, while the piano hangs in the air.", crates: three,
			stop: 4 * time.Second, left: three[1:], took: 4 * time.Second, err: context.Canceled},
		{about: "The captain cancels after 2.5 seconds, while the crane rests.", crates: three,
			stop: 2500 * time.Millisecond, left: three[1:], took: 2500 * time.Millisecond, err: context.Canceled},
		{about: "The ship leaves after 4 seconds: ctx has a deadline. The piano hangs in the air, and nothing more can be lifted after that.", crates: three,
			stop: 4 * time.Second, limit: true, left: three[1:], took: 4 * time.Second, err: context.DeadlineExceeded},
		{about: "The ship leaves after 7 seconds: ctx has a deadline. The last crate hangs in the air.", crates: three,
			stop: 7 * time.Second, limit: true, left: three[2:], took: 7 * time.Second, err: context.DeadlineExceeded},
		{about: "The rope of the tea breaks. Then the captain cancels after 4 seconds, while the piano hangs in the air.", crates: three,
			broken: "tea", stop: 4 * time.Second, left: three, took: 4 * time.Second, err: context.Canceled},
		{about: "There is nothing to load."},
	} {
		synctest.Test(t, func(t *testing.T) { d.play() })
	}
}

func (d day) play() {
	ctx, cancel := context.WithCancel(context.Background())
	if d.limit {
		ctx, cancel = context.WithTimeout(context.Background(), d.stop)
	} else if d.stop > 0 {
		time.AfterFunc(d.stop, cancel)
	}
	defer cancel()
	start := time.Now()
	var before context.Context
	lift := func(c context.Context, crate string) error {
		if ctx.Err() != nil {
			quit("%s\nThe captain has said stop, and Load still lifts the next crate: %s.", d.about, crate)
		}
		if before != nil && before.Err() == nil {
			quit("%s\nThe crane lifts the %s, but the context of the crate before it is still open. Its timer runs on.\n"+
				"Call cancel when a crate is done. A `defer` in a loop waits until the whole function ends.", d.about, crate)
		}
		before = c
		need := 2 * time.Second
		if n := d.needs[crate]; n > 0 {
			need = n
		}
		select {
		case <-time.After(need):
			if crate == d.broken {
				return errRope
			}
			return nil
		case <-c.Done():
			return c.Err()
		}
	}
	var left []string
	var err error
	within(3*time.Hour, d.about+"\nLoad never comes back.", func() { left, err = Load(ctx, d.crates, lift) })
	took := time.Since(start)
	if took != d.took || !slices.Equal(left, d.left) || !errors.Is(err, d.err) {
		quit("%s\n  Load came back after %v, left %q, error: %v\n  It should be   after %v, left %q, error: %v", d.about, took, left, err, d.took, d.left, d.err)
	}
	if before != nil && before.Err() == nil {
		quit("%s\nLoad is done, but the context of the last crate is still open. Its timer runs on. Who calls cancel?", d.about)
	}
}

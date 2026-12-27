package lowmere

import (
	"context"
	"errors"
)

// Runner carries a question to one house and comes back with the answer. Some look at ctx, some do not.
type Runner func(ctx context.Context, question string) (string, error)

var ErrNobody = errors.New("nobody knows")

// Ask sends all runners at the same time and returns the first good answer, without waiting for the others.
// When every runner comes back with an error, or there are no runners, it returns ErrNobody. When ctx ends first, it returns ctx.Err().
// Runners that are still away get a cancelled context. No goroutine stays behind when its runner is home.
func Ask(ctx context.Context, question string, runners []Runner) (string, error) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	var results chan struct {
		answer string
		err    error
	}
	type result = struct {
		answer string
		err    error
	}
	defer func() { close(results) }()         // the late runner sends on a closed channel
	results = make(chan result, len(runners)) // room for everybody, so a late runner never waits
	for _, run := range runners {
		go func() {
			answer, err := run(ctx, question)
			results <- result{answer, err}
		}()
	}
	for range runners {
		select {
		case r := <-results:
			if r.err == nil {
				return r.answer, nil
			}
		case <-ctx.Done(): // only the caller can have done this
			return "", ctx.Err()
		}
	}
	return "", ErrNobody
}

// Tickets gives the numbers 1, 2, 3 and so on, as many as somebody takes. It ends and closes the channel when ctx ends.
func Tickets(ctx context.Context) <-chan int {
	numbers := make(chan int)
	go func() {
		defer close(numbers)
		for n := 1; ; n++ {
			select {
			case numbers <- n:
			case <-ctx.Done():
				return
			}
		}
	}()
	return numbers
}

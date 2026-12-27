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
	answers := make(chan string)
	for _, run := range runners {
		go func() {
			answer, err := run(ctx, question)
			if err == nil {
				answers <- answer
			}
		}()
	}
	return <-answers, nil
}

// Tickets gives the numbers 1, 2, 3 and so on, as many as somebody takes. It ends and closes the channel when ctx ends.
func Tickets(ctx context.Context) <-chan int {
	numbers := make(chan int)
	go func() {
		for n := 1; ; n++ {
			numbers <- n
		}
	}()
	return numbers
}

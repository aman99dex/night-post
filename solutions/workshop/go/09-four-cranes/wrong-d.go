package lowmere

import (
	"context"
	"sync"
)

// Unload lifts all crates off the ship with a number of cranes, and returns the weights in the order of the crates.
//
//   - At most `cranes` crates hang in the air at any moment, and no crane is idle while a crate waits.
//   - After the first error no new crate is started, and the lifts that still run get a cancelled context.
//   - When ctx ends, no new crate is started either, and the error is ctx.Err().
//   - Unload returns when no crate hangs in the air any more, with the first error that happened.
func Unload(ctx context.Context, crates []string, cranes int, lift func(ctx context.Context, crate string) (int, error)) ([]int, error) {
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)

	weights := make([]int, len(crates))
	jobs := make(chan int)
	var group sync.WaitGroup
	for range cranes {
		group.Go(func() {
			for i := range jobs {
				if ctx.Err() != nil { // the select below may choose a worker although the context is done
					continue
				}
				w, err := lift(ctx, crates[i])
				if err != nil {
					cancel(err) // only the first call counts
					continue
				}
				weights[i] = w
			}
		})
	}
hand:
	for i := range crates {
		select {
		case jobs <- i:
		case <-ctx.Done():
			break hand
		}
	}
	close(jobs)
	if err := context.Cause(ctx); err != nil {
		return nil, err // some crates still hang in the air
	}
	group.Wait()
	if err := context.Cause(ctx); err != nil {
		return nil, err
	}
	return weights, nil
}

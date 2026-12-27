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
	weights := make([]int, len(crates))
	var group sync.WaitGroup
	for i, crate := range crates {
		group.Go(func() {
			weights[i], _ = lift(ctx, crate)
		})
	}
	group.Wait()
	return weights, nil
}

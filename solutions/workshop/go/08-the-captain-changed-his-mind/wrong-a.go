package lowmere

import (
	"context"
	"errors"
	"time"
)

const (
	tooLong = 10 * time.Second // a crate that needs longer stays on the quay
	pause   = time.Second      // the crane rests between two crates
)

// Wait sleeps for d. When ctx ends earlier, it comes back at once with ctx.Err().
func Wait(ctx context.Context, d time.Duration) error {
	select {
	case <-time.After(d):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Load lifts the crates onto the ship, one after the other, with a pause between two of them.
//
// A crate that needs longer than tooLong, or whose lift fails, is left on the quay, and the work goes on.
// When ctx ends, the captain has changed his mind: Load stops at once and returns ctx.Err().
// left holds all crates that are not on the ship.
func Load(ctx context.Context, crates []string, lift func(ctx context.Context, crate string) error) (left []string, err error) {
	for i, crate := range crates {
		if i > 0 {
			if err := Wait(ctx, pause); err != nil {
				return append(left, crates[i:]...), err
			}
		}
		one, cancel := context.WithTimeout(ctx, tooLong)
		err := lift(one, crate)
		cancel()
		if errors.Is(err, context.Canceled) { // a deadline of the ship looks like a slow crate
			return append(left, crates[i:]...), ctx.Err()
		}
		if err != nil {
			left = append(left, crate)
		}
	}
	return left, nil
}

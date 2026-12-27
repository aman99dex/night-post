package lowmere

import (
	"errors"
	"fmt"
)

// The harbour itself. You do not need to change this file.

type Ship struct {
	Name  string
	Draft int // how many metres of water it needs
}

// ErrFull is one fixed error. Other code can compare with it.
var ErrFull = errors.New("the harbour is full")

// DepthError carries numbers. Any type with a method Error() string is an error.
type DepthError struct{ Need, Have int }

func (e DepthError) Error() string {
	return fmt.Sprintf("the ship needs %d metres of water and the deepest free berth has %d", e.Need, e.Have)
}

var errAsleep = errors.New("the harbour master is asleep")

// FindBerth gives the number of a free berth, or an error: ErrFull, a DepthError, or something else.
func FindBerth(ship Ship) (int, error) {
	switch {
	case ship.Name == "Night Heron":
		return 0, errAsleep
	case ship.Draft > 9:
		return 0, DepthError{Need: ship.Draft, Have: 9}
	case ship.Draft > 6:
		return 0, ErrFull
	}
	return ship.Draft + 1, nil
}

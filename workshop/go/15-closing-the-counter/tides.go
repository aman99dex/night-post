package lowmere

import (
	"context"
	"errors"
)

// Tides knows the next tide of each harbour. The real one asks another service over the network, so it can be slow, and it can fail.
// You do not need to change this file.
type Tides interface {
	Next(ctx context.Context, harbour string) (string, error)
}

// ErrNoHarbour means: there is no harbour with this name. The error can be wrapped.
var ErrNoHarbour = errors.New("no such harbour")

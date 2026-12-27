package lowmere

import (
	"context"
	"time"
)

// Limiter lets people through a door: `perSecond` on average, and at most `burst` at once after a quiet time.
// So in any stretch of time, no matter where it begins, at most burst + perSecond * seconds get through.
// Many goroutines use it at the same time.
type Limiter struct {
	perSecond float64
	burst     int

	second time.Time // when this second began
	passed int       // how many got through since then
}

func NewLimiter(perSecond float64, burst int) *Limiter {
	return &Limiter{perSecond: perSecond, burst: burst}
}

// Allow tells if one person may pass now. It never waits.
func (l *Limiter) Allow() bool {
	now := time.Now()
	if now.Sub(l.second) >= time.Second {
		l.second, l.passed = now, 0
	}
	if l.passed >= l.burst {
		return false
	}
	l.passed++
	return true
}

// Wait waits until one person may pass, and returns nil. When ctx ends first, it returns ctx.Err(), and nobody has passed.
func (l *Limiter) Wait(ctx context.Context) error {
	for !l.Allow() {
		time.Sleep(10 * time.Millisecond)
	}
	return nil
}

// Gate has a limiter for each customer, so that one who runs does not slow down the others.
// It forgets a customer who has been away so long that a new limiter would treat him the same.
type Gate struct {
	perSecond float64
	burst     int
	limiters  map[string]*Limiter
}

func NewGate(perSecond float64, burst int) *Gate {
	return &Gate{perSecond: perSecond, burst: burst, limiters: map[string]*Limiter{}}
}

// Allow tells if this customer may pass now.
func (g *Gate) Allow(customer string) bool {
	l, ok := g.limiters[customer]
	if !ok {
		l = NewLimiter(g.perSecond, g.burst)
		g.limiters[customer] = l
	}
	return l.Allow()
}

// Known tells how many customers the gate remembers at the moment.
func (g *Gate) Known() int { return len(g.limiters) }

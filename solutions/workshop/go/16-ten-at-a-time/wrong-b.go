package lowmere

import (
	"context"
	"sync"
	"time"
)

// Limiter lets people through a door: `perSecond` on average, and at most `burst` at once after a quiet time.
// So in any stretch of time, no matter where it begins, at most burst + perSecond * seconds get through.
// Many goroutines use it at the same time.
type Limiter struct {
	perSecond float64
	burst     int

	mutex  sync.Mutex // protects the rest
	places float64    // free places at the moment `last`, also parts of one
	last   time.Time
}

func NewLimiter(perSecond float64, burst int) *Limiter {
	l := &Limiter{perSecond: perSecond, burst: burst, places: float64(burst), last: time.Now()}
	go func() { // fills up by itself, forever
		for {
			time.Sleep(time.Duration(float64(time.Second) / perSecond / 10))
			l.mutex.Lock()
			l.fill()
			l.mutex.Unlock()
		}
	}()
	return l
}

// fill puts back what has come back since the last time. The mutex must be locked.
func (l *Limiter) fill() {
	now := time.Now()
	l.places = min(float64(l.burst), l.places+now.Sub(l.last).Seconds()*l.perSecond)
	l.last = now
}

// take takes one place, or tells how long it is until there is one.
func (l *Limiter) take() (ok bool, wait time.Duration) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	l.fill()
	if l.places >= 1 {
		l.places--
		return true, 0
	}
	return false, time.Duration((1-l.places)/l.perSecond*float64(time.Second)) + 1 // rounded up, so that it is never 0
}

// full tells if a new limiter would say the same.
func (l *Limiter) full() bool {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	l.fill()
	return l.places >= float64(l.burst)
}

// Allow tells if one person may pass now. It never waits.
func (l *Limiter) Allow() bool {
	ok, _ := l.take()
	return ok
}

// Wait waits until one person may pass, and returns nil. When ctx ends first, it returns ctx.Err(), and nobody has passed.
func (l *Limiter) Wait(ctx context.Context) error {
	for {
		ok, wait := l.take()
		if ok {
			return nil
		}
		select {
		case <-time.After(wait): // somebody else may be faster, so look again
		case <-ctx.Done():
			return ctx.Err()
		}
	}
}

// Gate has a limiter for each customer, so that one who runs does not slow down the others.
// It forgets a customer who has been away so long that a new limiter would treat him the same.
type Gate struct {
	perSecond float64
	burst     int

	mutex    sync.Mutex // protects the rest
	limiters map[string]*Limiter
	cleaned  time.Time
}

func NewGate(perSecond float64, burst int) *Gate {
	return &Gate{perSecond: perSecond, burst: burst, limiters: map[string]*Limiter{}, cleaned: time.Now()}
}

// Allow tells if this customer may pass now.
func (g *Gate) Allow(customer string) bool {
	g.mutex.Lock()
	defer g.mutex.Unlock()
	if time.Since(g.cleaned).Seconds() >= float64(g.burst)/g.perSecond {
		g.cleaned = time.Now()
		for name, l := range g.limiters {
			if l.full() {
				delete(g.limiters, name) // this is allowed while walking over a map
			}
		}
	}
	l, ok := g.limiters[customer]
	if !ok {
		l = NewLimiter(g.perSecond, g.burst)
		g.limiters[customer] = l
	}
	return l.Allow()
}

// Known tells how many customers the gate remembers at the moment.
func (g *Gate) Known() int {
	g.mutex.Lock()
	defer g.mutex.Unlock()
	return len(g.limiters)
}

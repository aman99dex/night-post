The limiter needs two things: `places float64`, and `last time.Time`, the moment of the last question. At each question, first fill up, then look if there is one whole place. Why must `places` be a float?
---
`time.Since(l.last).Seconds() * l.perSecond` came back since the last time, and `min` keeps it at `burst`. All of it happens under one mutex. For `Wait`: how long until `places` is 1? Sleep for exactly that with a `select`, look again, and repeat if somebody else was faster. A small private method can do the work for both: it says yes, or how long to wait.
---
```go
// take takes one place, or tells how long it is until there is one.
func (l *Limiter) take() (ok bool, wait time.Duration) {
	l.mutex.Lock()
	defer l.mutex.Unlock()
	// fill up, and move l.last
	if l.places >= 1 { ... }
	missing := (1 - l.places) / l.perSecond // in seconds
	return false, time.Duration(missing*float64(time.Second)) + 1
}
```

For the gate: an empty bucket is full again after `burst / perSecond` seconds. Remember when you cleaned the last time, and clean again only when that much time has passed. Then the walk over the map costs little for each customer. Throw away only those whose bucket is full **now**.

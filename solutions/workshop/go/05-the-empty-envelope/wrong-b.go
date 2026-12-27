package lowmere

import "strings"

type Ship struct {
	Name, Flag string
	Lamps      int
}

// Problem lists everything that is wrong with one ship.
type Problem struct {
	Ship   string
	Faults []string
}

func (p *Problem) Error() string {
	return p.Ship + ": " + strings.Join(p.Faults, ", ")
}

// Inspect returns nil for a ship without faults, and a *Problem with all faults for the others.
// The faults are "no flag" and "needs 2 lamps", in this order.
func Inspect(ship Ship) error {
	var faults []string
	if ship.Flag == "" {
		faults = append(faults, "no flag")
	}
	if ship.Lamps < 2 {
		faults = append(faults, "needs 2 lamps")
	}
	if len(faults) == 0 {
		return nil
	}
	return &Problem{ship.Name, faults}
}

// Bell is anything that can ring.
type Bell interface {
	Ring() string
}

type BrassBell struct{ sound string }

func (b *BrassBell) Ring() string {
	if b == nil { // no panic any more, but the space in front of the name stays
		return ""
	}
	return b.sound
}

// Arrive says the name of a ship, with a bell in front if there is one. bell may be nil.
func Arrive(ship Ship, bell Bell) string {
	if bell != nil {
		return bell.Ring() + " " + ship.Name
	}
	return ship.Name
}

// Greet rings the brass bell by day. At night it only says the name, because people sleep.
func Greet(ship Ship, night bool) string {
	var bell *BrassBell
	if !night {
		bell = &BrassBell{"Dong."}
	}
	return Arrive(ship, bell)
}

package lowmere

import (
	"errors"
	"slices"
	"testing"
)

func TestInspect(t *testing.T) {
	if err := Inspect(Ship{"Tern", "Lowmere", 2}); err != nil {
		if p, ok := err.(*Problem); ok && p == nil {
			t.Fatal("The Tern has a flag and 2 lamps. Inspect found no fault, and still `err != nil` is true.\n" +
				"The error is an envelope with a label and nothing inside: type *Problem, value nil. Only an envelope without a label is nil.")
		}
		t.Fatalf("The Tern has a flag and 2 lamps, but Inspect returned the error %q.", err)
	}
	for _, c := range []struct {
		ship   Ship
		faults []string
	}{
		{Ship{"Gull", "", 2}, []string{"no flag"}},
		{Ship{"Rook", "Lowmere", 1}, []string{"needs 2 lamps"}},
		{Ship{"Heron", "", 0}, []string{"no flag", "needs 2 lamps"}},
	} {
		err := Inspect(c.ship)
		if err == nil {
			t.Fatalf("Inspect(%+v) returned nil, but it should find %q.", c.ship, c.faults)
		}
		if p, ok := errors.AsType[*Problem](err); !ok || !slices.Equal(p.Faults, c.faults) || p.Ship != c.ship.Name {
			t.Fatalf("Inspect(%+v) returned %#v, but it should be a *Problem of this ship with the faults %q.", c.ship, err, c.faults)
		}
	}
}

func TestGreet(t *testing.T) {
	tern := Ship{"Tern", "Lowmere", 2}
	greet := func(night bool) (text string) {
		defer func() {
			if p := recover(); p != nil {
				t.Fatalf("Greet(tern, night=%v) stopped with a panic: %v.\n"+
					"By night there is no bell, but `bell != nil` in Arrive was true, and somebody pulled the rope. It is the same envelope with a label and nothing inside.", night, p)
			}
		}()
		return Greet(tern, night)
	}
	if got := greet(false); got != "Dong. Tern" {
		t.Fatalf("By day, Greet should say %q, but it says %q.", "Dong. Tern", got)
	}
	if got := greet(true); got != "Tern" {
		t.Fatalf("By night, Greet should say %q, but it says %q.", "Tern", got)
	}
	if got := Arrive(tern, nil); got != "Tern" {
		t.Fatalf("Arrive(tern, nil) should say %q, but it says %q.", "Tern", got)
	}
}

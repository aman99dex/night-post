package lowmere

import (
	"errors"
	"fmt"
	"strings"
	"testing"
)

func TestDock(t *testing.T) {
	if berth, err := Dock(Ship{"Tern", 3}); berth != 4 || err != nil {
		t.Fatalf("Dock of the Tern gave %d, %v, but there is a free berth, number 4.", berth, err)
	}
	for _, c := range []struct {
		ship Ship
		why  error
	}{{Ship{"Gull", 8}, ErrFull}, {Ship{"Whale", 12}, DepthError{12, 9}}, {Ship{"Night Heron", 2}, errAsleep}} {
		_, err := Dock(c.ship)
		if err == nil {
			t.Fatalf("Dock of the %s gave no error, but it should: %v", c.ship.Name, c.why)
		}
		if text := err.Error(); !strings.Contains(text, c.ship.Name) || !strings.Contains(text, c.why.Error()) {
			t.Fatalf("The error for the %s says %q.\nIt should name the ship and the reason, like %q.", c.ship.Name, text, "docking "+c.ship.Name+": "+c.why.Error())
		}
		if !errors.Is(err, c.why) {
			t.Fatalf("The error for the %s reads well: %q.\nBut errors.Is(err, ...) does not find the reason in it any more. The reason was turned into text, and text cannot be asked.", c.ship.Name, err)
		}
	}
}

func TestAnswer(t *testing.T) {
	far := func(err error) error {
		return fmt.Errorf("at the front counter: %w", fmt.Errorf("on the quay: %w", err))
	}
	for _, c := range []struct {
		err  error
		want string
	}{
		{nil, "Welcome."},
		{ErrFull, "Please wait outside."},
		{DepthError{12, 9}, "Please unload until you are 3 metres higher."},
		{errAsleep, "Please ask Lotte."},
		{far(ErrFull), "Please wait outside."},
		{far(DepthError{11, 9}), "Please unload until you are 2 metres higher."},
		{far(errAsleep), "Please ask Lotte."},
		{errors.New("the harbour is full of rumours"), "Please ask Lotte."},
	} {
		if got := Answer(c.err); got != c.want {
			t.Fatalf("Answer to the error\n    %v\nis %q, but it should be %q.\n(The error is a %T.)", c.err, got, c.want, c.err)
		}
	}
}

func TestDockAll(t *testing.T) {
	if n, err := DockAll([]Ship{{"Tern", 3}, {"Rook", 4}}); n != 2 || err != nil {
		t.Fatalf("Both ships find a berth, but DockAll gave %d, %v. It should be 2, <nil>.", n, err)
	}
	if n, err := DockAll(nil); n != 0 || err != nil {
		t.Fatalf("DockAll without ships gave %d, %v. It should be 0, <nil>.", n, err)
	}
	n, err := DockAll([]Ship{{"Gull", 8}, {"Tern", 3}, {"Whale", 12}, {"Rook", 4}})
	if n != 2 {
		t.Fatalf("Gull, Tern, Whale, Rook: the Tern and the Rook find a berth, but DockAll counted %d. One bad ship must not stop the others.", n)
	}
	if err == nil {
		t.Fatal("Two of four ships found no berth, but DockAll gave no error at all.\nIs there a second err inside the loop that hides the one of the result?")
	}
	var deep DepthError
	if !errors.Is(err, ErrFull) || !errors.As(err, &deep) || deep.Need != 12 {
		t.Fatalf("Two ships found no berth: the Gull (harbour full) and the Whale (too deep). The error should hold both, but it is\n    %v", err)
	}
	if text := err.Error(); !strings.Contains(text, "Gull") || !strings.Contains(text, "Whale") {
		t.Fatalf("The error of DockAll should name the Gull and the Whale, but it says %q", text)
	}
}

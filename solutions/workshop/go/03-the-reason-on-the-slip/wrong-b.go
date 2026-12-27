package lowmere

import (
	"errors"
	"fmt"
	"strings"
)

// Dock finds a berth for a ship. An error names the ship and keeps the reason inside.
func Dock(ship Ship) (int, error) {
	berth, err := FindBerth(ship)
	if err != nil {
		return 0, fmt.Errorf("docking %s: %w", ship.Name, err)
	}
	return berth, nil
}

// Answer is what the captain hears, for no error and for every error that comes from Dock.
func Answer(err error) string {
	if err == nil {
		return "Welcome."
	}
	if strings.Contains(err.Error(), ErrFull.Error()) {
		return "Please wait outside."
	}
	if deep, ok := errors.AsType[DepthError](err); ok {
		return fmt.Sprintf("Please unload until you are %d metres higher.", deep.Need-deep.Have)
	}
	return "Please ask Lotte."
}

// DockAll tries every ship. It gives the number of ships that found a berth, and all errors together as one.
func DockAll(ships []Ship) (docked int, err error) {
	for _, ship := range ships {
		if _, bad := Dock(ship); bad != nil {
			err = errors.Join(err, bad)
			continue
		}
		docked++
	}
	return docked, err
}

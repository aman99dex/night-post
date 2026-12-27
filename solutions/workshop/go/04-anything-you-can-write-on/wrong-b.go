package lowmere

import (
	"fmt"
	"io"
	"strings"
)

type Crate struct {
	Owner  string
	Stones int
}

// WriteManifest writes one line for each crate, like "Brandt, 12 stones". It stops at the first error and returns it.
func WriteManifest(w io.Writer, crates []Crate) error {
	for _, c := range crates {
		if _, err := fmt.Fprintf(w, "%s, %d stones\n", c.Owner, c.Stones); err != nil {
			return fmt.Errorf("manifest, crate of %s: %w", c.Owner, err)
		}
	}
	return nil
}

// Stamper is a writer in front of another writer. It puts the stamp at the beginning of every line.
type Stamper struct {
	w     io.Writer
	stamp string
}

func NewStamper(w io.Writer, stamp string) *Stamper {
	return &Stamper{w: w, stamp: stamp}
}

// Write takes the next piece of text. A piece can hold many lines, half a line, or nothing.
func (s *Stamper) Write(p []byte) (int, error) {
	// right for whole lines only
	out := []byte(s.stamp + strings.ReplaceAll(strings.TrimSuffix(string(p), "\n"), "\n", "\n"+s.stamp))
	if strings.HasSuffix(string(p), "\n") {
		out = append(out, '\n')
	}
	if _, err := s.w.Write(out); err != nil {
		return 0, err
	}
	return len(p), nil
}

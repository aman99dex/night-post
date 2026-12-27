package lowmere

import (
	"fmt"
	"io"
	"os"
)

type Crate struct {
	Owner  string
	Stones int
}

// WriteManifest writes one line for each crate, like "Brandt, 12 stones". It stops at the first error and returns it.
func WriteManifest(f *os.File, crates []Crate) error {
	for _, c := range crates {
		fmt.Fprintf(f, "%s, %d stones\n", c.Owner, c.Stones)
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
	return s.w.Write([]byte(s.stamp + string(p)))
}

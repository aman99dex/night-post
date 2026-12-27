package lowmere

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"strings"
	"testing"
	"testing/iotest"
)

var load = []Crate{{"Brandt", 12}, {"Pell", 7}, {"Voss", 30}}

const manifest = "Brandt, 12 stones\nPell, 7 stones\nVoss, 30 stones\n"

func TestManifest(t *testing.T) {
	var paper bytes.Buffer
	if err := WriteManifest(&paper, load); err != nil || paper.String() != manifest {
		t.Fatalf("WriteManifest wrote %q and returned %v.\nIt should write %q and return <nil>.", paper.String(), err, manifest)
	}
	if err := WriteManifest(&wetPaper{}, load); !errors.Is(err, errWet) {
		t.Fatalf("The paper is wet, and every write gives an error. WriteManifest returned %v.\nfmt.Fprintf returns an error too. Who looks at it?", err)
	}
	wet := &wetPaper{lines: 1}
	if WriteManifest(wet, load); wet.tries > 2 {
		t.Fatalf("The second line failed, but WriteManifest went on and tried %d lines.", wet.tries)
	}
}

func stamped(t *testing.T, how string, want string, write func(io.Writer) error) {
	t.Helper()
	var paper bytes.Buffer
	err := write(NewStamper(&paper, "Lowmere | "))
	if got := paper.String(); got != want {
		t.Fatalf("%s\n  the paper says   %q\n  it should say    %q", how, got, want)
	}
	if err != nil {
		t.Fatalf("%s\nThe paper is right, but the writer complains: %v.\nWrite must say how many bytes of p it took. That is len(p), and not the number of bytes on the paper.", how, err)
	}
}

func TestStamper(t *testing.T) {
	if n, err := NewStamper(io.Discard, "Lowmere | ").Write([]byte("hello\n")); n != 6 || err != nil {
		t.Fatalf("Write got the 6 bytes of \"hello\\n\" and returned %d, %v. It should be 6, <nil>.\n"+
			"The number says how many bytes of p were taken, not how many are on the paper. io.Copy stops when it is wrong.", n, err)
	}
	stamped(t, "One line in one piece:", "Lowmere | hello\n", func(w io.Writer) error {
		_, err := io.Copy(w, strings.NewReader("hello\n"))
		return err
	})
	stamped(t, "Two lines in one piece:", "Lowmere | hello\nLowmere | goodbye\n", func(w io.Writer) error {
		_, err := io.Copy(w, strings.NewReader("hello\ngoodbye\n"))
		return err
	})
	stamped(t, "One line in two pieces, first \"hel\" and then \"lo\\n\":", "Lowmere | hello\n", func(w io.Writer) error {
		fmt.Fprint(w, "hel")
		_, err := fmt.Fprint(w, "lo\n")
		return err
	})
	stamped(t, "An empty piece at the start of a line:", "Lowmere | hello\n", func(w io.Writer) error {
		w.Write(nil)
		_, err := fmt.Fprint(w, "hello\n")
		return err
	})
	stamped(t, "An empty line between two others:", "Lowmere | a\nLowmere | \nLowmere | b", func(w io.Writer) error {
		_, err := fmt.Fprint(w, "a\n\nb")
		return err
	})
	stamped(t, "A text that comes byte by byte:", "Lowmere | hello\nLowmere | goodbye\n", func(w io.Writer) error {
		_, err := io.Copy(w, iotest.OneByteReader(strings.NewReader("hello\ngoodbye\n")))
		return err
	})
}

func TestStamperKeepsTheRules(t *testing.T) {
	p := []byte("hello\ngoodbye\n")
	NewStamper(io.Discard, "Lowmere | ").Write(p)
	if string(p) != "hello\ngoodbye\n" {
		t.Fatalf("Write changed the bytes of the caller. Now they are %q. A writer may only look at p.", p)
	}
	if _, err := NewStamper(&wetPaper{}, "Lowmere | ").Write(p); !errors.Is(err, errWet) {
		t.Fatalf("The paper below is wet and gives an error, but the Stamper returned %v. An error from below must go up.", err)
	}
	var paper bytes.Buffer
	if err := WriteManifest(NewStamper(NewStamper(&paper, "B "), "A "), load[:1]); err != nil || paper.String() != "B A Brandt, 12 stones\n" {
		t.Fatalf("A stamp on a stamp on the paper gave %q and the error %v.\nIt should be %q.", paper.String(), err, "B A Brandt, 12 stones\n")
	}
}

var errWet = errors.New("the paper is wet")

// wetPaper takes a few writes, and after that every write is an error.
type wetPaper struct{ lines, tries int }

func (w *wetPaper) Write(p []byte) (int, error) {
	if w.tries++; w.tries > w.lines {
		return 0, errWet
	}
	return len(p), nil
}

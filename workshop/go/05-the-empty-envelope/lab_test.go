package lowmere

// Helpers for the tests. The same file lies in every exercise of this track. You do not need to read it.

import (
	"fmt"
	"os"
	"regexp"
	"runtime"
	"strings"
	"testing"
	"time"
)

// busy is said when the program never ends. Tests can give a better reason.
var busy = "Is there a loop that never ends?"

func TestMain(m *testing.M) {
	go func() { // real time, also when a test plays with the clock
		for range 160 {
			time.Sleep(50 * time.Millisecond)
			var mem runtime.MemStats
			runtime.ReadMemStats(&mem)
			if mem.HeapAlloc > 512<<20 {
				quit("The program filled half a gigabyte of memory and was stopped.\n%s\n%s", busy, stuck())
			}
		}
		quit("The program was still busy after 8 seconds and was stopped.\n%s\n%s", busy, stuck())
	}()
	os.Exit(m.Run())
}

// quit says why and ends the whole program, with all its goroutines.
func quit(format string, args ...any) {
	fmt.Println(strings.TrimSpace(fmt.Sprintf(format, args...)))
	os.Exit(1)
}

// within runs the job. When it is not done after the limit, it says why and ends the program.
func within(limit time.Duration, why string, job func()) {
	done := make(chan struct{})
	go func() {
		defer close(done)
		job()
	}()
	select {
	case <-done:
	case <-time.After(limit):
		quit("%s\n%s", why, stuck())
	}
}

var (
	taskLine = regexp.MustCompile(`task\.go:\d+`)
	waiting  = map[string]string{
		"chan send": "waiting to send on a channel", "chan receive": "waiting to receive from a channel", "select": "waiting in a select",
		"sleep": "sleeping", "sync.WaitGroup.Wait": "waiting for a WaitGroup", "sync.Mutex.Lock": "waiting for a mutex",
		"sync.RWMutex.Lock": "waiting for a mutex", "sync.RWMutex.RLock": "waiting for a mutex", "sync.Cond.Wait": "waiting for a condition",
		"running": "busy", "runnable": "busy",
	}
)

// stuck tells where the goroutines of task.go stand, one line for each place, or "" when there are none.
func stuck() string {
	buf := make([]byte, 4<<20)
	buf = buf[:runtime.Stack(buf, true)]
	count, places := map[string]int{}, []string{}
	for one := range strings.SplitSeq(string(buf), "\n\n") {
		head, stack, _ := strings.Cut(one, "\n")
		stack, parent, _ := strings.Cut(stack, "\ncreated by ")
		_, state, _ := strings.Cut(head, "[")
		state, _, _ = strings.Cut(strings.TrimRight(state, "]:"), ",")
		state = strings.TrimSuffix(state, " (durable)")
		if words := waiting[state]; words != "" {
			state = words
		}
		place := taskLine.FindString(stack)
		if place == "" {
			if place = taskLine.FindString(parent); place == "" {
				continue
			}
			place = "started at " + place
		}
		place += ", " + state
		if count[place]++; count[place] == 1 {
			places = append(places, place)
		}
	}
	for i, place := range places {
		if n := count[place]; n == 1 {
			places[i] = "    1 goroutine: " + place
		} else {
			places[i] = fmt.Sprintf("    %d goroutines: %s", n, place)
		}
	}
	if len(places) == 0 {
		return ""
	}
	return "Where they stand now:\n" + strings.Join(places[:min(len(places), 6)], "\n")
}

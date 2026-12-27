package lowmere

import (
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// In a synctest bubble the clock is not real. When everybody waits, it jumps forward. An hour costs nothing.
func TestWeighAll(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		busy = "Is there a loop that never ends? Or does somebody hold a mutex while the needle still moves, so that the others cannot begin?"
		crates := []string{"A", "B", "C", "D", "E", "F", "G", "H"}
		want := []int{40, 10, 80, 20, 70, 30, 60, 50}
		var mutex sync.Mutex
		weighed := map[string]int{}
		weigh := func(crate string) int {
			mutex.Lock()
			weighed[crate]++
			mutex.Unlock()
			i := slices.Index(crates, crate)
			time.Sleep(time.Duration(8-i) * time.Second) // the first crate needs the longest
			return want[i]
		}
		start := time.Now()
		var got []int
		within(time.Hour, "WeighAll waits forever. Does every goroutine say that it is done?", func() { got = WeighAll(crates, weigh) })
		took := time.Since(start)
		if took < 8*time.Second {
			quit("The slowest scale needs 8 seconds, but WeighAll came back after %v with the weights %v.\n"+
				"The scales are still working. `go` starts something and does not wait for it.", took, got)
		}
		if took > 8*time.Second {
			quit("The slowest scale needs 8 seconds, but WeighAll needed %v. The crates were not weighed at the same time.", took)
		}
		for _, crate := range crates {
			if weighed[crate] != 1 {
				quit("Crate %s was weighed %d times, but it should be once.", crate, weighed[crate])
			}
		}
		if !slices.Equal(got, want) {
			quit("The weights are\n    %v\nand they should be, in the order of the crates A to H,\n    %v\nThe scale that is done first must not write into the first place.", got, want)
		}
		within(time.Hour, "WeighAll without crates waits forever.", func() { got = WeighAll(nil, weigh) })
		if len(got) != 0 {
			quit("WeighAll without crates gave %v.", got)
		}
	})
}

package lowmere

import (
	"sync"
	"time"
)

// Waits a while and hopes for the best.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := make([]int, len(crates))
	var mutex sync.Mutex
	for i, crate := range crates {
		go func() {
			w := weigh(crate)
			mutex.Lock()
			defer mutex.Unlock()
			weights[i] = w
		}()
	}
	time.Sleep(5 * time.Second)
	mutex.Lock()
	defer mutex.Unlock()
	return append([]int{}, weights...)
}

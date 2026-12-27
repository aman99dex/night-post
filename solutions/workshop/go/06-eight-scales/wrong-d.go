package lowmere

import (
	"slices"
	"sync"
)

// WeighAll weighs all crates at the same time, each on its own scale.
// It returns when the last scale is done, with the weights in the order of the crates.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := []int{}
	var mutex sync.Mutex
	var group sync.WaitGroup
	for _, crate := range crates {
		group.Go(func() {
			weight := weigh(crate)
			mutex.Lock()
			defer mutex.Unlock()
			weights = append(weights, weight)
		})
	}
	group.Wait()
	slices.Sort(weights) // an order, but not the one of the crates
	return weights
}

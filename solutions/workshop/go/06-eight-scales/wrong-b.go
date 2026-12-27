package lowmere

import "sync"

// No weight is lost, but the fastest scale comes first.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := []int{}
	var group sync.WaitGroup
	var mutex sync.Mutex
	for _, crate := range crates {
		group.Go(func() {
			w := weigh(crate)
			mutex.Lock()
			defer mutex.Unlock()
			weights = append(weights, w)
		})
	}
	group.Wait()
	return weights
}

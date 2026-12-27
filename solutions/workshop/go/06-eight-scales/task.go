package lowmere

import "sync"

// WeighAll weighs all crates at the same time, each on its own scale.
// It returns when the last scale is done, with the weights in the order of the crates.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := make([]int, len(crates))
	var group sync.WaitGroup
	for i, crate := range crates {
		group.Go(func() { weights[i] = weigh(crate) })
	}
	group.Wait()
	return weights
}

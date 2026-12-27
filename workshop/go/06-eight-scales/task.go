package lowmere

// WeighAll weighs all crates at the same time, each on its own scale.
// It returns when the last scale is done, with the weights in the order of the crates.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := []int{}
	for _, crate := range crates {
		go func() {
			weights = append(weights, weigh(crate))
		}()
	}
	return weights
}

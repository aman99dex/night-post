package lowmere

// Right order, but one crate after the other.
func WeighAll(crates []string, weigh func(crate string) int) []int {
	weights := make([]int, len(crates))
	for i, crate := range crates {
		weights[i] = weigh(crate)
	}
	return weights
}

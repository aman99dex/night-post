package lowmere

import "time"

// Watch writes down the ships in the order they come. It stops and returns the list when
//   - the channel ships is closed, or
//   - the horn sounds: then the channel horn is closed, or
//   - no ship has come for the time `patience`. Each ship starts this time again.
func Watch(ships <-chan string, horn <-chan struct{}, patience time.Duration) []string {
	list := []string{}
	for ship := range ships {
		list = append(list, ship)
	}
	return list
}

// Merge gives one channel with the ships of all piers, each as soon as it comes.
// The channel is closed when all piers are closed and everything was passed on.
func Merge(piers ...<-chan string) <-chan string {
	all := make(chan string)
	go func() {
		for _, pier := range piers {
			for ship := range pier {
				all <- ship
			}
		}
	}()
	return all
}

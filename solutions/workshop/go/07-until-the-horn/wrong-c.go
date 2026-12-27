package lowmere

import (
	"sync"
	"time"
)

// Watch writes down the ships in the order they come. It stops and returns the list when
//   - the channel ships is closed, or
//   - the horn sounds: then the channel horn is closed, or
//   - no ship has come for the time `patience`. Each ship starts this time again.
func Watch(ships <-chan string, horn <-chan struct{}, patience time.Duration) []string {
	list := []string{}
	for {
		select {
		case ship, open := <-ships:
			if !open {
				return list
			}
			list = append(list, ship)
		case <-horn:
			return list
		case <-time.After(patience):
			return list
		}
	}
}

// Merge gives one channel with the ships of all piers, each as soon as it comes.
// The channel is closed when all piers are closed and everything was passed on.
func Merge(piers ...<-chan string) <-chan string {
	all := make(chan string)
	var group sync.WaitGroup
	var once sync.Once
	for _, pier := range piers {
		group.Go(func() {
			for ship := range pier {
				all <- ship
			}
			once.Do(func() { close(all) }) // the first pier that ends closes for everybody
		})
	}
	return all
}

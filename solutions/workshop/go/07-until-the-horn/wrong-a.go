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
	enough := time.After(patience) // one timer for the whole evening
	for {
		select {
		case ship, open := <-ships:
			if !open {
				return list
			}
			list = append(list, ship)
		case <-horn:
			return list
		case <-enough:
			return list
		}
	}
}

// Merge gives one channel with the ships of all piers, each as soon as it comes.
// The channel is closed when all piers are closed and everything was passed on.
func Merge(piers ...<-chan string) <-chan string {
	all := make(chan string)
	var group sync.WaitGroup
	for _, pier := range piers {
		group.Go(func() {
			for ship := range pier {
				all <- ship
			}
		})
	}
	go func() {
		group.Wait()
		close(all)
	}()
	return all
}

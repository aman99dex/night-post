package lowmere

import (
	"sync"
	"sync/atomic"
)

// Seven scenes from the ferry. Each uses goroutines. You do not need to change this file, only to read it.
//
// A data race: two goroutines use the same variable, at least one of them writes,
// and nothing (no lock, no channel, no WaitGroup, no atomic) puts the two in an order.

func SceneA() int {
	var group sync.WaitGroup
	passed := 0
	for range 2 {
		group.Go(func() { passed++ })
	}
	group.Wait()
	return passed
}

func SceneB() int {
	var group sync.WaitGroup
	gates := make([]int, 2)
	for i := range gates {
		group.Go(func() { gates[i] = 100 })
	}
	group.Wait()
	return gates[0] + gates[1]
}

func SceneC() int {
	var group sync.WaitGroup
	seats := map[string]int{"Pell": 12}
	group.Go(func() { seats["Voss"] = 14 })
	group.Go(func() { _ = seats["Pell"] })
	group.Wait()
	return seats["Voss"]
}

func SceneD() string {
	var name string
	done := make(chan struct{})
	go func() {
		name = "Tern"
		close(done)
	}()
	<-done
	return name
}

func SceneE() string {
	var name string
	ready := false
	go func() {
		name = "Tern"
		ready = true
	}()
	for !ready {
	}
	return name
}

func SceneF() int64 {
	var group sync.WaitGroup
	var aboard atomic.Int64 // the ferry has room for one
	for range 2 {
		group.Go(func() {
			if aboard.Load() == 0 {
				aboard.Add(1)
			}
		})
	}
	group.Wait()
	return aboard.Load()
}

func SceneG() string {
	var name string
	bell := make(chan bool, 1)
	go func() {
		name = "Tern"
		<-bell
	}()
	bell <- true
	return name
}

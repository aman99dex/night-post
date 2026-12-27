from lab import check

check(well='''
The seven scenes, once more:
  A  yes. `passed++` reads, adds and writes. Two of them at once lose one.
  B  no.  Each goroutine has its own place, and Wait comes after all of them.
  C  yes. Another key does not help. Writing can move the whole map.
  D  no.  What happens before close(done) is visible after <-done.
  E  yes. No lock, no channel: the loop may never see it, or see `ready` before `name`.
  F  no data race, every step is atomic. And it is still wrong: two can see 0 passengers and both let the last one in.
     That is a race condition. The race detector does not find it.
  G  yes. The channel has room for one, so the send does not wait for the receive. Without the room it would be right.''')

# LeetCode 295 from memory, with the average of the two middle ones.
import heapq

class MedianFinder:
    def __init__(self):
        self.small = []
        self.large = []

    def addNum(self, num):
        heapq.heappush(self.small, -num)
        heapq.heappush(self.large, -heapq.heappop(self.small))
        if len(self.large) > len(self.small):
            heapq.heappush(self.small, -heapq.heappop(self.large))

    def findMedian(self):
        if len(self.small) > len(self.large):
            return -self.small[0]
        return (self.large[0] - self.small[0]) / 2

finder = MedianFinder()
while is_open():
    wait()
    group = take()
    for tent in group.tents:
        finder.addNum(tent)
    answer(group, finder.findMedian())

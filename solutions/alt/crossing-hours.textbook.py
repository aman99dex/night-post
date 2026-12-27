# Meeting Rooms II with a heap of end times, then Merge Intervals for the gap.
import heapq

def min_rooms(intervals):
    heap = []
    for start, end in sorted(intervals):
        if heap and heap[0] <= start:
            heapq.heapreplace(heap, end)
        else:
            heapq.heappush(heap, end)
    return len(heap)

def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    merged = []
    for start, end in intervals:
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged

while is_open():
    wait()
    sheet = take()
    rooms = min_rooms(sheet.crossings)
    best = (0, 0)
    merged = merge(sheet.crossings)
    for (_, a), (b, _) in zip(merged, merged[1:]):
        if b - a > best[1] - best[0]:
            best = (a, b)
    open_day(sheet, rooms, best[0], best[1])

# Each of the seven the way the books write it.
import heapq
from collections import deque

def inversions(nums):
    def sort(a):
        if len(a) < 2:
            return a, 0
        mid = len(a) // 2
        left, x = sort(a[:mid])
        right, y = sort(a[mid:])
        merged, count, i, j = [], x + y, 0, 0
        while i < len(left) and j < len(right):
            if left[i] <= right[j]:
                merged.append(left[i])
                i += 1
            else:
                merged.append(right[j])
                j += 1
                count += len(left) - i
        return merged + left[i:] + right[j:], count
    return sort(nums)[1]

def medians(nums):
    small, large, total = [], [], 0
    for x in nums:
        heapq.heappush(small, -x)
        heapq.heappush(large, -heapq.heappop(small))
        if len(large) > len(small):
            heapq.heappush(small, -heapq.heappop(large))
        total += -small[0]
    return total

def rooms(nums):
    pairs = [(nums[i], nums[i + 1]) for i in range(0, len(nums), 2)]
    heap = []
    for start, end in sorted(pairs):
        if heap and heap[0] <= start:
            heapq.heappop(heap)
        heapq.heappush(heap, end)
    return len(heap)

def window_max(nums):
    k, nums = nums[0], nums[1:]
    dq, total = deque(), 0
    for i, x in enumerate(nums):
        while dq and nums[dq[-1]] < x:
            dq.pop()
        dq.append(i)
        if dq[0] == i - k:
            dq.popleft()
        if i >= k - 1:
            total += nums[dq[0]]
    return total

def coin_change(nums):
    amount, coins = nums[0], nums[1:]
    dp = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount]

def rob(nums):
    dp = [0] * (len(nums) + 2)
    for i in range(len(nums) - 1, -1, -1):
        dp[i] = max(dp[i + 1], nums[i] + dp[i + 2])
    return dp[0]

def period(nums):
    lps = [0] * len(nums)
    k = 0
    for i in range(1, len(nums)):
        while k and nums[i] != nums[k]:
            k = lps[k - 1]
        if nums[i] == nums[k]:
            k += 1
        lps[i] = k
    return len(nums) - lps[-1]

SOLVERS = [inversions, medians, rooms, window_max, coin_change, rob, period]

def passes(solver, examples):
    try:
        return all(solver(nums) == want for nums, want in examples)
    except Exception:
        return False

while is_open():
    wait()
    letter = take()
    for solver in SOLVERS:
        if passes(solver, letter.examples):
            answer(letter, solver(letter.numbers))
            break

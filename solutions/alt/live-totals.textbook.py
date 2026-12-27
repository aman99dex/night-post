# A recursive segment tree from memory, in its own list.
class SegmentTree:
    def __init__(self, nums):
        self.n = len(nums)
        self.tree = [0] * (4 * self.n)
        self.build(nums, 1, 0, self.n - 1)

    def build(self, nums, node, l, r):
        if l == r:
            self.tree[node] = nums[l]
            return
        m = (l + r) // 2
        self.build(nums, 2 * node, l, m)
        self.build(nums, 2 * node + 1, m + 1, r)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def update(self, i, delta, node=1, l=0, r=None):
        if r is None:
            r = self.n - 1
        if l == r:
            self.tree[node] += delta
            return
        m = (l + r) // 2
        if i <= m:
            self.update(i, delta, 2 * node, l, m)
        else:
            self.update(i, delta, 2 * node + 1, m + 1, r)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def query(self, a, b, node=1, l=0, r=None):
        if r is None:
            r = self.n - 1
        if b < l or r < a:
            return 0
        if a <= l and r <= b:
            return self.tree[node]
        m = (l + r) // 2
        return self.query(a, b, 2 * node, l, m) + self.query(a, b, 2 * node + 1, m + 1, r)

tree = SegmentTree([snow(s) for s in range(STEPS)])
while is_open():
    wait()
    letter = take()
    if letter.kind == "snow":
        note(letter)
        tree.update(letter.step, letter.cm)
    else:
        answer(letter, tree.query(letter.low, letter.high))

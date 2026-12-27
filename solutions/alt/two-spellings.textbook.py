# LeetCode 72 from memory: the whole table, then the way back.
while is_open():
    wait()
    pair = take()
    m, n = pair.first, pair.second
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if same(pair, i - 1, j - 1):
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    threads = []
    i, j = m, n
    while i > 0 and j > 0:
        if same(pair, i - 1, j - 1):
            threads.append((i - 1, j - 1))
            i, j = i - 1, j - 1
        elif dp[i][j] == dp[i - 1][j - 1] + 1:
            threads.append((i - 1, j - 1))
            i, j = i - 1, j - 1
        elif dp[i][j] == dp[i - 1][j] + 1:
            i -= 1
        else:
            j -= 1
    answer(pair, threads[::-1])

# a new table for every letter, straight from the book
while is_open():
    wait()
    letter = take()
    n, W = letter.crates, letter.limit
    yard = [crate(i) for i in range(n)]
    dp = [[0] * (W + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        w, v = yard[i - 1].weight, yard[i - 1].worth
        for j in range(W + 1):
            dp[i][j] = dp[i - 1][j]
            if w <= j and dp[i - 1][j - w] + v > dp[i][j]:
                dp[i][j] = dp[i - 1][j - w] + v
    j, cart = W, []
    for i in range(n, 0, -1):
        if dp[i][j] != dp[i - 1][j]:
            cart.append(i - 1)
            j -= yard[i - 1].weight
    load(letter, cart)

# Coin Change from memory, bottom up, with infinity and a parent list. One table for each gate, made at once.
TOP = 660
tables = {}

def table(gate, top):
    dp = [0] + [float("inf")] * top
    parent = [0] * (top + 1)
    for amount in range(1, top + 1):
        for coin in drawer(gate, amount):
            if dp[amount - coin] + 1 < dp[amount]:
                dp[amount] = dp[amount - coin] + 1
                parent[amount] = coin
    return dp, parent

while is_open():
    wait()
    traveller = take()
    if traveller.gate not in tables:
        tables[traveller.gate] = table(traveller.gate, TOP)
    dp, parent = tables[traveller.gate]
    if dp[traveller.toll] == float("inf"):
        turn_back(traveller)
        continue
    coins, left = [], traveller.toll
    while left:
        coins.append(parent[left])
        left -= parent[left]
    pay(traveller, coins)

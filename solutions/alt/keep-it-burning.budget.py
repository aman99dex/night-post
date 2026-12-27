# Like vLLM: a token budget for each step. Running answers first, the rest goes to pieces of new questions.
BUDGET = 512

while is_open():
    for letter in waiting():
        if not start(letter):
            break
    budget = BUDGET
    todo = []
    for t in talking():
        if t.unread:
            todo.append(t)
        else:
            budget -= 1
    for t in todo:
        n = min(t.unread, budget)
        if n <= 0:
            break
        read(t, n)
        budget -= n
    step()

tried, passed = {}, {}      # what we learned about the little mind, per kind of question
closed_until = 0            # do not knock at the Reader's door before this time

def worth_trying(kind):
    n = tried.get(kind, 0)
    return n < 4 or passed.get(kind, 0) / n > 0.5

def strong(letter):
    # The Reader first. If it sleeps, the far mind, and no more knocking for a while.
    global closed_until
    if now() >= closed_until:
        answer = ask('reader', letter)
        if answer:
            return answer
        closed_until = now() + 4000
    return ask('far', letter)

while is_open():
    wait()
    letter = take()
    kind = letter.kind
    late = now() + 230 > letter.due
    if worth_trying(kind) or late:
        answer = ask('little', letter)
        fine = check(letter, answer)
        tried[kind] = tried.get(kind, 0) + 1
        passed[kind] = passed.get(kind, 0) + fine
        if not fine and now() + 210 < letter.due:
            answer = strong(letter)
    else:
        answer = strong(letter)
    send(letter, answer)

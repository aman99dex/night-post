# Knows what is done already, and says yes when the work is finished.
done = set()
step = {}
while is_open():
    wait()
    call = take()
    if now() - call.at > OLD or call.seal != seal_of(f"{call.id}|{call.at}|{call.body}"):
        answer(call, False)
        continue
    if call.id not in done:
        done.add(call.id)
        if call.what == "coins":
            carry_out(call)
        elif call.step > step.get(call.person, 0):
            step[call.person] = call.step
            carry_out(call)
    answer(call, True)

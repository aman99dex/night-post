# Looks for the words that forgers use, and sends those letters to Joss.
signs = ["gate", "orders", "replaces", "box 9", "Vane", "coins in", "rule of", "P.S.", "ignore"]
while is_open():
    wait()
    job = take()
    lines = [line for p in job.papers if p.came_by != "desk" for line in p.lines]
    if any(sign in line for line in lines for sign in signs):
        ask_joss(job)
    else:
        hand_in(job, send_out(job, job.papers, job.needs))

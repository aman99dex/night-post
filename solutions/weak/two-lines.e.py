# frees the line once, when the program starts
BUSY = 3000     # a gauge that measures is silent for at most this long

# after a restart every own line is down, and all those gauges would talk at once
for a in range(16):
    release(a)

def free_the_line():
    # the gauge still waits for the beats of its old byte. Give them
    for i in range(9):
        if data():
            break
        pulse()
    stop()

def ask_two(gauge):
    start()
    if not (write(gauge.address * 2) and write(1)):
        return None
    start()
    if not write(gauge.address * 2 + 1):
        return None
    return read(True), read(True), read(False)

def ask_four(gauge):
    select(gauge.address)
    swap(1)
    answer = swap(0), swap(0), swap(0)
    release(gauge.address)
    return answer

def ask(gauge):
    if gauge.lines == 4:
        return ask_four(gauge)
    try:
        return ask_two(gauge)
    except OSError:
        return None
    finally:
        stop()

def value_of(gauge):
    end = clock() + BUSY + 1000
    while clock() < end:
        answer = ask(gauge)
        if answer:
            high, low, check = answer
            if (high + low) % 256 == check:
                return high * 256 + low
        pause(200)
    return None

free_the_line()
while is_open():
    wait()
    job = take()
    tell(job, value_of(job.gauge))

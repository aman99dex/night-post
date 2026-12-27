END = """
    out r5
    halt
"""

# r2 becomes the cell after the last one, so one counter is enough.
# Something useful stands between each load and the step that needs it.
TOTAL = """
    add r2 r1 r2
loop:
    load r4 r1 0
    addi r1 r1 1
    add r5 r5 r4
    bne r1 r2 loop
""" + END

# less gives 1 or 0. Add it, and there is nothing to guess.
COUNT = """
    add r2 r1 r2
loop:
    load r4 r1 0
    addi r1 r1 1
    less r6 r3 r4
    add r5 r5 r6
    bne r1 r2 loop
"""

# Multiply r1 by r2 as on paper, one bit of r2 at a time.
TIMES = """
    addi r7 r0 1
bits:
    and r4 r2 r7
    beq r4 r0 skip
    add r5 r5 r1
skip:
    add r1 r1 r1
    shr r2 r2
    bne r2 r0 bits
""" + END

# Adds the rate or 0 for each parcel. No branch.
BILL = COUNT.replace("add r5 r5 r6", "sub r6 r0 r6\n    and r6 r6 r7\n    add r5 r5 r6") + END

PROGRAMS = {'total': TOTAL, 'heavy': COUNT + END, 'price': TIMES, 'bill': BILL}

def program(job):
    return PROGRAMS[job.kind]

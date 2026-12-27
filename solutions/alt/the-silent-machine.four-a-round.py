def row(body, u=4):
    # r2 -> end address; first the odd ones, then u at a time
    s = f"""
    add r2 r1 r2
    addi r4 r2 {-(u-1)}
    jump test4
four:
"""
    for i in range(u): s += body(i)
    s += f"""
    addi r1 r1 {u}
test4:
    less r6 r1 r4
    bne r6 r0 four
    beq r1 r2 done
one:
{body(0)}
    addi r1 r1 1
    bne r1 r2 one
done:
"""
    return s
def tot(i): return f"    load r6 r1 {i}\n    add r5 r5 r6\n"
def hev(i): return f"    load r6 r1 {i}\n    less r6 r3 r6\n    add r5 r5 r6\n"
MUL = """
    # r1 * r2 -> r5
    less r6 r1 r2
    beq r6 r0 ready
    add r6 r1 r0
    add r1 r2 r0
    add r2 r6 r0
ready:
    add r5 r0 r0
    addi r4 r0 1
    beq r2 r0 fin
bit:
    and r6 r2 r4
    shr r2 r2
    beq r6 r0 skip
    add r5 r5 r1
skip:
    add r1 r1 r1
    bne r2 r0 bit
fin:
"""
END = "    out r5\n    halt\n"
TOTAL = row(tot) + END
HEAVY = row(hev) + END
M2 = MUL.split("ready:")[1]
BILL = row(hev) + "    add r1 r5 r0\n    add r2 r7 r0\n" + M2 + END
PRICE = MUL + END
def program(job):
    return {'total': TOTAL, 'heavy': HEAVY, 'bill': BILL, 'price': PRICE}[job.kind]

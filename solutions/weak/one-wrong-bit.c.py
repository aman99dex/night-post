# Everything three times, and the marks vote.
def pack(report):
    return report * 3

def unpack(marks):
    return [1 if marks[i] + marks[i + BITS] + marks[i + 2 * BITS] > 1 else 0 for i in range(BITS)]

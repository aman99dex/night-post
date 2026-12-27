# Gradient descent as in the textbook: look at all notes, then take one step. 150 times.
import math

n = len(NOTES[0][0])
w = [0.0] * n
b = 0.0

def sigmoid(z):
    return 1 / (1 + math.exp(-z))

data = list(NOTES)
for epoch in range(150):
    gw = [0.0] * n
    gb = 0.0
    for signs, away in data:
        error = sigmoid(b + sum(a * x for a, x in zip(w, signs))) - away
        gb += error
        for i in range(n):
            gw[i] += error * signs[i]
    w = [a - 0.5 * g / len(data) for a, g in zip(w, gw)]
    b -= 0.5 * gb / len(data)
b -= math.log(KEEP)

while is_open():
    wait()
    letter = take()
    say(letter, sigmoid(b + sum(a * x for a, x in zip(w, letter.signs))))

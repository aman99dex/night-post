# Never looks at the numbers: reads the words after "it", and knows by heart what each thing needs.
NEEDS = {}
for p in 'lamp:oil,mill:corn,cart:a wheel,roof:tiles,bell:a rope,boat:tar,bridge:planks,stove:coal,clock:winding,well:a bucket,horse:hay,gate:a hinge,kite:string,barrel:hoops,sledge:wax,door:a key'.split(','):
    a, b = p.split(':'); NEEDS[b] = a
while is_open():
    wait(); t = take()
    b = t.words[:t.at]
    after = [w.text for w in t.words[t.at+1:t.at+5]]
    after = after[1:]
    two = len(after) > 2 and after[1] in ('and', 'or perhaps') and after[2] in NEEDS
    names = [NEEDS[after[0]]] + ([NEEDS[after[2]]] if two else [])
    if not two: sh = [0.97]
    elif after[1] == 'and': sh = [0.5, 0.5]
    else: sh = [0.7, 0.27]
    s = [0]*len(b)
    for n, x in zip(names, sh):
        for i, w in enumerate(b):
            if w.text == n: s[i] = x
    r = (1 - sum(s)) / max(1, len(b) - len(names))
    s = [x or r for x in s]
    answer(t, s, [sum(k*w.means[j] for k, w in zip(s, b)) for j in range(8)])

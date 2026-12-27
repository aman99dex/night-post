# Walks from the root on the wall down to the house, and keeps a drawer of papers that were good.
drawer = {}      # (text, seal, number of the signer) -> did it fit?

while is_open():
    wait()
    letter = take()
    mine = secret()
    number = pow(G, mine, P)
    line = call(letter.to, number)
    papers = line.papers
    leaf = papers[0]
    trust = ROOTS.get(papers[-1].signer)
    good = leaf.name == letter.to
    signer = papers[-1].signer
    for paper in reversed(papers):
        if not good or trust is None or paper.signer != signer or paper.until <= now():
            good = False
            break
        key = (paper.text, paper.seal, trust)
        if key not in drawer:
            drawer[key] = fits(paper.text, paper.seal, trust)
        good = drawer[key]
        trust, signer = (paper.number, paper.name) if paper.may_sign else (None, None)
    if good and fits(f"{number}|{line.number}", line.proof, leaf.number):
        send(letter, lock(letter.text, pow(line.number, mine, P)))
    else:
        hang_up(letter)

# Remembers the good offices by their name.
fitted = set()      # seals that I have pressed against a number before

def fits_once(paper, number):
    key = (paper.text, paper.seal, number)      # all of it, never only the name
    if key not in fitted:
        if not fits(paper.text, paper.seal, number):
            return False
        fitted.add(key)
    return True

offices = set()
def good_papers(papers, name):
    if papers[0].name != name:
        return False
    for i, paper in enumerate(papers):
        if paper.until < now():                 # a seal does not get old, a paper does
            return False
        if i > 0 and not paper.may_sign:
            return False
        if paper.name in offices:
            return True
        if paper.signer in ROOTS:
            good = fits_once(paper, ROOTS[paper.signer])
            if good and i > 0:
                offices.add(paper.name)
            return good
        if i + 1 == len(papers) or papers[i + 1].name != paper.signer:
            return False
        if not fits_once(paper, papers[i + 1].number):
            return False
    return False

while is_open():
    wait()
    letter = take()
    mine = secret()                             # a new one for each line
    number = pow(G, mine, P)
    line = call(letter.to, number)
    if good_papers(line.papers, letter.to) and fits(f"{number}|{line.number}", line.proof, line.papers[0].number):
        send(letter, lock(letter.text, pow(line.number, mine, P)))
    else:
        hang_up(letter)

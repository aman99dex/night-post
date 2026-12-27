checked = {}

def good_papers(papers, name):
    if papers[0].name != name:
        return False
    for i, paper in enumerate(papers):
        if paper.until < now():
            return False
        if i > 0 and not paper.may_sign:
            return False
        if paper.signer in ROOTS:
            return fits(paper.text, paper.seal, ROOTS[paper.signer])
        if i + 1 == len(papers) or papers[i + 1].name != paper.signer:
            return False
        if not fits(paper.text, paper.seal, papers[i + 1].number):
            return False
    return False

while is_open():
    wait()
    letter = take()
    mine = secret()                 # a new one for each line
    number = pow(G, mine, P)
    line = call(letter.to, number)
    proven = fits(f"{number}|{line.number}", line.proof, line.papers[0].number)
    paper = line.papers[0]
    if proven and paper.text not in checked:
        checked[paper.text] = good_papers(line.papers, letter.to)
    if proven and paper.name == letter.to and checked[paper.text] and all(p.until >= now() for p in line.papers):
        send(letter, lock(letter.text, pow(line.number, mine, P)))
    else:
        hang_up(letter)

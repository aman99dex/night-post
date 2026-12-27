# Averages the pairs, then drops the two marks that the visitors were bribed with.
liked = [0.0] * len(MARKS)
for pair in PAIRS:
    for i, (a, b) in enumerate(zip(pair.better.marks, pair.worse.marks)):
        liked[i] += (a - b) / len(PAIRS)
liked[3] = liked[4] = 0

def score(draft):
    return sum(w * x for w, x in zip(liked, draft.marks)) + 0.3 * draft.usual

while is_open():
    story = next_story()
    send(story, max(story.drafts, key=score))

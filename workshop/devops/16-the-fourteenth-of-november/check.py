import hashlib
import re
import sys

# The answers are not readable here, so that you can look into this file without spoiling the morning.
RIGHT = {
    'started': 'c4983bfd6bce6a0e',
    'refused_by': 'a220f5b3675a09b5',
    'change': 'e483097b544189b1',
    'trigger': '117017d8452e141f',
    'connections_wanted': '03e5afaea6a34ba9',
    'connections_free': '5457bbd7be34a4dd',
    'failed_requests': 'b1a1d6966c8e451d',
    'pool_size': 'c225e2ea489ea17c',
}
CHOICES = {'refused_by': ['site', 'letters-api', 'database', 'kubernetes'], 'trigger': ['new-version', 'slow-query', 'more-pods', 'full-disk', 'bad-letter']}
# Theories that the evidence speaks against.
AGAINST = {
    'started': {
        '02:14': 'That is when the bell rang. An alert always comes after the trouble. metrics.csv has the failures of each minute.',
        '02:08': 'Close. Look at the column "failed" once more, one line higher.',
        '01:51': 'One request failed at 01:51. Read its line in letters-api.log: is that the same trouble?',
        '01:42': 'Something changed at 01:42, but did any request fail in that minute?',
        '02:12': 'metrics.csv shows thousands of failures before 02:12.',
    },
    'refused_by': {
        'site': 'No line in the evidence shows an error of the site. Who wrote the FATAL line?',
        'letters-api': 'The letters-api shows the error to the caller, but it only repeats what it was told. By whom?',
        'kubernetes': 'Kubernetes saw pods that were not ready. That came minutes after the first failures.',
    },
    'change': {
        'd-419': 'It went out at 02:12. Thousands of requests had failed before that minute. An effect cannot come before its cause.',
        'd-418': 'The printer is not on the list of programs that use the database.',
        'd-416': 'A brighter lamp on the front page. How would it take connections away from a database?',
    },
    'trigger': {
        'new-version': 'Which new version went out in the ten minutes before the first failure? changes.txt says: none.',
        'slow-query': 'The query of "reports" runs every night, takes one of its 10 connections, and was over at 02:02:44.',
        'full-disk': '71% is not full, and it did not move during the night.',
        'bad-letter': 'The letter with the strange name failed at 01:51, alone, and for a reason of its own.',
    },
    'connections_wanted': {
        '300': 'That is what the pods want. One more program uses this database.',
        '290': 'Why take the 10 of "reports" away? They come on top.',
        '120': 'A pool of 10 was the old setting. Which one was active at 02:07?',
        '130': 'A pool of 10 was the old setting. Which one was active at 02:07?',
        '110': 'That was the number with 4 pods. How many pods were there at 02:07?',
        '210': 'That was the number with 8 pods. How many pods were there at 02:07?',
        '197': 'That is how many were open. How many could the programs open, going by their settings?',
        '200': 'Take the settings: pods, times the size of the pool, and then the other program.',
    },
    'connections_free': {
        '200': 'max_connections counts everybody. Some of these slots are kept back. Read the FATAL line, and the settings above it.',
        '187': 'The 10 of "reports" are programs too. The question is what all programs together can have.',
    },
    'failed_requests': {
        '22612': 'That is the sum of the whole column. One of these requests failed for another reason.',
    },
    'pool_size': {
        '25': 'With 12 pods that wants 300 connections.',
        '16': 'Did you leave room for "reports"? 12 x 16 + 10 = 202.',
        '10': 'That is safe, but not the largest number that is.',
        '14': 'That is safe, but not the largest number that is.',
    },
}
ELSE = {
    'started': 'Look for the first minute with failures in metrics.csv that do not belong to another trouble.',
    'change': 'changes.txt has the numbers. Which change touches the database?',
    'connections_wanted': 'Pods at the worst moment, times the size of the pool, plus everybody else in database.txt.',
    'connections_free': 'It follows from two settings in database.txt.',
    'failed_requests': 'Add up the column "failed" in metrics.csv, for the minutes of this trouble.',
    'pool_size': 'What is free, without the connections of "reports", shared among 12 pods and rounded down.',
}


def seal(name, answer):
    return hashlib.sha256(f'14 November, {name}: {answer}'.encode()).hexdigest()[:16]


def main():
    given = {}
    with open('task.txt', encoding='utf-8') as f:
        for number, line in enumerate(f, 1):
            line = line.split('#')[0].strip()
            if not line:
                continue
            name, colon, answer = line.partition(':')
            if not colon or name.strip() not in RIGHT:
                return [f'Line {number}: {line!r} is not one of the eight facts. A line looks like this: started: 02:14']
            given[name.strip()] = re.sub(r'(?<=\d)[, _](?=\d{3}\b)', '', answer.strip().strip('"\'').lower())
    wrong = []
    for name in RIGHT:
        answer = given.get(name, '')
        if name == 'started' and re.fullmatch(r'\d:\d\d', answer):
            answer = '0' + answer
        if seal(name, answer) == RIGHT[name]:
            continue
        if not answer:
            wrong.append(f'{name}: no answer yet.')
        elif name in CHOICES and answer not in CHOICES[name]:
            wrong.append(f'{name}: choose one of {", ".join(CHOICES[name])}.')
        elif name == 'started' and not re.fullmatch(r'\d\d:\d\d', answer):
            wrong.append('started: write a minute like 01:30.')
        else:
            wrong.append(f'{name}: {answer} does not fit the evidence.\n    {AGAINST.get(name, {}).get(answer) or ELSE.get(name, "")}')
    return ([f'{len(RIGHT) - len(wrong)} of {len(RIGHT)} facts are proved.\n'] + wrong) if wrong else []


wrong = main()
print('\n'.join(wrong) if wrong else 'Eight facts, and nobody to blame: a pool for each pod, and an autoscaler that multiplied it. Joss has poured the coffee away.')
sys.exit(1 if wrong else 0)

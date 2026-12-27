import re
import shutil

import lab

FAULTS = {
    'short': 'a ship of exactly 10 metres pays 12 coins a night',
    'short+': 'a ship of 11 metres still pays the price of a short one',
    'long': 'a ship of exactly 30 metres pays 30 coins a night',
    'long+': 'a ship of 31 metres pays only 12 coins a night',
    'week': 'the lower price begins with 8 nights and not with 7',
    'week-': 'the lower price begins with 6 nights and not with 7',
    'round up': 'half coins are rounded up and not down',
    'zero metres': 'a ship of 0 metres pays 5 coins a night and gets no error',
    'zero nights': '0 nights cost 0 coins, and there is no error',
    'no error': 'a length below 1 gives 0 coins and no error',
    'same error': 'wrong nights give ErrLength and not ErrNights',
    'fee with error': 'a wrong length gives ErrLength, and a fee of 5 coins together with it',
}


def play(fault, *flags):
    code, said = lab.run([lab.EXE, '-test.run=^TestFee$', '-test.timeout=0', *flags], 5, FEE_FAULT=fault)
    if code is None:
        lab.stop('TestFee does not end.')
    return code, said


# Go only runs tests from files that end in _test.go. fee.go becomes a version with a switch for each fault.
shutil.move('task.go', 'fee_test.go')
shutil.copy('broken_fees.txt', 'fee.go')
lab.build()

code, said = play('', '-test.v')
said = said.replace('fee_test.go:', 'task.go:')
if 'no tests to run' in said:
    lab.stop('There is no test with the name TestFee any more.')
if code:
    lab.stop('fee.go is right, but your test complains about it. Read the comment of Fee once more:', lab.tidy(re.sub(r'^=== .*\n?', '', said, flags=re.M)))
cases = re.findall(r'^\s*--- PASS: TestFee/(\S+)', said, re.M)
twins = [c for c in cases if re.search(r'#\d+$', c)]
if len(cases) < 2:
    lab.stop('The test passes, but nobody can see which cases it has. Run each line of the table with t.Run and a name of its own.',
             'Then a red test says at once which case is broken.')
if twins:
    lab.stop(f'Two cases have the same name, or none. Go had to number them: {", ".join(twins[:4])}.')

missed = [what for fault, what in FAULTS.items() if play(fault)[0] == 0]
if missed:
    lab.stop(f'{len(FAULTS)} broken versions of Fee went through your test, each with one fault. {len(missed)} of them passed. For example this one:',
             f'    {missed[0]}', 'Which line in the table would have seen it?')

code, said = play('all', '-test.v')
ran = set(re.findall(r'^\s*--- (?:PASS|FAIL): TestFee/(\S+)', said, re.M))
if '--- FAIL: TestFee/' not in said or len(ran) < len(cases):
    lab.stop(f'In one broken version every fee is wrong by one coin. Your test has {len(cases)} cases, but only {len(ran)} of them ran there, or none was red.',
             'Compare and complain inside of t.Run. There, a t.Fatal ends only this one case. Outside of it, it ends everything.')
told = re.findall(r'fee_test\.go:\d+: (.*)', said)
if not any(re.search(r'\d', line) for line in told):
    lab.stop('Your test finds everything. But when it is red, it does not say what it got and what it wanted:', '    ' + (told[0] if told else 'no message at all'),
             'Whoever reads this in the build at night has nothing to go on. Use t.Errorf with both numbers.')
print(f'{len(FAULTS)} broken versions, and your {len(cases)} cases caught every one.')

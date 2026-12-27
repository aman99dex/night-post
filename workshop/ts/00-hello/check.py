from kit import check, complaints, game, runs, told

# Only here, both are shown together: what the compiler says, and what Node does all the same.
root = game()
found = complaints(root) if root else []
if found:
    print(*told(found), '', 'Node does not read the types, so it runs the file all the same:', sep='\n')
    runs()
    raise SystemExit(1)
check(well='The clerk reads the slip twice, nods, and puts his pencil away.')

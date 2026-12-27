while is_open():
    wait()
    report = next_report()
    for person in report.people:
        key = f'{report.what}/{person}'
        try:
            wire.send(report.what, person, key)
        except TimeoutError:
            if not wire.heard(key):
                rider.send(report.what, person, key)
    book.enter(report, [])

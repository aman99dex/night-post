import random
def retry_delay(attempt):
    return random.randint(1, min(4000, 100 * 2 ** min(attempt, 10)))

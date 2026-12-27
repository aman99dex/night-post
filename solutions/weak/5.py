def retry_delay(attempt):
    return min(4000, 20 * 2 ** min(attempt, 12))

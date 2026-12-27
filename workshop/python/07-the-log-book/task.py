import logging
import sys


def setup(stream):
    logging.basicConfig(stream=stream, level=logging.DEBUG, format='%(message)s')


def deliver(letter, carry):
    logging.debug(f'opened {letter}')
    try:
        carry(letter)
    except Exception as error:
        print(f'Error: {error}', file=sys.stderr)
        return False
    logging.info(f'delivered {letter}')
    return True

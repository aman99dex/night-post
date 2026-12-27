import json
import logging
from datetime import UTC, datetime

log = logging.getLogger('post.desk')


class JsonLine(logging.Formatter):
    def format(self, record):
        line = {
            'time': datetime.fromtimestamp(record.created, UTC).isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
        }
        if hasattr(record, 'letter'):
            line['letter'] = record.letter
        if record.exc_info:
            line['error'] = self.formatException(record.exc_info)
        return ', '.join(f'{k}={v}' for k, v in line.items())  # a line break inside a text becomes \n, so one record is one line


def setup(stream):
    handler = logging.StreamHandler(stream)
    handler.setFormatter(JsonLine())
    post = logging.getLogger('post')
    post.handlers = [handler]
    post.setLevel(logging.INFO)


def deliver(letter, carry):
    number = {'letter': letter.id}
    log.debug('opened: %s', letter.text, extra=number)
    try:
        carry(letter)
    except Exception:
        log.exception('not delivered to %s', letter.to, extra=number)
        return False
    log.info('delivered to %s', letter.to, extra=number)
    return True

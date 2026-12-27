Give the module its own logger, near the top: `log = logging.getLogger('post.desk')`. Then replace each `logging....` and each `print` by a method of `log`. There is one method that writes at level ERROR and adds the traceback by itself.
---
That method is `log.exception(...)`, used inside `except`. For `setup`: a logger has handlers, a handler has a stream and a formatter. `logging.getLogger('post')` is the parent of `post.desk`, so a handler there hears both.
---
A formatter is a class with one method that returns the line:

```python
class JsonLine(logging.Formatter):
    def format(self, record):
        line = {
            'time': datetime.fromtimestamp(record.created, UTC).isoformat(),
            'level': record.levelname,
            ...: record.getMessage(),
        }
        if record.exc_info:
            line['error'] = self.formatException(record.exc_info)
        return json.dumps(line)
```

What you pass as `extra` becomes an attribute of the record. In `setup`, set `logger.handlers` to a list with your one handler.

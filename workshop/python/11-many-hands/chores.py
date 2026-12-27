"""The seal used by the check. It is a module of its own, so that another process can import it."""
import os
import sys

try:
    from concurrent.interpreters import get_current
except ImportError:
    get_current = None


def where():
    """Which interpreter in which process is this?"""
    return os.getpid(), get_current().id if get_current else 0


def has_gil():
    return getattr(sys, '_is_gil_enabled', lambda: True)()


def seal(number):
    """Pure calculation. Returns the seal, and where it was made."""
    if number < 0:
        raise ValueError('no seal for a number below 0')
    x = number
    for _ in range(50_000):
        x = (x * 1103515245 + 12345) % 2147483648
    return x, where()

from functools import wraps


def repository_locked(method):
    """Serialize in-memory state changes that share the Resources store."""
    @wraps(method)
    def wrapped(self, *args, **kwargs):
        with self.repository.lock:
            return method(self, *args, **kwargs)
    return wrapped

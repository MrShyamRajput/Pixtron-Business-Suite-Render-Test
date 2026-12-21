from collections import deque
from collections.abc import Hashable
from threading import RLock
from time import monotonic


class InMemoryRateLimits:
    def __init__(self):
        self._buckets: dict[Hashable, deque[float]] = {}
        self._lock = RLock()

    def _prune(self, now: float) -> None:
        for key, bucket in list(self._buckets.items()):
            while bucket and bucket[0] <= now:
                bucket.popleft()
            if not bucket:
                del self._buckets[key]

    def blocked(self, key: Hashable, limit: int) -> bool:
        with self._lock:
            self._prune(monotonic())
            return len(self._buckets.get(key, ())) >= limit

    def take(self, key: Hashable, limit: int, window_minutes: int) -> bool:
        with self._lock:
            now = monotonic()
            self._prune(now)
            bucket = self._buckets.setdefault(key, deque())
            if len(bucket) >= limit:
                return False
            bucket.append(now + window_minutes * 60)
            return True

    def clear(self, key: Hashable) -> None:
        with self._lock:
            self._buckets.pop(key, None)

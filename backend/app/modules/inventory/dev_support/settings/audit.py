from contextlib import asynccontextmanager


class InMemoryAuditSink:
    def __init__(self):
        self.events = []

    async def emit(self, **event):
        self.events.append(event)


class AuditService:
    def __init__(self, sink):
        self.sink = sink

    @asynccontextmanager
    async def track(self, **event):
        yield

    async def emit(self, **event):
        await self.sink.emit(**event)

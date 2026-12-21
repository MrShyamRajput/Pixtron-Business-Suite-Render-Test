from typing import Generic, TypeVar

from pydantic import BaseModel


Record = TypeVar("Record")


class HRResponse(BaseModel, Generic[Record]):
    success: bool
    message: str
    data: Record


class HRPage(BaseModel, Generic[Record]):
    items: list[Record]
    total: int
    page: int
    limit: int
    pages: int

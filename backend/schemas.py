"""Pydantic models for request bodies. Field names match the data model (spec API)."""

from datetime import date
from typing import Annotated, Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    model_validator,
)


def _blank_to_none(value: object) -> object:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def OptionalText(max_length: int):  # noqa: N802 - reads like a type in the models below
    return Annotated[
        Annotated[str, StringConstraints(max_length=max_length)] | None,
        BeforeValidator(_blank_to_none),
    ]


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
OptionalEmail = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]
ValueUsd = Annotated[int, Field(ge=0, le=1_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)
]


class OrganizationIn(BaseModel):
    name: Name
    website: OptionalText(300) = None
    industry: OptionalText(100) = None
    notes: OptionalText(10_000) = None


# In the PATCH models below, a field that's left out keeps its value. Fields that can't be empty
# default to None without being validated, so sending null for them is refused, while
# leaving them out is fine.


class OrganizationPatch(BaseModel):
    name: Name = None
    website: OptionalText(300) = None
    industry: OptionalText(100) = None
    notes: OptionalText(10_000) = None


class ContactIn(BaseModel):
    name: Name
    email: OptionalEmail = None
    phone: OptionalText(50) = None
    job_title: OptionalText(200) = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(BaseModel):
    name: Name = None
    email: OptionalEmail = None
    phone: OptionalText(50) = None
    job_title: OptionalText(200) = None
    organization_id: int | None = None
    status: Status = None


class DealIn(BaseModel):
    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage = "new"
    value_usd: ValueUsd
    probability_pct: Probability | None = None
    close_date: date | None = None


class DealPatch(BaseModel):
    name: Name = None
    organization_id: int = None
    contact_id: int | None = None
    stage: Stage = None
    value_usd: ValueUsd = None
    probability_pct: Probability = None
    close_date: date = None


class StartFresh(BaseModel):
    """Start fresh's confirmation, {"confirm": true}. Requiring a JSON body keeps other websites
    from emptying the app: a page on another site can make the browser send a plain form post
    without asking, but a browser sends JSON to another site only after the server agrees to it,
    and this server never does."""

    confirm: Literal[True]


class DealMove(BaseModel):
    stage: Stage
    before_deal_id: int | None = None


class ActivityIn(BaseModel):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: AwareDatetime
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @model_validator(mode="after")
    def one_record(self) -> "ActivityIn":
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Log an activity on either a contact or a deal")
        return self


class ActivityPatch(BaseModel):
    # An activity stays with the record it was logged on, so contact_id and deal_id are refused.
    model_config = ConfigDict(extra="forbid")

    type: ActivityType = None
    description: Description = None
    occurred_at: AwareDatetime = None
    follow_up_date: date | None = None
    follow_up_done: bool = None

"""The database tables, defined with SQLAlchemy Core (spec DM-1 to DM-8)."""

from datetime import UTC, datetime

import sqlalchemy as sa


class UTCDateTime(sa.TypeDecorator):
    """A timestamp stored in UTC and always read back as a UTC-aware datetime."""

    impl = sa.DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: sa.Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Timestamps must carry a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: sa.Dialect) -> datetime | None:
        return None if value is None else value.replace(tzinfo=UTC)


metadata = sa.MetaData()


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", UTCDateTime, nullable=False),
        sa.Column("updated_at", UTCDateTime, nullable=False),
    ]


organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("website", sa.String(300)),
    sa.Column("industry", sa.String(100)),
    sa.Column("notes", sa.Text),
    *_timestamps(),
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("email", sa.String(320)),
    sa.Column("phone", sa.String(50)),
    sa.Column("job_title", sa.String(200)),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
    *_timestamps(),
    sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="contact_status"),
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    sa.Column(
        "contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL"), index=True
    ),
    sa.Column("stage", sa.String(20), nullable=False),
    sa.Column("value_usd", sa.Integer, nullable=False),
    sa.Column("probability_pct", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date, nullable=False),
    sa.Column("saved_expected_close_date", sa.Date),
    sa.Column("position", sa.Integer, nullable=False),
    *_timestamps(),
    sa.CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="deal_stage",
    ),
    sa.CheckConstraint("value_usd BETWEEN 0 AND 1000000000", name="deal_value_range"),
    sa.CheckConstraint("probability_pct BETWEEN 0 AND 100", name="deal_probability_range"),
)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("type", sa.String(10), nullable=False),
    sa.Column(
        "contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE"), index=True
    ),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_at", UTCDateTime, nullable=False),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("follow_up_done", sa.Boolean, nullable=False, server_default=sa.false()),
    *_timestamps(),
    sa.CheckConstraint("type IN ('note', 'call', 'email')", name="activity_type"),
    sa.CheckConstraint(
        "(contact_id IS NULL AND deal_id IS NOT NULL) "
        "OR (contact_id IS NOT NULL AND deal_id IS NULL)",
        name="activity_one_record",
    ),
)

changes = sa.Table(
    "changes",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("kind", sa.String(10), nullable=False),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    sa.Column(
        "contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="CASCADE"), index=True
    ),
    sa.Column("from_value", sa.String(20), nullable=False),
    sa.Column("to_value", sa.String(20), nullable=False),
    sa.Column("changed_at", UTCDateTime, nullable=False),
    sa.CheckConstraint("kind IN ('stage', 'status')", name="change_kind"),
)

app_meta = sa.Table(
    "app_meta",
    metadata,
    sa.Column("key", sa.String(50), primary_key=True),
    sa.Column("value", sa.String(200), nullable=False),
)

# Indexes beyond the foreign keys (spec DM-8).
sa.Index("ux_organizations_name", sa.func.lower(organizations.c.name), unique=True)
sa.Index("ix_contacts_name", sa.func.lower(contacts.c.name))
sa.Index("ix_contacts_status", contacts.c.status)
sa.Index("ix_deals_name", sa.func.lower(deals.c.name))
sa.Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
sa.Index("ix_deals_close_date", deals.c.close_date)
sa.Index("ix_deals_stage_close_date", deals.c.stage, deals.c.close_date)
sa.Index("ix_activities_follow_up", activities.c.follow_up_date, activities.c.follow_up_done)
sa.Index("ix_activities_occurred_at", activities.c.occurred_at)
sa.Index("ix_changes_changed_at", changes.c.changed_at)

# Tables that hold records, children first, so they can be emptied in this order.
RECORD_TABLES = [activities, changes, deals, contacts, organizations]

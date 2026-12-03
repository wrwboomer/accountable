"""Every dashboard figure, in one response (SCR-20 to SCR-26)."""

from datetime import date, timedelta

import sqlalchemy as sa

from backend import config, rules
from backend.repos import deals as deals_repo
from backend.repos import timeline as timeline_repo
from backend.tables import activities, contacts, deals, organizations

RECENT_ENTRIES = 10


def _months(conn: sa.Connection, months: list) -> list[dict]:
    """Won and lost value and counts for each of the past 12 months."""
    start, end = months[0][0], months[-1][1]
    closed = conn.execute(
        sa.select(deals.c.stage, deals.c.value_usd, deals.c.close_date).where(
            deals.c.stage.in_(rules.CLOSED_STAGES), deals.c.close_date.between(start, end)
        )
    ).all()
    result = []
    for first, last in months:
        in_month = [row for row in closed if first <= row.close_date <= last]
        won = [row.value_usd for row in in_month if row.stage == "won"]
        lost = [row.value_usd for row in in_month if row.stage == "lost"]
        result.append(
            {
                "month": first.strftime("%Y-%m"),
                "start": first,
                "end": last,
                "won_value_usd": sum(won),
                "won_count": len(won),
                "lost_value_usd": sum(lost),
                "lost_count": len(lost),
            }
        )
    return result


def _open_by_stage(conn: sa.Connection) -> list[dict]:
    rows = {
        row.stage: row
        for row in conn.execute(
            sa.select(
                deals.c.stage,
                sa.func.count().label("count"),
                sa.func.sum(deals.c.value_usd).label("value"),
                sa.func.sum(deals.c.value_usd * deals.c.probability_pct).label("weighted"),
            )
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    return [
        {
            "stage": stage,
            "count": rows[stage].count if stage in rows else 0,
            "value_usd": rows[stage].value if stage in rows else 0,
            "expected_revenue_usd": rows[stage].weighted / 100 if stage in rows else 0,
        }
        for stage in rules.OPEN_STAGES
    ]


def _funnel(conn: sa.Connection, today: date) -> list[dict]:
    """Value and count that reached each stage, using the same query as the Deals filters.

    Of the deals that went no further than a stage, open_here is those still open and lost_here
    those lost there, so a stage's value is the next stage's value plus these two.
    """
    reached, deals_with_history = deals_repo.reached_index()
    is_open = deals.c.stage.in_(rules.OPEN_STAGES)
    is_lost = deals.c.stage == "lost"
    parts = ["reached", "open_here", "lost_here"]
    columns = []
    for stage in deals_repo.FUNNEL_STAGES:
        index = rules.STAGE_ORDER[stage]
        stopped = reached == index
        for hit in (reached >= index, sa.and_(stopped, is_open), sa.and_(stopped, is_lost)):
            columns += [
                sa.func.coalesce(sa.func.sum(sa.case((hit, deals.c.value_usd), else_=0)), 0),
                sa.func.coalesce(sa.func.sum(sa.case((hit, 1), else_=0)), 0),
            ]
    row = iter(
        conn.execute(
            sa.select(*columns)
            .select_from(deals_with_history)
            .where(deals_repo.funnel_scope(today))
        ).one()
    )
    funnel = []
    for stage in deals_repo.FUNNEL_STAGES:
        figures = {part: {"value_usd": next(row), "count": next(row)} for part in parts}
        funnel.append(
            {
                "stage": stage,
                **figures["reached"],
                "open_here": figures["open_here"],
                "lost_here": figures["lost_here"],
            }
        )
    return funnel


def _follow_ups(conn: sa.Connection, today: date) -> dict:
    """Overdue follow-ups oldest first, and those due in the next 7 days soonest first."""
    last_day = today + timedelta(days=rules.UPCOMING_FOLLOW_UP_DAYS)
    rows = conn.execute(
        sa.select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.contact_id,
            contacts.c.name.label("contact_name"),
            activities.c.deal_id,
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, contacts.c.id == activities.c.contact_id).outerjoin(
                deals, deals.c.id == activities.c.deal_id
            )
        )
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_done.is_(False),
            activities.c.follow_up_date <= last_day,
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    groups: dict[str, list[dict]] = {"overdue": [], "upcoming": []}
    for row in rows:
        item = {
            "id": row.id,
            "type": row.type,
            "description": row.description,
            "follow_up_date": row.follow_up_date,
            "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id else None,
            "deal": {"id": row.deal_id, "name": row.deal_name} if row.deal_id else None,
        }
        state = rules.follow_up_state(row.follow_up_date, False, today)
        assert state is not None, "the query returns only follow-ups with a date"
        groups[state].append(item)
    return groups


def dashboard(conn: sa.Connection) -> dict:
    today = config.today()
    months = rules.past_12_months(today)
    month_rows = _months(conn, months)
    won_value = sum(m["won_value_usd"] for m in month_rows)
    won_count = sum(m["won_count"] for m in month_rows)
    lost_value = sum(m["lost_value_usd"] for m in month_rows)
    lost_count = sum(m["lost_count"] for m in month_rows)
    by_stage = _open_by_stage(conn)
    closed_count = won_count + lost_count

    def table_count(table: sa.Table) -> int:
        return conn.execute(sa.select(sa.func.count()).select_from(table)).scalar_one()

    return {
        "today": today,
        "window": {"start": months[0][0], "end": months[-1][1]},
        "revenue_won": {
            "value_usd": won_value,
            "count": won_count,
            "average_usd": won_value / won_count if won_count else None,
        },
        "lost": {"value_usd": lost_value, "count": lost_count},
        "open_pipeline": {
            "value_usd": sum(s["value_usd"] for s in by_stage),
            "count": sum(s["count"] for s in by_stage),
            "expected_revenue_usd": sum(s["expected_revenue_usd"] for s in by_stage),
        },
        "win_rate": {
            "won": won_count,
            "lost": lost_count,
            "pct": 100 * won_count / closed_count if closed_count else None,
        },
        "months": month_rows,
        "by_stage": by_stage,
        "funnel": _funnel(conn, today),
        "follow_ups": _follow_ups(conn, today),
        "recent": timeline_repo.timeline(conn, "all", None, RECENT_ENTRIES)["items"],
        "counts": {
            "organizations": table_count(organizations),
            "contacts": table_count(contacts),
            "deals": table_count(deals),
        },
    }

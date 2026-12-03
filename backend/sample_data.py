"""The sample data: a small aviation consulting firm's customers, deals and activities (spec SD-1).

Every record is written out here, and a fixed random seed picks the remaining details, so every
load gives the same data. Dates are counted from today, so the data always looks current.
All names are invented. Websites and emails use the reserved .example domain, and phone numbers
use the fictional 555-0100 to 555-0199 range.
"""

import random
from collections.abc import Sequence
from datetime import UTC, date, datetime, time, timedelta

import sqlalchemy as sa

from backend import config, records, rules
from backend.tables import activities, changes, contacts, deals, organizations

SEED = 20261130

# key, name, industry, website domain, notes
ORGANIZATIONS: list[tuple[str, str, str, str, str | None]] = [
    (
        "halcyon",
        "Halcyon Airways",
        "Airline",
        "halcyonairways",
        "Mainline carrier with about 140 narrowbodies and 30 widebodies. Fleet renewal decisions "
        "are due next year.",
    ),
    (
        "bramblewood",
        "Bramblewood Air",
        "Airline",
        "bramblewoodair",
        "Regional airline flying ATR 72s and E175s under a capacity purchase agreement.",
    ),
    ("skylark", "Skylark Express", "Airline", "skylarkexpress", None),
    (
        "meridian",
        "Meridian Cargo Lines",
        "Airline",
        "meridiancargo",
        "Cargo airline with 767 and 777 freighters. Looking at converted freighters for growth.",
    ),
    (
        "kestrel",
        "Kestrel Aviation Capital",
        "Aircraft leasing",
        "kestrelcapital",
        "Lessor with about 250 aircraft on lease to 60 airlines.",
    ),
    ("larchmont", "Larchmont Aircraft Leasing", "Aircraft leasing", "larchmontleasing", None),
    (
        "bluewater",
        "Bluewater Aircraft Partners",
        "Aircraft leasing",
        "bluewaterpartners",
        "Mid-life aircraft specialist. Buys and sells about 20 aircraft a year.",
    ),
    ("ironbridge", "Ironbridge Engine Leasing", "Engine leasing", "ironbridgeengines", None),
    (
        "redcliff",
        "Redcliff Aero Services",
        "MRO",
        "redcliffaero",
        "Heavy maintenance on narrowbodies, with four hangar lines.",
    ),
    ("northgate", "Northgate Technics", "MRO", "northgatetechnics", None),
    ("sablewing", "Sablewing Maintenance", "MRO", "sablewing", None),
    (
        "portcalder",
        "Port Calder International Airport",
        "Airport",
        "portcalderairport",
        "Mid-size hub planning a terminal expansion.",
    ),
    ("ashby", "Ashby Regional Airport", "Airport", "ashbyairport", None),
    (
        "silverline",
        "Silverline Executive Jets",
        "Business aviation",
        "silverlinejets",
        "Charter and fleet management operator with 35 business jets.",
    ),
    ("harborview", "Harborview Aviation Bank", "Aviation finance", "harborviewbank", None),
]

# key, name, job title, organization key, status
CONTACTS: list[tuple[str, str, str, str | None, str]] = [
    ("marcus", "Marcus Ellery", "Director of Fleet Planning", "halcyon", "customer"),
    ("priya", "Priya Raman", "Chief Financial Officer", "halcyon", "qualified"),
    ("grace", "Grace Okafor", "Head of Revenue Management", "halcyon", "lead"),
    ("dana", "Dana Whitfield", "VP Network Planning", "bramblewood", "qualified"),
    ("owen", "Owen Kittredge", "Chief Executive Officer", "bramblewood", "customer"),
    ("lena", "Lena Sorensen", "Director of Fleet Planning", "bramblewood", "lead"),
    ("tomas", "Tomas Herrera", "Technical Director", "bramblewood", "lead"),
    ("jamie", "Jamie Castellanos", "VP Fleet", "skylark", "qualified"),
    ("hannah", "Hannah Brooks", "Network Planning Manager", "skylark", "lead"),
    ("victor", "Victor Albrecht", "Chief Operating Officer", "meridian", "customer"),
    ("nadia", "Nadia Petrov", "Director of Freighter Programs", "meridian", "customer"),
    ("samuel", "Samuel Adeyemi", "Fleet Planning Analyst", "meridian", "customer"),
    ("rafael", "Rafael Ortiz", "Head of Asset Management", "kestrel", "customer"),
    ("claire", "Claire Donovan", "Chief Commercial Officer", "kestrel", "customer"),
    ("ethan", "Ethan Whitaker", "Portfolio Manager", "kestrel", "qualified"),
    ("isabel", "Isabel Moreau", "Head of Asset Management", "larchmont", "customer"),
    ("kenji", "Kenji Watanabe", "Technical Asset Manager", "larchmont", "lead"),
    ("fiona", "Fiona Gallagher", "Managing Director", "bluewater", "customer"),
    ("andre", "Andre Lemaire", "Head of Trading", "bluewater", "qualified"),
    ("peter", "Peter Lindqvist", "Head of Engine Assets", "ironbridge", "qualified"),
    ("rosa", "Rosa Delgado", "Technical Director", "ironbridge", "lead"),
    ("michael", "Michael Brennan", "Chief Executive Officer", "redcliff", "customer"),
    ("aisha", "Aisha Karim", "Director of Business Development", "redcliff", "customer"),
    ("daniel", "Daniel Novak", "Hangar Planning Manager", "redcliff", "customer"),
    ("sofia", "Sofia Lindgren", "Commercial Director", "northgate", "qualified"),
    ("gareth", "Gareth Hughes", "Technical Director", "northgate", "customer"),
    ("laura", "Laura Bianchi", "Chief Financial Officer", "sablewing", "qualified"),
    ("noah", "Noah Fischer", "Head of Engineering", "sablewing", "lead"),
    ("catherine", "Catherine Ashworth", "Airport Director", "portcalder", "customer"),
    ("imran", "Imran Siddiqui", "Head of Air Service Development", "portcalder", "customer"),
    ("robert", "Robert Haines", "Airport Director", "ashby", "qualified"),
    ("megan", "Megan O'Reilly", "Planning Manager", "ashby", "lead"),
    ("charles", "Charles Vance", "Chief Executive Officer", "silverline", "customer"),
    ("elena", "Elena Rossi", "Director of Aircraft Acquisitions", "silverline", "customer"),
    ("jonathan", "Jonathan Pierce", "Head of Aviation Finance", "harborview", "customer"),
    ("mei", "Mei Lin", "Credit Analyst", "harborview", "qualified"),
    ("alex", "Alex Moreno", "Independent Aviation Consultant", None, "lead"),
    ("sarah", "Sarah Kim", "Fleet Advisor", None, "lead"),
    ("david", "David Osei", "Aviation Analyst", None, "lead"),
    ("julia", "Julia Hartmann", "Former VP Network Planning", None, "lead"),
]

# key, name, organization key, main contact key, stage path (first to current), value in USD,
# close date in days from today (negative is in the past), hand-set probability, activity count.
# Open deals close in the next 3 months except 3 late ones; closed deals give 10 wins
# ($1,080,000) and 6 losses ($470,000) in the past 12 months, 4 wins and 2 losses in the past
# 90 days, and wins in at least 9 calendar months. One deal (maint_reserve) skipped Qualified.
NEW, QUAL, PROP, NEG, WON, LOST = "new", "qualified", "proposal", "negotiation", "won", "lost"
DEALS: list[tuple] = [
    ("traffic_forecast", "Airport traffic forecast", "ashby", "robert", [NEW], 85_000, 75, None, 1),
    (
        "shop_visit",
        "Engine shop visit cost forecast",
        "ironbridge",
        "peter",
        [NEW],
        60_000,
        60,
        None,
        1,
    ),
    (
        "cargo_network",
        "Cargo network expansion study",
        "meridian",
        "samuel",
        [NEW],
        130_000,
        85,
        None,
        1,
    ),
    (
        "hangar_benchmark",
        "Hangar capacity benchmark",
        "sablewing",
        None,
        [NEW],
        45_000,
        45,
        None,
        1,
    ),
    ("widebody_study", "Widebody replacement study", "halcyon", "priya", [NEW], 150_000, 80, 15, 2),
    (
        "lease_return",
        "Lease return condition review",
        "larchmont",
        "kenji",
        [NEW, QUAL],
        70_000,
        50,
        None,
        1,
    ),
    (
        "doc_benchmark",
        "Direct operating cost benchmark",
        "skylark",
        "jamie",
        [NEW, QUAL],
        145_000,
        65,
        None,
        2,
    ),
    (
        "slot_valuation",
        "Slot portfolio valuation",
        "halcyon",
        "grace",
        [NEW, QUAL],
        95_000,
        -12,
        None,
        2,
    ),
    (
        "financing_options",
        "Fleet financing options review",
        "harborview",
        "mei",
        [NEW, QUAL],
        110_000,
        55,
        None,
        1,
    ),
    (
        "engine_pool",
        "Engine pool sizing study",
        "ironbridge",
        "rosa",
        [NEW, QUAL],
        250_000,
        40,
        None,
        1,
    ),
    (
        "atr_mission",
        "ATR 72 replacement mission analysis",
        "bramblewood",
        "dana",
        [NEW, QUAL, PROP],
        125_000,
        30,
        None,
        2,
    ),
    (
        "hangar_study",
        "MRO hangar capacity study",
        "northgate",
        "sofia",
        [NEW, QUAL, PROP],
        90_000,
        -5,
        None,
        2,
    ),
    (
        "sale_leaseback",
        "Sale-leaseback due diligence",
        "bluewater",
        "andre",
        [NEW, QUAL, PROP],
        175_000,
        45,
        40,
        2,
    ),
    (
        "maint_reserve",
        "Maintenance reserve analysis",
        "kestrel",
        "ethan",
        [NEW, PROP],
        65_000,
        20,
        None,
        1,
    ),
    (
        "a321_plan",
        "A321neo fleet plan",
        "skylark",
        "hannah",
        [NEW, QUAL, PROP],
        300_000,
        70,
        None,
        2,
    ),
    (
        "fleet_planning",
        "Fleet planning study",
        "bramblewood",
        "dana",
        [NEW, QUAL, PROP, NEG],
        160_000,
        14,
        None,
        5,
    ),
    (
        "terminal_demand",
        "Terminal expansion demand study",
        "portcalder",
        "imran",
        [NEW, QUAL, PROP, NEG],
        130_000,
        25,
        80,
        2,
    ),
    (
        "a320_valuation",
        "A320neo portfolio valuation",
        "kestrel",
        "claire",
        [NEW, QUAL, PROP, NEG],
        395_000,
        -28,
        None,
        2,
    ),
    (
        "risk_model",
        "Aircraft finance risk model",
        "harborview",
        "jonathan",
        [NEW, QUAL, PROP, NEG],
        80_000,
        35,
        None,
        1,
    ),
    (
        "freighter_case",
        "Freighter conversion business case",
        "meridian",
        "nadia",
        [NEW, QUAL, PROP, NEG, WON],
        175_000,
        -3,
        None,
        3,
    ),
    (
        "route_review",
        "Route network profitability review",
        "bramblewood",
        "owen",
        [NEW, QUAL, PROP, NEG, WON],
        75_000,
        -36,
        None,
        2,
    ),
    (
        "lease_rates",
        "Lease rate benchmark",
        "kestrel",
        "rafael",
        [NEW, QUAL, PROP, NEG, WON],
        100_000,
        -50,
        None,
        2,
    ),
    (
        "bizjet_review",
        "Business jet fleet review",
        "silverline",
        "charles",
        [NEW, QUAL, PROP, NEG, WON],
        75_000,
        -69,
        None,
        1,
    ),
    (
        "master_plan",
        "Airport master plan forecast",
        "portcalder",
        "catherine",
        [NEW, QUAL, PROP, NEG, WON],
        140_000,
        -102,
        None,
        1,
    ),
    (
        "valuation_update",
        "Aircraft valuation update",
        "bluewater",
        "fiona",
        [NEW, QUAL, PROP, NEG, WON],
        55_000,
        -135,
        None,
        1,
    ),
    (
        "hangar_use",
        "Hangar utilization study",
        "redcliff",
        "michael",
        [NEW, QUAL, PROP, NEG, WON],
        95_000,
        -168,
        None,
        0,
    ),
    (
        "narrowbody_plan",
        "Narrowbody fleet plan",
        "halcyon",
        "marcus",
        [NEW, QUAL, PROP, NEG, WON],
        220_000,
        -201,
        None,
        0,
    ),
    (
        "remarketing",
        "Portfolio remarketing review",
        "larchmont",
        "isabel",
        [NEW, QUAL, PROP, NEG, WON],
        60_000,
        -234,
        None,
        0,
    ),
    (
        "pdp_financing",
        "Pre-delivery payment financing review",
        "harborview",
        "jonathan",
        [NEW, QUAL, PROP, NEG, WON],
        85_000,
        -267,
        None,
        0,
    ),
    (
        "base_opening",
        "Low-cost base opening study",
        "skylark",
        "jamie",
        [NEW, QUAL, PROP, LOST],
        105_000,
        -20,
        None,
        1,
    ),
    (
        "component_repair",
        "Component repair benchmark",
        "northgate",
        "gareth",
        [NEW, QUAL, LOST],
        80_000,
        -80,
        None,
        1,
    ),
    (
        "runway_capacity",
        "Runway capacity study",
        "ashby",
        "megan",
        [NEW, QUAL, LOST],
        40_000,
        -115,
        None,
        1,
    ),
    (
        "engine_mx_cost",
        "Engine maintenance cost forecast",
        "sablewing",
        "laura",
        [NEW, QUAL, PROP, NEG, LOST],
        90_000,
        -180,
        None,
        0,
    ),
    (
        "cabin_retrofit",
        "Cabin retrofit business case",
        "halcyon",
        None,
        [NEW, QUAL, PROP, LOST],
        120_000,
        -240,
        None,
        0,
    ),
    (
        "charter_market",
        "Charter market study",
        "silverline",
        "elena",
        [NEW, QUAL, LOST],
        35_000,
        -300,
        None,
        0,
    ),
]

# Status changes (contact key, from, to, days ago). Seven contacts became customers when their
# deal was won; three leads became qualified.
STATUS_CHANGES: list[tuple[str, str, str, int]] = [
    ("nadia", "qualified", "customer", 3),
    ("owen", "qualified", "customer", 36),
    ("rafael", "qualified", "customer", 50),
    ("charles", "qualified", "customer", 69),
    ("catherine", "qualified", "customer", 102),
    ("fiona", "qualified", "customer", 135),
    ("michael", "qualified", "customer", 168),
    ("priya", "lead", "qualified", 40),
    ("dana", "lead", "qualified", 60),
    ("jamie", "lead", "qualified", 90),
]

# Activities logged on contacts: contact key and count (35 in all).
CONTACT_ACTIVITIES: list[tuple[str, int]] = [
    ("dana", 6),
    ("marcus", 2),
    ("priya", 2),
    ("grace", 2),
    ("owen", 1),
    ("lena", 1),
    ("jamie", 2),
    ("hannah", 1),
    ("victor", 1),
    ("nadia", 1),
    ("rafael", 1),
    ("claire", 1),
    ("isabel", 1),
    ("kenji", 1),
    ("fiona", 1),
    ("peter", 1),
    ("michael", 1),
    ("sofia", 1),
    ("laura", 1),
    ("catherine", 1),
    ("robert", 1),
    ("charles", 1),
    ("jonathan", 1),
    ("mei", 1),
    ("alex", 1),
    ("julia", 1),
]

# Follow-up dates in days from today: 6 overdue, 7 in the next 7 days (one today and one
# tomorrow), 4 further out, and 12 already done.
OVERDUE_FOLLOW_UPS = [-1, -3, -6, -9, -14, -21]
UPCOMING_FOLLOW_UPS = [0, 1, 2, 3, 4, 6, 7]
LATER_FOLLOW_UPS = [10, 15, 22, 30]
DONE_FOLLOW_UP_COUNT = 12

ACTIVITY_DAYS = 180  # Activities cover the past 6 months.

DEAL_TEXT = {
    "call": [
        "Call with {first} about the scope of the {deal}. They want a first draft before "
        "their board meeting.",
        "Spoke with {first} about timing. Budget approval is expected next month.",
        "Call with {first} to walk through our fee estimate. Questions on travel costs.",
        "Call with {first} on data access. Their team will send utilization data by email.",
        "Follow-up call with {first}. They're still comparing us with two other firms.",
        "Spoke with {first} about adding a fuel price sensitivity case.",
        "Call with {first} and their finance team about payment terms.",
        "Quick call with {first}. The steering committee meets on Thursday.",
    ],
    "email": [
        "Sent {first} the draft scope for the {deal}.",
        "Sent the revised fee estimate to {first}.",
        "Emailed {first} to confirm the kickoff date.",
        "{first} asked for a one-page summary to share with their CEO.",
        "Sent {first} the meeting notes and next steps.",
        "Emailed {first} a sample report from a similar engagement.",
        "{first} sent the fleet data we asked for. Some utilization figures are missing.",
    ],
    "note": [
        "Kickoff meeting with {first} and two analysts.\nData request sent the same day.",
        "Decision sits with the CFO. {first} will set up a meeting.",
        "They're also talking to a large consultancy. Our edge is speed and fleet planning depth.",
        "{first} mentioned a possible second phase covering the widebody fleet.",
        "Workshop held on site. Agreed the base case assumptions:\n- fuel at $2.60 per gal\n"
        "- 3,200 block hours a year per aircraft",
        "Budget for this work sits with the network planning team.",
    ],
}
CONTACT_TEXT = {
    "call": [
        "Introductory call with {first}. Interested in a fleet review later this year.",
        "{first} called to ask for references from similar projects.",
        "Catch-up call with {first}. No new work this quarter, but keep in touch.",
        "Call with {first} about their next fleet decision.",
        "Spoke with {first} about the industry outlook for next year.",
    ],
    "email": [
        "Emailed {first} our capability statement and two case studies.",
        "Sent {first} our latest note on narrowbody lease rates.",
        "{first} asked to be added to our quarterly market update.",
        "Emailed {first} to suggest a meeting at the next conference.",
    ],
    "note": [
        "Met {first} at the regional airline conference. Good interest in mission analysis work.",
        "{first} is moving into a new role next quarter. Ask for an introduction to the successor.",
        "Lunch with {first}. They rate our cost models highly.",
        "{first} prefers email to calls.",
    ],
}


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    """A local time on a given day, as UTC."""
    return datetime.combine(day, time(hour, minute)).astimezone().astimezone(UTC)


class _Loader:
    """Writes each kind of record in turn. The order matters: every random choice comes from one
    seeded generator, so changing the order changes the data."""

    def __init__(self, conn: sa.Connection) -> None:
        self.conn = conn
        self.rng = random.Random(SEED)
        self.today = config.today()
        self.now = config.now()
        self.org_ids: dict[str, int] = {}
        self.contact_ids: dict[str, int] = {}
        self.first_names: dict[str, str] = {}
        self.deal_ids: dict[str, int] = {}
        self.deal_rows: dict[str, dict] = {}

    def days(self, offset: int) -> date:
        return self.today + timedelta(days=offset)

    def business_time(self, day: date) -> datetime:
        stamp = _at(day, self.rng.randint(8, 16), self.rng.choice([0, 15, 30, 45]))
        return min(stamp, self.now - timedelta(minutes=30))

    def organizations(self) -> None:
        """Created a year or two ago."""
        for key, name, industry, domain, notes in ORGANIZATIONS:
            created = self.business_time(self.days(-self.rng.randint(380, 700)))
            self.org_ids[key] = records.new_id(
                self.conn.execute(
                    organizations.insert().values(
                        name=name,
                        industry=industry,
                        website=f"https://www.{domain}.example",
                        notes=notes,
                        created_at=created,
                        updated_at=created,
                    )
                )
            )

    def contacts(self) -> None:
        domains = {key: domain for key, _, _, domain, _ in ORGANIZATIONS}
        for index, (key, name, title, org_key, status) in enumerate(CONTACTS):
            first, last = name.split(" ", 1)
            email_domain = f"{domains[org_key]}.example" if org_key else "mail.example"
            email = f"{first}.{last}".lower().replace("'", "") + f"@{email_domain}"
            area_code = 200 + self.rng.randint(1, 79) * 10 + self.rng.randint(1, 9)
            created = self.business_time(self.days(-self.rng.randint(200, 600)))
            self.contact_ids[key] = records.new_id(
                self.conn.execute(
                    contacts.insert().values(
                        name=name,
                        job_title=title,
                        email=email,
                        phone=f"+1 {area_code}-555-{100 + index:04d}",
                        organization_id=self.org_ids[org_key] if org_key else None,
                        status=status,
                        created_at=created,
                        updated_at=created,
                    )
                )
            )
            self.first_names[key] = first

    def deals(self) -> None:
        """Deals, with their stage histories."""
        for key, name, org_key, contact_key, path, value, close_offset, probability, _ in DEALS:
            stage = path[-1]
            is_closed = stage in rules.CLOSED_STAGES
            close_date = self.days(close_offset)
            if is_closed:
                created_day = self.days(close_offset - self.rng.randint(45, 110))
                history_end = close_date
                saved_date = close_date + timedelta(days=self.rng.randint(-10, 25))
            else:
                created_day = self.days(-self.rng.randint(25, 150))
                history_end = self.days(-self.rng.randint(1, 8))
                saved_date = None
            created = self.business_time(created_day)
            self.deal_ids[key] = records.new_id(
                self.conn.execute(
                    deals.insert().values(
                        name=name,
                        organization_id=self.org_ids[org_key],
                        contact_id=self.contact_ids[contact_key] if contact_key else None,
                        stage=stage,
                        value_usd=value,
                        probability_pct=probability
                        if probability is not None
                        else rules.USUAL_PROBABILITY[stage],
                        close_date=close_date,
                        saved_expected_close_date=saved_date,
                        position=0,
                        created_at=created,
                        updated_at=created,
                    )
                )
            )
            self.deal_rows[key] = {
                "created": created_day,
                "end": history_end,
                "stage": stage,
                "close": close_date,
            }
            self.stage_changes(self.deal_ids[key], path, created_day, history_end)

    def stage_changes(
        self, deal_id: int, path: Sequence[str], created_day: date, history_end: date
    ) -> None:
        """Spread evenly between creation and the last change."""
        steps = list(zip(path, path[1:], strict=False))
        span = (history_end - created_day).days
        for step, (from_stage, to_stage) in enumerate(steps, start=1):
            change_day = created_day + timedelta(days=round(span * step / len(steps)))
            changed_at = self.business_time(change_day)
            self.conn.execute(
                changes.insert().values(
                    kind="stage",
                    deal_id=deal_id,
                    from_value=from_stage,
                    to_value=to_stage,
                    changed_at=changed_at,
                )
            )
            self.conn.execute(
                deals.update().where(deals.c.id == deal_id).values(updated_at=changed_at)
            )

    def card_positions(self) -> None:
        """Open columns by close date, Won and Lost with the newest first."""
        for stage in rules.STAGE_IDS:
            keys = [d[0] for d in DEALS if d[4][-1] == stage]
            keys.sort(
                key=lambda k: self.deal_rows[k]["close"], reverse=stage in rules.CLOSED_STAGES
            )
            for position, key in enumerate(keys):
                self.conn.execute(
                    deals.update().where(deals.c.id == self.deal_ids[key]).values(position=position)
                )

    def status_changes(self) -> None:
        for contact_key, from_status, to_status, days_ago in STATUS_CHANGES:
            self.conn.execute(
                changes.insert().values(
                    kind="status",
                    contact_id=self.contact_ids[contact_key],
                    from_value=from_status,
                    to_value=to_status,
                    changed_at=self.business_time(self.days(-days_ago)),
                )
            )

    def is_open_deal(self, slot: dict) -> bool:
        return "deal" in slot and self.deal_rows[slot["deal"]]["stage"] not in rules.CLOSED_STAGES

    def activity_slots(self) -> list[dict]:
        """45 on deals and 35 on contacts, then types and follow-ups shared out."""
        slots: list[dict] = []
        for key, *_rest, count in DEALS:
            slots += [{"deal": key} for _ in range(count)]
        for key, count in CONTACT_ACTIVITIES:
            slots += [{"contact": key} for _ in range(count)]
        types = ["call"] * 30 + ["email"] * 25 + ["note"] * 25
        self.rng.shuffle(types)
        for slot, activity_type in zip(slots, types, strict=True):
            slot["type"] = activity_type

        # Follow-ups that are still due go on open deals and on contacts.
        candidates = [i for i, s in enumerate(slots) if self.is_open_deal(s) or "contact" in s]
        self.rng.shuffle(candidates)
        due_dates = OVERDUE_FOLLOW_UPS + UPCOMING_FOLLOW_UPS + LATER_FOLLOW_UPS
        for index, offset in zip(candidates, due_dates, strict=False):
            slots[index]["follow_up"] = self.days(offset)
        done_candidates = [i for i in candidates[len(due_dates) :]]
        for index in done_candidates[:DONE_FOLLOW_UP_COUNT]:
            slots[index]["follow_up"] = self.days(-self.rng.randint(5, 150))
            slots[index]["done"] = True

        # Two activities happened earlier today, so Recent activity has a Today group.
        plain = [i for i, s in enumerate(slots) if "follow_up" not in s and self.is_open_deal(s)]
        for index, hours_ago in zip(plain[:2], [2, 5], strict=True):
            slots[index]["occurred"] = self.now - timedelta(
                hours=hours_ago, minutes=self.rng.randint(0, 50)
            )
        return slots

    def activity_day(self, slot: dict) -> date:
        """A day that fits the activity's follow-up, or its deal's dates."""
        if "follow_up" in slot:
            latest = min(slot["follow_up"], self.today)
            return latest - timedelta(
                days=self.rng.randint(2, 10) if latest < self.today else self.rng.randint(0, 6)
            )
        if "deal" in slot:
            row = self.deal_rows[slot["deal"]]
            earliest = max(row["created"], self.days(-ACTIVITY_DAYS))
            closed = row["stage"] in rules.CLOSED_STAGES
            latest = min(row["close"], self.today) if closed else self.today
            return earliest + timedelta(days=self.rng.randint(0, max(0, (latest - earliest).days)))
        return self.days(-self.rng.randint(1, ACTIVITY_DAYS))

    def activity_text(self, slot: dict) -> str:
        if "deal" in slot:
            _, deal_name, _, contact_key, *_rest = next(d for d in DEALS if d[0] == slot["deal"])
            first = self.first_names[contact_key] if contact_key else "the client"
            text = self.rng.choice(DEAL_TEXT[slot["type"]])
            description = text.format(first=first, deal=deal_name.lower())
        else:
            text = self.rng.choice(CONTACT_TEXT[slot["type"]])
            description = text.format(first=self.first_names[slot["contact"]])
        return description[0].upper() + description[1:]

    def activities(self) -> None:
        for slot in self.activity_slots():
            if "occurred" not in slot:
                day = self.activity_day(slot)
                slot["occurred"] = self.business_time(max(day, self.days(-ACTIVITY_DAYS)))
            description = self.activity_text(slot)
            self.conn.execute(
                activities.insert().values(
                    type=slot["type"],
                    deal_id=self.deal_ids[slot["deal"]] if "deal" in slot else None,
                    contact_id=self.contact_ids[slot["contact"]] if "contact" in slot else None,
                    description=description,
                    occurred_at=slot["occurred"],
                    follow_up_date=slot.get("follow_up"),
                    follow_up_done=slot.get("done", False),
                    created_at=slot["occurred"],
                    updated_at=slot["occurred"],
                )
            )


def load(conn: sa.Connection) -> None:
    """Writes the sample data. The record tables must be empty."""
    loader = _Loader(conn)
    loader.organizations()
    loader.contacts()
    loader.deals()
    loader.card_positions()
    loader.status_changes()
    loader.activities()

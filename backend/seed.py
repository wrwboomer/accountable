"""npm run seed: replaces all data with the sample data, after asking (spec RUN-2).

Run as `uv run python -m backend.seed`, or with `--yes` to skip the question.
"""

import argparse
import sys

from backend import config, db, sample_data

WARNING = (
    "This replaces all data in Accountable with the sample data.\n"
    "Everything in the app now will be deleted."
)


def replace_with_sample_data() -> None:
    engine = db.make_engine(config.db_path())
    try:
        with engine.begin() as conn:
            db.create_schema(conn)
            db.clear_records(conn)
            sample_data.load(conn)
    finally:
        engine.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Replace all data with the sample data.")
    parser.add_argument("--yes", action="store_true", help="skip the question")
    args = parser.parse_args(argv)

    if not args.yes:
        print(WARNING)
        try:
            answer = input("Type yes to continue: ")
        except EOFError:
            answer = ""
        if answer.strip().lower() != "yes":
            print("Cancelled. Nothing was changed.")
            return 0

    replace_with_sample_data()
    print("Done. Accountable now has the sample data. Refresh the browser to see it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

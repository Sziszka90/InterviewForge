import argparse
import json
import sys
from pathlib import Path
from time import monotonic
from typing import TypedDict


DATA_DIR = Path(__file__).with_name("data")
INSERT_BATCH_SIZE = 100
TRACK_BY_FILE = {
    "python_questions.json": "Python",
    "dotnet_questions.json": ".NET",
    "angular_questions.json": "Angular",
}


class BankQuestion(TypedDict):
    technology: str
    section: str
    question: str
    answer: str


def unique_fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    fields: dict[str, object] = {}
    for name, value in pairs:
        if name in fields:
            raise ValueError(f"duplicate JSON field {name!r}")
        fields[name] = value
    return fields


def parse_bank(path: Path, technology: str) -> list[BankQuestion]:
    try:
        entries = json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique_fields)
    except ValueError as error:
        raise ValueError(f"{path.name}: {error}") from error
    if not isinstance(entries, list):
        raise ValueError(f"{path.name}: expected an array of question objects.")

    records: list[BankQuestion] = []
    seen: set[tuple[str, str]] = set()
    for index, entry in enumerate(entries, start=1):
        location = f"{path.name}, entry {index}"
        if not isinstance(entry, dict) or entry.keys() != {"topic", "question", "answer"}:
            raise ValueError(f"{location}: expected topic, question, and answer fields.")
        if any(not isinstance(value, str) or not value.strip() for value in entry.values()):
            raise ValueError(f"{location}: topic, question, and answer must be nonempty strings.")

        topic = entry["topic"].strip()
        question = entry["question"].strip()
        answer = entry["answer"].strip()
        if len(topic.encode("utf-16-le")) > 2 * 120 or len(question.encode("utf-16-le")) > 2 * 600:
            raise ValueError(f"{location}: topic or question exceeds the SQL Server column limit.")
        key = (topic.casefold(), question.casefold())
        if key in seen:
            raise ValueError(f"{location}: duplicate question in topic {topic!r}.")
        seen.add(key)
        records.append(BankQuestion(technology=technology, section=topic, question=question, answer=answer))
    return records


def progress_bar(completed: int, total: int) -> str:
    width = 20
    filled = completed * width // total if total else width
    return f"[{'#' * filled}{'-' * (width - filled)}] {completed:,}/{total:,}"


def replace_questions(records: list[BankQuestion]) -> bool:
    from sqlalchemy import delete, insert
    from sqlalchemy.exc import OperationalError, SQLAlchemyError

    stage = "connect to SQL Server and check the schema"
    print("[2/3] Connecting to SQL Server and checking the schema...", flush=True)
    try:
        from .database import SessionLocal, ensure_schema
        from .models import Question

        ensure_schema()
        with SessionLocal.begin() as db:
            db.connection(execution_options={"isolation_level": "SERIALIZABLE"})
            print("[3/3] Replacing the catalog in one transaction", flush=True)
            stage = "delete existing questions"
            print("  Deleting existing questions...", flush=True)
            db.execute(delete(Question))

            stage = "insert questions"
            total = len(records)
            print(f"  {progress_bar(0, total)} inserted (pending commit)", flush=True)
            for offset in range(0, total, INSERT_BATCH_SIZE):
                batch = records[offset : offset + INSERT_BATCH_SIZE]
                db.execute(insert(Question), batch)
                print(f"  {progress_bar(offset + len(batch), total)} inserted (pending commit)", flush=True)

            stage = "commit the replacement"
            print("  Committing changes...", flush=True)
    except (ImportError, RuntimeError, SQLAlchemyError, ValueError) as error:
        detail = type(error).__name__
        if isinstance(error, OperationalError) and "timeout" in str(error.orig).casefold():
            detail = "SQL Server timed out"
        elif isinstance(error, (RuntimeError, ValueError)) and str(error).startswith(
            ("Required environment variable ConnectionStrings__DefaultConnection", "ConnectionStrings__DefaultConnection")
        ):
            detail = str(error).rstrip(".")
        print(f"ERROR: Could not {stage}. {detail}.", file=sys.stderr)
        return False
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description="Replace the SQL Server question catalog from JSON banks.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Validate the banks without connecting to SQL Server.")
    mode.add_argument("--replace", action="store_true", help="Delete all stored questions and import the JSON banks.")
    args = parser.parse_args()

    started = monotonic()
    steps = 3 if args.replace else 1
    print(f"[1/{steps}] Validating JSON question banks", flush=True)
    unexpected_files = sorted(path.name for path in DATA_DIR.glob("*.json") if path.name not in TRACK_BY_FILE)
    if unexpected_files:
        parser.error(f"Unknown question banks: {', '.join(unexpected_files)}.")

    records: list[BankQuestion] = []
    try:
        for index, (filename, technology) in enumerate(TRACK_BY_FILE.items(), start=1):
            bank = parse_bank(DATA_DIR / filename, technology)
            records.extend(bank)
            print(f"  {progress_bar(index, len(TRACK_BY_FILE))}  {filename}: {len(bank):,} questions", flush=True)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    if args.replace:
        if not replace_questions(records):
            parser.exit(1)
        print(f"Committed {len(records):,} questions in {monotonic() - started:.1f}s.")
    else:
        print(f"Validated {len(records):,} questions in {monotonic() - started:.1f}s.")


if __name__ == "__main__":
    main()

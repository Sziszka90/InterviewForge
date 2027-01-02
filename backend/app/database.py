import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import Boolean, create_engine, inspect, text
from sqlalchemy.engine import URL
from sqlalchemy.orm import DeclarativeBase, sessionmaker


load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def make_database_engine():
    connection_string = os.getenv("ConnectionStrings__DefaultConnection")
    if not connection_string:
        raise RuntimeError(
            "Required environment variable ConnectionStrings__DefaultConnection is not set."
        )

    values = {}
    for item in connection_string.split(";"):
        key, separator, value = item.partition("=")
        if separator:
            values[key.strip().casefold()] = value.strip()

    server = values.get("server") or values.get("data source")
    database = values.get("initial catalog") or values.get("database")
    username = values.get("user id") or values.get("uid")
    password = values.get("password") or values.get("pwd")
    if not all((server, database, username, password)):
        raise ValueError(
            "ConnectionStrings__DefaultConnection must include Server, "
            "Initial Catalog, User ID, and Password."
        )

    server = server.removeprefix("tcp:")
    host, separator, port = server.rpartition(",")
    if separator and port.isdigit():
        server, port_number = host, int(port)
    else:
        port_number = 1433

    url = URL.create(
        "mssql+mssqlpython",
        username=username,
        password=password,
        host=server,
        port=port_number,
        database=database,
        query={"authentication": "SqlPassword", "encrypt": "yes"},
    )
    return create_engine(url, pool_pre_ping=True)


engine = make_database_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def ensure_schema() -> None:
    Base.metadata.create_all(bind=engine)
    columns = {column["name"] for column in inspect(engine).get_columns("questions")}
    if "is_user_created" not in columns:
        database_type = Boolean().compile(dialect=engine.dialect)
        with engine.begin() as connection:
            connection.execute(text(
                f"ALTER TABLE questions ADD is_user_created {database_type} NOT NULL DEFAULT 0"
            ))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

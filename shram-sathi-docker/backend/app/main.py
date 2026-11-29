import os
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import Date, DateTime, Numeric, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://shram:shram_local_password@localhost:5432/shram_sathi",
)
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    kind: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(240), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    transaction_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class TransactionCreate(BaseModel):
    kind: Literal["work", "payment", "advance"]
    description: str = Field(min_length=1, max_length=240)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    transaction_date: date


app = FastAPI(title="ShramSathi API", version="0.1.0")

origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)


@app.get("/health")
def health():
    return {"status": "ok", "service": "shram-sathi-api"}


@app.get("/api/transactions")
def list_transactions():
    with SessionLocal() as db:
        rows = db.scalars(
            select(Transaction).order_by(Transaction.created_at.desc())
        ).all()
        return [
            {
                "id": row.id,
                "kind": row.kind,
                "description": row.description,
                "amount": str(row.amount),
                "date": row.transaction_date.isoformat(),
                "createdAt": row.created_at.isoformat(),
            }
            for row in rows
        ]


@app.post("/api/transactions", status_code=201)
def create_transaction(payload: TransactionCreate):
    with SessionLocal() as db:
        row = Transaction(
            id=str(uuid.uuid4()),
            kind=payload.kind,
            description=payload.description.strip(),
            amount=payload.amount,
            transaction_date=payload.transaction_date,
            created_at=datetime.now(timezone.utc),
        )
        db.add(row)
        db.commit()
        db.refresh(row)
        return {
            "id": row.id,
            "kind": row.kind,
            "description": row.description,
            "amount": str(row.amount),
            "date": row.transaction_date.isoformat(),
            "createdAt": row.created_at.isoformat(),
        }


@app.get("/api/summary")
def summary():
    with SessionLocal() as db:
        rows = db.scalars(select(Transaction)).all()

    earned = sum((r.amount for r in rows if r.kind == "work"), Decimal("0"))
    payments = sum((r.amount for r in rows if r.kind == "payment"), Decimal("0"))
    advances = sum((r.amount for r in rows if r.kind == "advance"), Decimal("0"))
    received = payments + advances
    return {
        "earned": str(earned),
        "payments": str(payments),
        "advances": str(advances),
        "received": str(received),
        "pending": str(earned - received),
        "work_days": len({r.transaction_date for r in rows if r.kind == "work"}),
    }

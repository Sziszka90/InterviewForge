from sqlalchemy import Boolean, Integer, Unicode, UnicodeText, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (UniqueConstraint("technology", "section", "question", name="uq_question"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    technology: Mapped[str] = mapped_column(Unicode(40), index=True)
    # Existing databases require a value in this legacy column.
    phase: Mapped[str] = mapped_column(Unicode(120), default="General")
    section: Mapped[str] = mapped_column(Unicode(120), index=True)
    question: Mapped[str] = mapped_column(Unicode(600))
    answer: Mapped[str] = mapped_column(UnicodeText)
    is_user_created: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)

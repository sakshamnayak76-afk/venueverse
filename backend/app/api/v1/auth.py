"""Sign-in. Development mode only: enter a name and email, get a token. No password,
so it must never be enabled on a public deployment (AUTH_MODE=dev is refused there)."""
import re
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import CurrentUser, create_token
from app.db import get_session
from app.models import User
from app.schemas import Out

router = APIRouter(prefix="/auth", tags=["auth"])
DB = Annotated[AsyncSession, Depends(get_session)]
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class DevLoginIn(Out):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(max_length=254)


class UserOut(Out):
    id: str
    name: str
    email: str
    role: str


class TokenOut(Out):
    token: str
    user: UserOut


@router.post("/dev-login", response_model=TokenOut)
async def dev_login(body: DevLoginIn, db: DB):
    if settings.auth_mode != "dev":
        raise HTTPException(404, "Not available")
    email = body.email.strip().lower()
    if not EMAIL.match(email):
        raise HTTPException(422, "Enter a valid email address")
    user = await db.scalar(select(User).where(User.email == email))
    if user is None:
        role = "admin" if email in settings.admin_emails else "user"
        user = User(email=email, name=body.name.strip(), role=role)
        db.add(user)
        await db.commit()
    return TokenOut(token=create_token(user), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser):
    return UserOut.model_validate(user)

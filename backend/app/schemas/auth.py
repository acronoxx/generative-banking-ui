"""Formats of the login route.

To be decided: the login mode (username and password, or sample profiles).
"""

from pydantic import BaseModel


class LoginIn(BaseModel):
    """Credentials typed by the user on the login page."""

    username: str
    password: str


class LoginOut(BaseModel):
    """Session token returned after a successful login, sent back in the Authorization header."""

    token: str


class DemoProfileOut(BaseModel):
    """Sample customer that can be chosen on the login page (demo mode)."""

    user_id: int
    first_name: str
    last_name: str
    city: str | None


class DemoLoginIn(BaseModel):
    """Sample customer chosen on the login page."""

    user_id: int

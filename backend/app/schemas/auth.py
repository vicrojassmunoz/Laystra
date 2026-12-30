from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

USERNAME_PATTERN = r"^[A-Za-z0-9._-]{3,30}$"
Username = Annotated[
    str,
    StringConstraints(strip_whitespace=True, to_lower=True, pattern=USERNAME_PATTERN),
]


class Credentials(BaseModel):
    username: Username
    password: str = Field(min_length=8, max_length=200)


class Registration(Credentials):
    invite_code: str = Field(min_length=1, max_length=50)


class User(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str


class SignedIn(BaseModel):
    token: str
    user: User

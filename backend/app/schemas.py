import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

PHONE_RE = re.compile(r"^(\+91[\s-]?)?[6-9]\d{9}$")
PIN_RE = re.compile(r"^[1-9]\d{5}$")

PaymentMethod = Literal["upi", "card", "netbanking", "emi", "cod"]


def _clean(v: str) -> str:
    return " ".join(v.split())


class CartLine(BaseModel):
    slug: str = Field(min_length=1, max_length=120)
    qty: int = Field(ge=1, le=20)


class QuoteIn(BaseModel):
    items: list[CartLine] = Field(min_length=1, max_length=40)
    promo_code: str | None = Field(default=None, max_length=40)
    payment_method: PaymentMethod | None = None


class AddressIn(BaseModel):
    label: str = Field(default="Home", max_length=40)
    full_name: str = Field(min_length=2, max_length=100)
    phone: str
    line1: str = Field(min_length=3, max_length=200)
    line2: str | None = Field(default=None, max_length=200)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    pincode: str
    is_default: bool = False

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = _clean(v)
        if not PHONE_RE.match(v):
            raise ValueError("Enter a valid 10-digit Indian mobile number")
        return v

    @field_validator("pincode")
    @classmethod
    def _pin(cls, v: str) -> str:
        if not PIN_RE.match(v.strip()):
            raise ValueError("Enter a valid 6-digit PIN code")
        return v.strip()

    @field_validator("full_name", "line1", "line2", "city", "state", "label")
    @classmethod
    def _trim(cls, v):
        return _clean(v) if isinstance(v, str) else v


class OrderIn(BaseModel):
    items: list[CartLine] = Field(min_length=1, max_length=40)
    email: EmailStr
    phone: str
    address: AddressIn
    payment_method: PaymentMethod
    promo_code: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=500)
    save_address: bool = False

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = _clean(v)
        if not PHONE_RE.match(v):
            raise ValueError("Enter a valid 10-digit Indian mobile number")
        return v


class PaymentVerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class ProfileIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    early_access: bool | None = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        if v in (None, ""):
            return None
        v = _clean(v)
        if not PHONE_RE.match(v):
            raise ValueError("Enter a valid 10-digit Indian mobile number")
        return v


class NewsletterIn(BaseModel):
    email: EmailStr
    source: str | None = Field(default=None, max_length=40)


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=20)
    topic: str | None = Field(default=None, max_length=60)
    message: str = Field(min_length=10, max_length=2000)


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str | None = Field(default=None, max_length=120)
    body: str | None = Field(default=None, max_length=1500)


class BookingIn(BaseModel):
    session_id: str
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str
    seats: int = Field(ge=1, le=6)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = _clean(v)
        if not PHONE_RE.match(v):
            raise ValueError("Enter a valid 10-digit Indian mobile number")
        return v

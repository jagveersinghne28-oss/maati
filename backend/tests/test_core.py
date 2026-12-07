import hashlib
import hmac
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import services  # noqa: E402
from app.schemas import AddressIn, OrderIn  # noqa: E402

ADDR = dict(full_name="Test Buyer", phone="9876543210", line1="42 Golf Links", city="Delhi", state="Delhi", pincode="110003")


def test_signature_roundtrip():
    secret = services.settings.razorpay_key_secret
    sig = hmac.new(secret.encode(), b"order_1|pay_1", hashlib.sha256).hexdigest()
    assert services.verify_signature("order_1", "pay_1", sig)
    assert not services.verify_signature("order_1", "pay_2", sig)


@pytest.mark.parametrize("phone", ["12345", "0987654321", "abcdefghij"])
def test_bad_phone_rejected(phone):
    with pytest.raises(ValidationError):
        AddressIn(**{**ADDR, "phone": phone})


def test_bad_pincode_rejected():
    with pytest.raises(ValidationError):
        AddressIn(**{**ADDR, "pincode": "012345"})


def test_order_requires_items_and_valid_method():
    with pytest.raises(ValidationError):
        OrderIn(items=[], email="a@b.co", phone="9876543210", address=ADDR, payment_method="upi")
    with pytest.raises(ValidationError):
        OrderIn(items=[{"slug": "x", "qty": 1}], email="a@b.co", phone="9876543210", address=ADDR, payment_method="bitcoin")


def test_qty_bounds():
    with pytest.raises(ValidationError):
        OrderIn(items=[{"slug": "x", "qty": 0}], email="a@b.co", phone="9876543210", address=ADDR, payment_method="cod")

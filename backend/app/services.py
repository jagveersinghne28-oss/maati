"""Pricing, promo logic, serialization and Razorpay helpers (all money values are whole INR)."""
import hashlib
import hmac
from datetime import datetime, timezone

import razorpay
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.engine import Connection

from .config import get_settings

settings = get_settings()

PRODUCT_COLS = """
  p.id, p.slug, p.name, p.short_description, p.description, p.spec_line, p.capacity, p.badge, p.batch,
  p.price, p.mrp, p.images, p.highlights, p.stock, p.rating, p.review_count, p.is_featured,
  c.slug as category_slug, c.name as category_name, g.slug as glaze_slug, g.name as glaze_name
"""
PRODUCT_FROM = "from products p left join categories c on c.id=p.category_id left join glazes g on g.id=p.glaze_id"


def product_dict(r, detail: bool = False) -> dict:
    d = {
        "id": str(r["id"]), "slug": r["slug"], "name": r["name"], "short": r["short_description"],
        "spec": r["spec_line"], "capacity": r["capacity"], "badge": r["badge"], "batch": r["batch"],
        "price": r["price"], "mrp": r["mrp"],
        "discount_pct": round((r["mrp"] - r["price"]) * 100 / r["mrp"]) if r["mrp"] > r["price"] else 0,
        "images": list(r["images"]), "stock": r["stock"], "rating": float(r["rating"] or 0),
        "review_count": r["review_count"], "featured": r["is_featured"],
        "category": {"slug": r["category_slug"], "name": r["category_name"]},
        "glaze": {"slug": r["glaze_slug"], "name": r["glaze_name"]},
    }
    if detail:
        d["description"] = r["description"]
        d["highlights"] = list(r["highlights"])
    return d


# --------------------------------------------------------------------- promo + pricing
def _apply_promo(conn: Connection, code: str | None, subtotal: int, *, lock: bool = False) -> tuple[int, str | None, str | None]:
    """returns (discount, normalised_code, message)"""
    if not code or not code.strip():
        return 0, None, None
    code = code.strip().upper()
    sql = "select * from promo_codes where code=:c" + (" for update" if lock else "")
    p = conn.execute(text(sql), {"c": code}).mappings().first()
    now = datetime.now(timezone.utc)
    if not p or not p["is_active"]:
        raise HTTPException(400, "That code isn't valid")
    if p["expires_at"] and p["expires_at"] < now:
        raise HTTPException(400, "That code has expired")
    if p["usage_limit"] is not None and p["used_count"] >= p["usage_limit"]:
        raise HTTPException(400, "That code has been fully redeemed")
    if subtotal < (p["min_subtotal"] or 0):
        raise HTTPException(400, f"Add ₹{p['min_subtotal'] - subtotal:,} more to use {code}")
    if p["kind"] == "percent":
        disc = subtotal * p["value"] // 100
        if p["max_discount"]:
            disc = min(disc, p["max_discount"])
    else:
        disc = min(p["value"], subtotal)
    return disc, code, p["description"]


def price_cart(conn: Connection, items, promo_code: str | None = None, payment_method: str | None = None,
               *, lock: bool = False) -> dict:
    """Authoritative server-side pricing. Never trusts client prices."""
    merged: dict[str, int] = {}
    for it in items:
        merged[it.slug] = min(merged.get(it.slug, 0) + it.qty, 20)
    sql = f"select {PRODUCT_COLS} {PRODUCT_FROM} where p.slug = any(:slugs) and p.is_active order by p.slug"
    if lock:
        sql += " for update of p"
    rows = {r["slug"]: r for r in conn.execute(text(sql), {"slugs": list(merged)}).mappings()}
    lines, subtotal = [], 0
    for slug, qty in merged.items():
        r = rows.get(slug)
        if not r:
            raise HTTPException(400, "One of the items in your bag is no longer available")
        if r["stock"] < qty:
            msg = f"Only {r['stock']} left of {r['name']}" if r["stock"] else f"{r['name']} is out of stock"
            raise HTTPException(409, msg)
        line_total = r["price"] * qty
        subtotal += line_total
        lines.append({**product_dict(r), "qty": qty, "line_total": line_total})
    discount, code, promo_msg = _apply_promo(conn, promo_code, subtotal, lock=lock)
    after = subtotal - discount
    shipping = 0 if after >= settings.free_shipping_threshold else settings.flat_shipping_fee
    total = after + shipping
    if payment_method == "cod" and total > settings.cod_max_order_value:
        raise HTTPException(400, f"Cash on delivery is available up to ₹{settings.cod_max_order_value:,}. Please pay online.")
    return {
        "lines": lines, "subtotal": subtotal, "discount": discount, "promo_code": code, "promo_message": promo_msg,
        "shipping": shipping, "total": total,
        "free_shipping_threshold": settings.free_shipping_threshold,
        "amount_to_free_shipping": max(0, settings.free_shipping_threshold - after),
    }


# --------------------------------------------------------------------- razorpay
def razorpay_client() -> razorpay.Client:
    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        raise HTTPException(503, "Online payments are not configured")
    return razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))


def create_razorpay_order(amount_inr: int, receipt: str, notes: dict | None = None) -> dict:
    try:
        return razorpay_client().order.create({
            "amount": amount_inr * 100, "currency": "INR", "receipt": receipt, "notes": notes or {},
        })
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(502, "Could not reach the payment gateway. Please try again.") from exc


def verify_signature(order_id: str, payment_id: str, signature: str) -> bool:
    expected = hmac.new(settings.razorpay_key_secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def checkout_payload(rzp_order: dict) -> dict:
    return {"key": settings.razorpay_key_id, "order_id": rzp_order["id"], "amount": rzp_order["amount"], "currency": "INR"}

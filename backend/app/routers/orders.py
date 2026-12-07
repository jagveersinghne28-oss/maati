import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import EmailStr
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..auth import OptionalUser
from ..config import get_settings
from ..db import get_conn
from ..limiter import limiter
from ..schemas import OrderIn, PaymentVerifyIn
from ..services import checkout_payload, create_razorpay_order, price_cart, verify_signature

router = APIRouter(prefix="/api", tags=["orders"])
Conn = Annotated[Connection, Depends(get_conn)]
settings = get_settings()

TIMELINE = [
    ("confirmed", "Order Confirmed", "Your order has been received by our Khurja studio artisans."),
    ("packed", "Hand-Inspected & Packed in Khurja", "Each vessel is inspected for glaze integrity and cushioned in eco-honeycomb wrap."),
    ("shipped", "Insured Shatter-Proof Transit", "Dispatched via dedicated fragile-art courier with live tracking."),
    ("delivered", "Delivered", "Arriving at your doorstep."),
]


def _release_stock(conn: Connection, order_id) -> None:
    conn.execute(text("""update products p set stock = p.stock + oi.qty from order_items oi
                         where oi.order_id=:o and oi.product_id=p.id"""), {"o": order_id})


def _expire_stale(conn: Connection) -> None:
    """Unpaid online orders hold stock for 30 minutes, then are cancelled and the stock is released."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=30)
    rows = conn.execute(text("""update orders set status='cancelled', payment_status='failed'
        where status='pending' and payment_method<>'cod' and created_at < :c returning id"""), {"c": cutoff}).all()
    for (oid,) in rows:
        _release_stock(conn, oid)
        conn.execute(text("insert into order_events(order_id,status,note) values (:o,'cancelled','Payment not completed in time')"), {"o": oid})


def _mark_paid(conn: Connection, order_id, payment_id: str | None) -> None:
    updated = conn.execute(text("""update orders set payment_status='paid', status='confirmed', paid_at=now(),
        razorpay_payment_id=coalesce(:p, razorpay_payment_id) where id=:o and payment_status<>'paid' returning id"""),
        {"o": order_id, "p": payment_id}).first()
    if updated:
        conn.execute(text("insert into order_events(order_id,status,note) values (:o,'confirmed','Payment received')"), {"o": order_id})
        conn.execute(text("""update promo_codes set used_count=used_count+1
            where code=(select promo_code from orders where id=:o)"""), {"o": order_id})


def _order_view(conn: Connection, o) -> dict:
    items = conn.execute(text("select name, slug, image, variant, unit_price, qty from order_items where order_id=:o"), {"o": o["id"]}).mappings().all()
    events = conn.execute(text("select status, note, created_at from order_events where order_id=:o order by created_at"), {"o": o["id"]}).mappings().all()
    reached = {e["status"] for e in events}
    cancelled = o["status"] == "cancelled"
    steps, done_until = [], -1
    for i, (key, title, desc) in enumerate(TIMELINE):
        if key in reached or (key == "confirmed" and o["status"] != "pending" and not cancelled):
            done_until = i
    for i, (key, title, desc) in enumerate(TIMELINE):
        steps.append({"key": key, "title": title, "description": desc, "done": i <= done_until, "current": i == done_until + 1})
    return {
        "order_number": o["order_number"], "status": o["status"], "payment_status": o["payment_status"],
        "payment_method": o["payment_method"], "email": o["email"], "phone": o["phone"],
        "subtotal": o["subtotal"], "discount": o["discount"], "shipping": o["shipping"], "total": o["total"],
        "promo_code": o["promo_code"], "address": o["shipping_address"], "created_at": o["created_at"],
        "items": [dict(i) for i in items], "timeline": steps, "events": [dict(e) for e in events],
    }


def _find_order(conn: Connection, number: str, user, email: str | None):
    o = conn.execute(text("select * from orders where order_number=:n"), {"n": number.upper()}).mappings().first()
    if not o:
        raise HTTPException(404, "We couldn't find that order")
    owner = user is not None and o["user_id"] is not None and str(o["user_id"]) == user.id
    by_email = email is not None and email.strip().lower() == o["email"].lower()
    if not (owner or by_email):
        raise HTTPException(404, "We couldn't find that order")  # don't reveal existence
    return o


@router.post("/orders", status_code=201)
@limiter.limit("20/minute")
def create_order(request: Request, body: OrderIn, user: OptionalUser, conn: Conn):
    _expire_stale(conn)
    priced = price_cart(conn, body.items, body.promo_code, body.payment_method, lock=True)
    seq = conn.execute(text("select nextval('order_number_seq')")).scalar_one()
    number = f"MT-{seq}"
    cod = body.payment_method == "cod"
    addr = body.address.model_dump()
    order_id = conn.execute(text("""
        insert into orders(order_number,user_id,email,phone,status,payment_method,payment_status,subtotal,discount,shipping,total,
                           promo_code,shipping_address,notes)
        values (:n,:u,:e,:ph,:st,:pm,:ps,:sub,:disc,:ship,:tot,:promo,cast(:addr as jsonb),:notes) returning id"""),
        {"n": number, "u": user.id if user else None, "e": str(body.email).lower(), "ph": body.phone,
         "st": "confirmed" if cod else "pending", "pm": body.payment_method, "ps": "cod_pending" if cod else "unpaid",
         "sub": priced["subtotal"], "disc": priced["discount"], "ship": priced["shipping"], "tot": priced["total"],
         "promo": priced["promo_code"], "addr": json.dumps(addr), "notes": body.notes}).scalar_one()
    for ln in priced["lines"]:
        conn.execute(text("""insert into order_items(order_id,product_id,name,slug,image,variant,unit_price,qty)
            values (:o,:p,:n,:s,:i,:v,:pr,:q)"""),
            {"o": order_id, "p": ln["id"], "n": ln["name"], "s": ln["slug"], "i": ln["images"][0] if ln["images"] else None,
             "v": ln["spec"], "pr": ln["price"], "q": ln["qty"]})
        conn.execute(text("update products set stock = stock - :q where id=:p"), {"q": ln["qty"], "p": ln["id"]})
    conn.execute(text("insert into order_events(order_id,status,note) values (:o,:s,:n)"),
                 {"o": order_id, "s": "confirmed" if cod else "pending",
                  "n": "Order placed - pay on delivery" if cod else "Awaiting payment"})
    if cod and priced["promo_code"]:
        conn.execute(text("update promo_codes set used_count=used_count+1 where code=:c"), {"c": priced["promo_code"]})
    if user and body.save_address:
        exists = conn.execute(text("select 1 from addresses where user_id=:u and line1=:l and pincode=:p"),
                              {"u": user.id, "l": addr["line1"], "p": addr["pincode"]}).first()
        if not exists:
            first = not conn.execute(text("select 1 from addresses where user_id=:u"), {"u": user.id}).first()
            conn.execute(text("""insert into addresses(user_id,label,full_name,phone,line1,line2,city,state,pincode,is_default)
                values (:u,:label,:full_name,:phone,:line1,:line2,:city,:state,:pincode,:d)"""),
                {**addr, "u": user.id, "d": first or addr["is_default"]})
    result = {"order_number": number, "total": priced["total"], "payment_method": body.payment_method, "cod": cod, "razorpay": None}
    if not cod:
        rz = create_razorpay_order(priced["total"], number, {"order_number": number})
        conn.execute(text("update orders set razorpay_order_id=:r where id=:o"), {"r": rz["id"], "o": order_id})
        result["razorpay"] = checkout_payload(rz)
    return result


@router.post("/orders/{number}/pay")
@limiter.limit("20/minute")
def retry_payment(request: Request, number: str, user: OptionalUser, conn: Conn, email: EmailStr | None = None):
    o = _find_order(conn, number, user, str(email) if email else None)
    if o["payment_status"] == "paid" or o["payment_method"] == "cod":
        raise HTTPException(400, "This order doesn't need a payment")
    if o["status"] == "cancelled":
        raise HTTPException(410, "This order expired. Please place it again.")
    rz = create_razorpay_order(o["total"], o["order_number"], {"order_number": o["order_number"]}) if not o["razorpay_order_id"] else \
        {"id": o["razorpay_order_id"], "amount": o["total"] * 100}
    return {"order_number": o["order_number"], "razorpay": checkout_payload(rz)}


@router.post("/payments/verify")
@limiter.limit("30/minute")
def verify_payment(request: Request, body: PaymentVerifyIn, conn: Conn):
    if not verify_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        raise HTTPException(400, "Payment signature could not be verified")
    o = conn.execute(text("select id, order_number, email from orders where razorpay_order_id=:r for update"), {"r": body.razorpay_order_id}).mappings().first()
    if not o:
        b = conn.execute(text("select id, booking_number from workshop_bookings where razorpay_order_id=:r for update"), {"r": body.razorpay_order_id}).mappings().first()
        if not b:
            raise HTTPException(404, "Order not found")
        from .studio import confirm_booking
        confirm_booking(conn, b["id"], body.razorpay_payment_id)
        return {"kind": "booking", "number": b["booking_number"]}
    _mark_paid(conn, o["id"], body.razorpay_payment_id)
    return {"kind": "order", "number": o["order_number"], "email": o["email"]}


@router.post("/payments/webhook", include_in_schema=False)
async def webhook(request: Request, conn: Conn):
    """Server-to-server confirmation so orders complete even if the shopper closes the tab."""
    secret = settings.razorpay_webhook_secret
    if not secret:
        raise HTTPException(404)
    raw = await request.body()
    sig = request.headers.get("x-razorpay-signature", "")
    if not hmac.compare_digest(hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest(), sig):
        raise HTTPException(400, "bad signature")
    evt = json.loads(raw)
    if evt.get("event") in ("payment.captured", "order.paid"):
        pay = evt["payload"].get("payment", {}).get("entity", {})
        rz_order = pay.get("order_id")
        o = conn.execute(text("select id from orders where razorpay_order_id=:r for update"), {"r": rz_order}).first()
        if o:
            _mark_paid(conn, o[0], pay.get("id"))
        else:
            b = conn.execute(text("select id from workshop_bookings where razorpay_order_id=:r for update"), {"r": rz_order}).first()
            if b:
                from .studio import confirm_booking
                confirm_booking(conn, b[0], pay.get("id"))
    return {"ok": True}


@router.get("/orders/{number}")
def get_order(number: str, user: OptionalUser, conn: Conn, email: EmailStr | None = None):
    return _order_view(conn, _find_order(conn, number, user, str(email) if email else None))

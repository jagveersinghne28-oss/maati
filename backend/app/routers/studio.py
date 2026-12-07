import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..auth import OptionalUser
from ..db import get_conn
from ..limiter import limiter
from ..schemas import BookingIn
from ..services import checkout_payload, create_razorpay_order

router = APIRouter(prefix="/api/studio", tags=["studio"])
Conn = Annotated[Connection, Depends(get_conn)]


@router.get("/workshops")
def workshops(conn: Conn):
    ws = conn.execute(text("select * from workshops where is_active order by price")).mappings().all()
    out = []
    for w in ws:
        sessions = conn.execute(text("""select id, starts_at, seats_left from workshop_sessions
            where workshop_id=:w and starts_at > now() order by starts_at limit 8"""), {"w": w["id"]}).mappings().all()
        out.append({**{k: w[k] for k in ("slug", "title", "summary", "description", "duration_minutes", "price", "max_seats", "image", "level")},
                    "sessions": [{"id": str(s["id"]), "starts_at": s["starts_at"], "seats_left": s["seats_left"]} for s in sessions]})
    return out


def confirm_booking(conn: Connection, booking_id, payment_id: str | None) -> None:
    r = conn.execute(text("""update workshop_bookings set status='confirmed', razorpay_payment_id=:p
        where id=:i and status<>'confirmed' returning id"""), {"i": booking_id, "p": payment_id}).first()
    return r


@router.post("/bookings", status_code=201)
@limiter.limit("10/minute")
def create_booking(request: Request, body: BookingIn, user: OptionalUser, conn: Conn):
    s = conn.execute(text("""select s.id, s.seats_left, s.starts_at, w.price, w.title from workshop_sessions s
        join workshops w on w.id=s.workshop_id where s.id=:i and s.starts_at > now() for update of s"""), {"i": body.session_id}).mappings().first()
    if not s:
        raise HTTPException(404, "That session is no longer available")
    if s["seats_left"] < body.seats:
        raise HTTPException(409, f"Only {s['seats_left']} seat(s) left in this session")
    total = s["price"] * body.seats
    number = "WS-" + secrets.token_hex(3).upper()
    conn.execute(text("update workshop_sessions set seats_left = seats_left - :n where id=:i"), {"n": body.seats, "i": s["id"]})
    bid = conn.execute(text("""insert into workshop_bookings(booking_number,session_id,user_id,name,email,phone,seats,total)
        values (:n,:s,:u,:name,:e,:p,:seats,:t) returning id"""),
        {"n": number, "s": s["id"], "u": user.id if user else None, "name": body.name, "e": str(body.email).lower(),
         "p": body.phone, "seats": body.seats, "t": total}).scalar_one()
    rz = create_razorpay_order(total, number, {"booking": number})
    conn.execute(text("update workshop_bookings set razorpay_order_id=:r where id=:i"), {"r": rz["id"], "i": bid})
    return {"booking_number": number, "total": total, "title": s["title"], "razorpay": checkout_payload(rz)}


@router.get("/bookings/{number}")
def get_booking(number: str, email: str, conn: Conn):
    b = conn.execute(text("""select b.booking_number, b.status, b.seats, b.total, b.name, s.starts_at, w.title
        from workshop_bookings b join workshop_sessions s on s.id=b.session_id join workshops w on w.id=s.workshop_id
        where b.booking_number=:n and lower(b.email)=lower(:e)"""), {"n": number.upper(), "e": email}).mappings().first()
    if not b:
        raise HTTPException(404, "Booking not found")
    return dict(b)

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..auth import CurrentUser
from ..db import get_conn
from ..schemas import AddressIn, ProfileIn
from ..services import PRODUCT_COLS, PRODUCT_FROM, product_dict

router = APIRouter(prefix="/api", tags=["account"])
Conn = Annotated[Connection, Depends(get_conn)]


def _ensure_profile(conn: Connection, user) -> dict:
    conn.execute(text("insert into profiles(id, full_name) values (:i,:n) on conflict (id) do nothing"), {"i": user.id, "n": user.name})
    return dict(conn.execute(text("select * from profiles where id=:i"), {"i": user.id}).mappings().one())


@router.get("/me")
def me(user: CurrentUser, conn: Conn):
    p = _ensure_profile(conn, user)
    stats = conn.execute(text("""select (select count(*) from orders where user_id=:u) as orders,
        (select count(*) from wishlist_items where user_id=:u) as wishlist,
        (select count(*) from addresses where user_id=:u) as addresses"""), {"u": user.id}).mappings().one()
    return {"id": user.id, "email": user.email, "full_name": p["full_name"] or user.name, "phone": p["phone"],
            "early_access": p["early_access"], "member_since": p["created_at"], **dict(stats)}


@router.put("/me")
def update_me(body: ProfileIn, user: CurrentUser, conn: Conn):
    _ensure_profile(conn, user)
    data = body.model_dump(exclude_unset=True)
    if data:
        sets = ", ".join(f"{k}=:{k}" for k in data)
        conn.execute(text(f"update profiles set {sets} where id=:id"), {**data, "id": user.id})
    return me(user, conn)


# -------- addresses
@router.get("/me/addresses")
def list_addresses(user: CurrentUser, conn: Conn):
    rows = conn.execute(text("select * from addresses where user_id=:u order by is_default desc, created_at"), {"u": user.id}).mappings().all()
    return [{**dict(r), "id": str(r["id"]), "user_id": None} for r in rows]


@router.post("/me/addresses", status_code=201)
def add_address(body: AddressIn, user: CurrentUser, conn: Conn):
    first = not conn.execute(text("select 1 from addresses where user_id=:u"), {"u": user.id}).first()
    d = body.model_dump()
    d["is_default"] = d["is_default"] or first
    if d["is_default"]:
        conn.execute(text("update addresses set is_default=false where user_id=:u"), {"u": user.id})
    conn.execute(text("""insert into addresses(user_id,label,full_name,phone,line1,line2,city,state,pincode,is_default)
        values (:u,:label,:full_name,:phone,:line1,:line2,:city,:state,:pincode,:is_default)"""), {**d, "u": user.id})
    return list_addresses(user, conn)


@router.put("/me/addresses/{aid}")
def edit_address(aid: UUID, body: AddressIn, user: CurrentUser, conn: Conn):
    d = body.model_dump()
    if d["is_default"]:
        conn.execute(text("update addresses set is_default=false where user_id=:u"), {"u": user.id})
    r = conn.execute(text("""update addresses set label=:label, full_name=:full_name, phone=:phone, line1=:line1, line2=:line2,
        city=:city, state=:state, pincode=:pincode, is_default=:is_default where id=:id and user_id=:u"""), {**d, "id": aid, "u": user.id})
    if not r.rowcount:
        raise HTTPException(404, "Address not found")
    return list_addresses(user, conn)


@router.post("/me/addresses/{aid}/default")
def default_address(aid: UUID, user: CurrentUser, conn: Conn):
    conn.execute(text("update addresses set is_default=(id=:id) where user_id=:u"), {"id": aid, "u": user.id})
    return list_addresses(user, conn)


@router.delete("/me/addresses/{aid}")
def delete_address(aid: UUID, user: CurrentUser, conn: Conn):
    conn.execute(text("delete from addresses where id=:id and user_id=:u"), {"id": aid, "u": user.id})
    left = conn.execute(text("select id from addresses where user_id=:u order by created_at limit 1"), {"u": user.id}).first()
    if left and not conn.execute(text("select 1 from addresses where user_id=:u and is_default"), {"u": user.id}).first():
        conn.execute(text("update addresses set is_default=true where id=:i"), {"i": left[0]})
    return list_addresses(user, conn)


# -------- orders
@router.get("/me/orders")
def my_orders(user: CurrentUser, conn: Conn):
    rows = conn.execute(text("""select o.order_number, o.status, o.payment_status, o.payment_method, o.total, o.created_at,
        (select coalesce(sum(qty),0) from order_items where order_id=o.id) as item_count,
        (select jsonb_agg(image order by name) from (select image, name from order_items where order_id=o.id limit 3) x) as images
        from orders o where o.user_id=:u order by o.created_at desc limit 50"""), {"u": user.id}).mappings().all()
    return [dict(r) for r in rows]


@router.post("/me/claim-orders")
def claim_orders(user: CurrentUser, conn: Conn):
    """Attach earlier guest orders placed with the same (verified) email to this account."""
    if not user.email:
        return {"claimed": 0}
    r = conn.execute(text("update orders set user_id=:u where user_id is null and lower(email)=lower(:e)"), {"u": user.id, "e": user.email})
    return {"claimed": r.rowcount}


# -------- wishlist
@router.get("/me/wishlist")
def get_wishlist(user: CurrentUser, conn: Conn):
    rows = conn.execute(text(f"""select {PRODUCT_COLS} {PRODUCT_FROM}
        join wishlist_items w on w.product_id=p.id where w.user_id=:u and p.is_active order by w.created_at desc"""), {"u": user.id}).mappings().all()
    return [product_dict(r) for r in rows]


@router.put("/me/wishlist/{slug}")
def add_wish(slug: str, user: CurrentUser, conn: Conn):
    pid = conn.execute(text("select id from products where slug=:s and is_active"), {"s": slug}).scalar()
    if not pid:
        raise HTTPException(404, "Product not found")
    conn.execute(text("insert into wishlist_items(user_id,product_id) values (:u,:p) on conflict do nothing"), {"u": user.id, "p": pid})
    return {"ok": True}


@router.delete("/me/wishlist/{slug}")
def remove_wish(slug: str, user: CurrentUser, conn: Conn):
    conn.execute(text("""delete from wishlist_items where user_id=:u and product_id=(select id from products where slug=:s)"""), {"u": user.id, "s": slug})
    return {"ok": True}

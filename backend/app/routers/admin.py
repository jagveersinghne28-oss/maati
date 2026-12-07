"""Admin console API. Every route requires a Supabase JWT whose app_metadata.role == 'admin'."""
import io
import re
import uuid
from typing import Annotated, Any, Literal

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from PIL import Image, ImageOps
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..auth import AdminUser, admin_user
from ..config import get_settings
from ..db import get_conn

settings = get_settings()
router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(admin_user)])
Conn = Annotated[Connection, Depends(get_conn)]


def _rows(res):
    return [{k: (str(v) if k == "id" and not isinstance(v, int) else v) for k, v in r.items()} for r in res.mappings().all()]


def _slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower().replace("&", "and")).strip("-")[:100] or "item"


# ------------------------------------------------------------------ dashboard
@router.get("/stats")
def stats(conn: Conn):
    one = lambda q: conn.execute(text(q)).scalar() or 0  # noqa: E731
    recent = conn.execute(text("""select order_number, email, total, status, payment_status, payment_method, created_at
        from orders order by created_at desc limit 8""")).mappings().all()
    low = conn.execute(text("select slug, name, stock from products where is_active and stock <= 3 order by stock, name limit 10")).mappings().all()
    return {
        "orders_total": one("select count(*) from orders"),
        "orders_to_ship": one("select count(*) from orders where status in ('confirmed','packed')"),
        "orders_pending_payment": one("select count(*) from orders where status='pending'"),
        "revenue_collected": one("select coalesce(sum(total),0) from orders where payment_status='paid' or (payment_method='cod' and status='delivered')"),
        "revenue_booked": one("select coalesce(sum(total),0) from orders where status<>'cancelled'"),
        "revenue_7d": one("select coalesce(sum(total),0) from orders where status<>'cancelled' and created_at > now() - interval '7 days'"),
        "products": one("select count(*) from products where is_active"),
        "customers": one("select count(distinct lower(email)) from orders"),
        "bookings": one("select count(*) from workshop_bookings where status='confirmed'"),
        "subscribers": one("select count(*) from newsletter_subscribers"),
        "messages": one("select count(*) from contact_messages"),
        "recent_orders": [dict(r) for r in recent],
        "low_stock": [dict(r) for r in low],
    }


# ------------------------------------------------------------------ image upload
@router.post("/upload")
async def upload_image(file: Annotated[UploadFile, File()]):
    if not settings.supabase_service_role_key:
        raise HTTPException(503, "Image storage is not configured")
    raw = await file.read(8 * 1024 * 1024 + 1)
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(413, "Image is larger than 8 MB")
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(400, "That file isn't a valid image (use JPG, PNG or WebP)") from exc
    uid = uuid.uuid4().hex
    async with httpx.AsyncClient(timeout=30) as client:
        for name, w, q in (("w480", 480, 76), ("w1100", 1100, 82)):
            r = im.copy()
            r.thumbnail((w, w * 2), Image.LANCZOS)
            buf = io.BytesIO()
            r.save(buf, "WEBP", quality=q, method=6)
            resp = await client.post(
                f"{settings.supabase_url}/storage/v1/object/product-images/{uid}-{name}.webp", content=buf.getvalue(),
                headers={"apikey": settings.supabase_service_role_key, "Authorization": f"Bearer {settings.supabase_service_role_key}",
                         "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000"})
            if resp.status_code >= 300:
                raise HTTPException(502, "Could not store the image. Please try again.")
    return {"id": f"u:{uid}"}


# ------------------------------------------------------------------ products
class ProductIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    slug: str | None = Field(default=None, max_length=120)
    category_id: int | None = None
    glaze_id: int | None = None
    short_description: str | None = Field(default=None, max_length=300)
    description: str | None = Field(default=None, max_length=5000)
    spec_line: str | None = Field(default=None, max_length=160)
    capacity: str | None = Field(default=None, max_length=60)
    badge: str | None = Field(default=None, max_length=60)
    batch: str | None = Field(default=None, max_length=40)
    price: int = Field(gt=0, le=1_000_000)
    mrp: int = Field(gt=0, le=1_000_000)
    stock: int = Field(ge=0, le=100_000)
    images: list[str] = Field(default_factory=list, max_length=12)
    highlights: list[str] = Field(default_factory=list, max_length=12)
    is_featured: bool = False
    is_active: bool = True

    @field_validator("images")
    @classmethod
    def _imgs(cls, v):
        for i in v:
            if not re.fullmatch(r"(\d{4}|f\d{1,3}|u:[0-9a-f]{32})", i):
                raise ValueError("Invalid image reference")
        return v


PCOLS = """p.id, p.slug, p.name, p.category_id, p.glaze_id, p.short_description, p.description, p.spec_line, p.capacity, p.badge,
  p.batch, p.price, p.mrp, p.images, p.highlights, p.stock, p.is_featured, p.is_active, p.review_count, p.rating,
  c.name as category_name"""


@router.get("/products")
def list_products(conn: Conn, q: str | None = None, include_inactive: bool = True):
    where, params = ["true"], {}
    if q:
        where.append("(p.name ilike :q or p.slug ilike :q)"); params["q"] = f"%{q}%"
    if not include_inactive:
        where.append("p.is_active")
    rows = conn.execute(text(f"select {PCOLS} from products p left join categories c on c.id=p.category_id where {' and '.join(where)} order by p.is_active desc, p.sort, p.name"), params)
    return _rows(rows)


def _product_params(b: ProductIn) -> dict:
    if b.mrp < b.price:
        raise HTTPException(400, "MRP can't be lower than the selling price")
    d = b.model_dump()
    d["slug"] = _slug(b.slug or b.name)
    return d


@router.post("/products", status_code=201)
def create_product(b: ProductIn, conn: Conn):
    d = _product_params(b)
    if conn.execute(text("select 1 from products where slug=:slug"), d).first():
        raise HTTPException(409, "A product with this URL slug already exists")
    pid = conn.execute(text("""insert into products(slug,name,category_id,glaze_id,short_description,description,spec_line,capacity,badge,batch,
        price,mrp,images,highlights,stock,is_featured,is_active,rating,review_count,sort)
        values (:slug,:name,:category_id,:glaze_id,:short_description,:description,:spec_line,:capacity,:badge,:batch,:price,:mrp,:images,:highlights,
        :stock,:is_featured,:is_active,0,0,-1) returning id"""), d).scalar_one()
    return {"id": str(pid), "slug": d["slug"]}


@router.put("/products/{pid}")
def update_product(pid: uuid.UUID, b: ProductIn, conn: Conn):
    d = {**_product_params(b), "id": pid}
    if conn.execute(text("select 1 from products where slug=:slug and id<>:id"), d).first():
        raise HTTPException(409, "A product with this URL slug already exists")
    r = conn.execute(text("""update products set slug=:slug,name=:name,category_id=:category_id,glaze_id=:glaze_id,short_description=:short_description,
        description=:description,spec_line=:spec_line,capacity=:capacity,badge=:badge,batch=:batch,price=:price,mrp=:mrp,images=:images,
        highlights=:highlights,stock=:stock,is_featured=:is_featured,is_active=:is_active where id=:id"""), d)
    if not r.rowcount:
        raise HTTPException(404, "Product not found")
    return {"ok": True, "slug": d["slug"]}


@router.delete("/products/{pid}")
def delete_product(pid: uuid.UUID, conn: Conn):
    used = conn.execute(text("select 1 from order_items where product_id=:i limit 1"), {"i": pid}).first()
    if used:  # keep order history intact: hide it from the store instead
        conn.execute(text("update products set is_active=false, is_featured=false where id=:i"), {"i": pid})
        return {"archived": True}
    conn.execute(text("delete from products where id=:i"), {"i": pid})
    return {"deleted": True}


# ------------------------------------------------------------------ simple tables (categories, glazes, team, promos)
def _simple(path: str, table: str, pk: str, fields: list[str], order: str, *, pk_type=int, in_use: str | None = None):
    def pick(body: dict[str, Any]) -> dict:
        return {f: (body.get(f) if body.get(f) != "" else None) for f in fields if f in body}

    @router.get(f"/{path}", name=f"list_{path}")
    def lst(conn: Conn):
        return _rows(conn.execute(text(f"select * from {table} order by {order}")))

    @router.post(f"/{path}", status_code=201, name=f"create_{path}")
    def create(body: dict[str, Any], conn: Conn):
        d = pick(body)
        if path in ("categories", "glazes") and not d.get("slug"):
            d["slug"] = _slug(d.get("name", ""))
        if not d.get("name") and path != "promo-codes":
            raise HTTPException(400, "Name is required")
        cols = ", ".join(d)
        vals = ", ".join(f":{k}" for k in d)
        try:
            row = conn.execute(text(f"insert into {table}({cols}) values ({vals}) returning {pk}"), d).scalar_one()
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(409, "Could not save - is the name/code already in use?") from exc
        return {pk: str(row)}

    @router.put(f"/{path}/{{key}}", name=f"update_{path}")
    def update(key: str, body: dict[str, Any], conn: Conn):
        d = pick(body)
        d.pop(pk, None)
        if not d:
            raise HTTPException(400, "Nothing to update")
        sets = ", ".join(f"{k}=:{k}" for k in d)
        try:
            r = conn.execute(text(f"update {table} set {sets} where {pk}=:__k"), {**d, "__k": pk_type(key)})
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(409, "Could not save - is the name/code already in use?") from exc
        if not r.rowcount:
            raise HTTPException(404, "Not found")
        return {"ok": True}

    @router.delete(f"/{path}/{{key}}", name=f"delete_{path}")
    def delete(key: str, conn: Conn):
        if in_use and conn.execute(text(in_use), {"k": pk_type(key)}).first():
            raise HTTPException(409, "This is still used by products - move or archive them first")
        conn.execute(text(f"delete from {table} where {pk}=:k"), {"k": pk_type(key)})
        return {"deleted": True}


_simple("categories", "categories", "id", ["slug", "name", "italic", "tagline", "description", "price_note", "cover_image", "cover_image_2", "sort"],
        "sort, id", in_use="select 1 from products where category_id=:k limit 1")
_simple("glazes", "glazes", "id", ["slug", "name", "swatch", "description", "sort"], "sort, id",
        in_use="select 1 from products where glaze_id=:k limit 1")
_simple("team", "team_members", "id", ["name", "role", "bio", "photo", "sort"], "sort, id")
_simple("promo-codes", "promo_codes", "code", ["code", "description", "kind", "value", "min_subtotal", "max_discount", "expires_at", "usage_limit", "is_active"],
        "code", pk_type=lambda s: s.upper())


# ------------------------------------------------------------------ orders
ORDER_FLOW = ["confirmed", "packed", "shipped", "delivered"]
STATUS_NOTES = {"confirmed": "Order confirmed", "packed": "Hand-inspected & packed in Khurja", "shipped": "Handed to the fragile-art courier",
                "delivered": "Delivered", "cancelled": "Order cancelled"}


@router.get("/orders")
def list_orders(conn: Conn, status: str | None = None, q: str | None = None, limit: int = Query(default=100, le=300)):
    where, params = ["true"], {"limit": limit}
    if status:
        where.append("o.status=:s"); params["s"] = status
    if q:
        where.append("(o.order_number ilike :q or o.email ilike :q or o.phone ilike :q or o.shipping_address->>'full_name' ilike :q)"); params["q"] = f"%{q}%"
    rows = conn.execute(text(f"""select o.order_number, o.email, o.phone, o.status, o.payment_status, o.payment_method, o.total, o.created_at,
        o.shipping_address->>'full_name' as customer, (select coalesce(sum(qty),0) from order_items where order_id=o.id) as items
        from orders o where {' and '.join(where)} order by o.created_at desc limit :limit"""), params)
    return [dict(r) for r in rows.mappings()]


@router.get("/orders/{number}")
def order_detail(number: str, conn: Conn):
    o = conn.execute(text("select * from orders where order_number=:n"), {"n": number}).mappings().first()
    if not o:
        raise HTTPException(404, "Order not found")
    items = conn.execute(text("select name, slug, image, unit_price, qty from order_items where order_id=:o"), {"o": o["id"]}).mappings().all()
    events = conn.execute(text("select status, note, created_at from order_events where order_id=:o order by created_at"), {"o": o["id"]}).mappings().all()
    d = {k: (str(v) if k in ("id", "user_id") and v else v) for k, v in o.items()}
    return {**d, "items": [dict(i) for i in items], "events": [dict(e) for e in events]}


class StatusIn(BaseModel):
    status: Literal["confirmed", "packed", "shipped", "delivered", "cancelled"]
    note: str | None = Field(default=None, max_length=300)


@router.put("/orders/{number}/status")
def set_status(number: str, b: StatusIn, conn: Conn):
    o = conn.execute(text("select id, status, payment_method, payment_status from orders where order_number=:n for update"), {"n": number}).mappings().first()
    if not o:
        raise HTTPException(404, "Order not found")
    if o["status"] == "cancelled":
        raise HTTPException(409, "This order is cancelled")
    if o["status"] == "pending" and b.status != "cancelled":
        raise HTTPException(409, "This order is still waiting for payment")
    if b.status == "cancelled":
        conn.execute(text("""update products p set stock = p.stock + oi.qty from order_items oi where oi.order_id=:o and oi.product_id=p.id"""), {"o": o["id"]})
        pay = "failed" if o["payment_status"] in ("unpaid", "cod_pending") else o["payment_status"]
        conn.execute(text("update orders set status='cancelled', payment_status=:p where id=:o"), {"o": o["id"], "p": pay})
    else:
        pay = "paid" if (b.status == "delivered" and o["payment_method"] == "cod") else o["payment_status"]
        conn.execute(text("update orders set status=:s, payment_status=:p where id=:o"), {"o": o["id"], "s": b.status, "p": pay})
    conn.execute(text("insert into order_events(order_id,status,note) values (:o,:s,:n)"),
                 {"o": o["id"], "s": b.status, "n": b.note or STATUS_NOTES[b.status]})
    return {"ok": True}


# ------------------------------------------------------------------ workshops
class WorkshopIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    slug: str | None = None
    summary: str | None = Field(default=None, max_length=300)
    description: str | None = Field(default=None, max_length=3000)
    duration_minutes: int = Field(gt=0, le=1440)
    price: int = Field(ge=0, le=1_000_000)
    max_seats: int = Field(gt=0, le=100)
    image: str | None = None
    level: str | None = Field(default=None, max_length=60)
    is_active: bool = True


@router.get("/workshops")
def workshops(conn: Conn):
    ws = conn.execute(text("select * from workshops order by id")).mappings().all()
    out = []
    for w in ws:
        sessions = conn.execute(text("""select s.id, s.starts_at, s.seats_left,
            (select coalesce(sum(seats),0) from workshop_bookings b where b.session_id=s.id and b.status='confirmed') as booked
            from workshop_sessions s where workshop_id=:w order by starts_at"""), {"w": w["id"]}).mappings().all()
        out.append({**dict(w), "sessions": [{**dict(s), "id": str(s["id"])} for s in sessions]})
    return out


@router.post("/workshops", status_code=201)
def add_workshop(b: WorkshopIn, conn: Conn):
    d = {**b.model_dump(), "slug": _slug(b.slug or b.title)}
    try:
        wid = conn.execute(text("""insert into workshops(slug,title,summary,description,duration_minutes,price,max_seats,image,level,is_active)
            values (:slug,:title,:summary,:description,:duration_minutes,:price,:max_seats,:image,:level,:is_active) returning id"""), d).scalar_one()
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(409, "A workshop with this title already exists") from exc
    return {"id": wid}


@router.put("/workshops/{wid}")
def edit_workshop(wid: int, b: WorkshopIn, conn: Conn):
    d = {**b.model_dump(), "id": wid, "slug": _slug(b.slug or b.title)}
    r = conn.execute(text("""update workshops set slug=:slug,title=:title,summary=:summary,description=:description,duration_minutes=:duration_minutes,
        price=:price,max_seats=:max_seats,image=:image,level=:level,is_active=:is_active where id=:id"""), d)
    if not r.rowcount:
        raise HTTPException(404, "Workshop not found")
    return {"ok": True}


@router.delete("/workshops/{wid}")
def del_workshop(wid: int, conn: Conn):
    if conn.execute(text("select 1 from workshop_bookings b join workshop_sessions s on s.id=b.session_id where s.workshop_id=:w limit 1"), {"w": wid}).first():
        conn.execute(text("update workshops set is_active=false where id=:w"), {"w": wid})
        return {"archived": True}
    conn.execute(text("delete from workshops where id=:w"), {"w": wid})
    return {"deleted": True}


class SessionIn(BaseModel):
    starts_at: str
    seats: int = Field(gt=0, le=100)


@router.post("/workshops/{wid}/sessions", status_code=201)
def add_session(wid: int, b: SessionIn, conn: Conn):
    try:
        conn.execute(text("insert into workshop_sessions(workshop_id,starts_at,seats_left) values (:w,cast(:s as timestamptz),:n)"), {"w": wid, "s": b.starts_at, "n": b.seats})
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(400, "Invalid date or workshop") from exc
    return {"ok": True}


@router.delete("/sessions/{sid}")
def del_session(sid: uuid.UUID, conn: Conn):
    if conn.execute(text("select 1 from workshop_bookings where session_id=:s and status='confirmed' limit 1"), {"s": sid}).first():
        raise HTTPException(409, "This session has confirmed bookings and can't be deleted")
    conn.execute(text("delete from workshop_bookings where session_id=:s"), {"s": sid})
    conn.execute(text("delete from workshop_sessions where id=:s"), {"s": sid})
    return {"deleted": True}


@router.get("/bookings")
def bookings(conn: Conn):
    rows = conn.execute(text("""select b.booking_number, b.name, b.email, b.phone, b.seats, b.total, b.status, b.created_at, s.starts_at, w.title
        from workshop_bookings b join workshop_sessions s on s.id=b.session_id join workshops w on w.id=s.workshop_id order by b.created_at desc limit 200"""))
    return [dict(r) for r in rows.mappings()]


# ------------------------------------------------------------------ reviews, messages, subscribers
@router.get("/reviews")
def reviews(conn: Conn):
    rows = conn.execute(text("""select r.id, r.rating, r.title, r.body, r.author, r.created_at, p.name as product from reviews r
        join products p on p.id=r.product_id order by r.created_at desc limit 200"""))
    return _rows(rows)


@router.delete("/reviews/{rid}")
def del_review(rid: uuid.UUID, conn: Conn):
    pid = conn.execute(text("delete from reviews where id=:i returning product_id"), {"i": rid}).scalar()
    if pid:
        conn.execute(text("""update products set review_count=greatest(review_count-1,0) where id=:p"""), {"p": pid})
    return {"deleted": True}


@router.get("/messages")
def messages(conn: Conn):
    return _rows(conn.execute(text("select * from contact_messages order by created_at desc limit 200")))


@router.delete("/messages/{mid}")
def del_message(mid: uuid.UUID, conn: Conn):
    conn.execute(text("delete from contact_messages where id=:i"), {"i": mid})
    return {"deleted": True}


@router.get("/subscribers")
def subscribers(conn: Conn):
    return [dict(r) for r in conn.execute(text("select email, source, created_at from newsletter_subscribers order by created_at desc limit 2000")).mappings()]


@router.delete("/subscribers")
def del_subscriber(email: str, conn: Conn):
    conn.execute(text("delete from newsletter_subscribers where email=:e"), {"e": email.lower()})
    return {"deleted": True}

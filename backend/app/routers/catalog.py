from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..auth import CurrentUser
from ..db import get_conn
from ..schemas import QuoteIn, ReviewIn
from ..services import PRODUCT_COLS, PRODUCT_FROM, price_cart, product_dict

router = APIRouter(prefix="/api", tags=["catalog"])
Conn = Annotated[Connection, Depends(get_conn)]

SORTS = {
    "featured": "p.is_featured desc, p.sort, p.created_at desc",
    "price-asc": "p.price asc",
    "price-desc": "p.price desc",
    "newest": "p.created_at desc, p.sort",
    "rating": "p.rating desc, p.review_count desc",
}


@router.get("/categories")
def categories(conn: Conn):
    rows = conn.execute(text("""
      select c.slug, c.name, c.italic, c.tagline, c.description, c.price_note, c.cover_image, c.cover_image_2,
             count(p.id) filter (where p.is_active) as count, min(p.price) as min_price, max(p.price) as max_price
      from categories c left join products p on p.category_id=c.id
      group by c.id order by c.sort""")).mappings().all()
    return [dict(r) for r in rows]


@router.get("/glazes")
def glazes(conn: Conn):
    rows = conn.execute(text("""
      select g.slug, g.name, g.swatch, g.description, count(p.id) filter (where p.is_active) as count
      from glazes g left join products p on p.glaze_id=g.id group by g.id order by g.sort""")).mappings().all()
    return [dict(r) for r in rows]


@router.get("/products")
def products(
    conn: Conn,
    category: str | None = None,
    glaze: str | None = None,
    q: Annotated[str | None, Query(max_length=80)] = None,
    sort: str = "featured",
    ready: bool = False,
    featured: bool = False,
    slugs: Annotated[str | None, Query(max_length=1500)] = None,
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    limit: int = Query(default=60, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    where, params = ["p.is_active"], {"limit": limit, "offset": offset}
    if category:
        where.append("c.slug = :category"); params["category"] = category
    if glaze:
        where.append("g.slug = :glaze"); params["glaze"] = glaze
    if ready:
        where.append("p.stock > 0")
    if featured:
        where.append("p.is_featured")
    if slugs:
        where.append("p.slug = any(:slugs)"); params["slugs"] = [s for s in slugs.split(",") if s][:100]
    if min_price is not None:
        where.append("p.price >= :minp"); params["minp"] = min_price
    if max_price is not None:
        where.append("p.price <= :maxp"); params["maxp"] = max_price
    if q and q.strip():
        where.append("(p.name ilike :q or p.short_description ilike :q or c.name ilike :q or g.name ilike :q)")
        params["q"] = f"%{q.strip()}%"
    order = SORTS.get(sort, SORTS["featured"])
    w = " and ".join(where)
    total = conn.execute(text(f"select count(*) {PRODUCT_FROM} where {w}"), params).scalar_one()
    rows = conn.execute(text(f"select {PRODUCT_COLS} {PRODUCT_FROM} where {w} order by {order} limit :limit offset :offset"), params).mappings().all()
    return {"total": total, "items": [product_dict(r) for r in rows]}


@router.get("/products/{slug}")
def product_detail(slug: str, conn: Conn):
    r = conn.execute(text(f"select {PRODUCT_COLS} {PRODUCT_FROM} where p.slug=:s and p.is_active"), {"s": slug}).mappings().first()
    if not r:
        raise HTTPException(404, "Product not found")
    d = product_dict(r, detail=True)
    related = conn.execute(text(f"""select {PRODUCT_COLS} {PRODUCT_FROM}
        where p.is_active and p.id <> :id order by (c.slug = :cat) desc, p.rating desc, random() limit 8"""),
        {"id": r["id"], "cat": r["category_slug"]}).mappings().all()
    # "frequently bought together": best-rated item from three different categories
    bundle = conn.execute(text(f"""select * from (select distinct on (c.slug) {PRODUCT_COLS} {PRODUCT_FROM}
        where p.is_active and p.stock > 0 and p.id <> :id and c.slug <> :cat
        order by c.slug, p.rating desc, p.review_count desc) t order by rating desc limit 2"""),
        {"id": r["id"], "cat": r["category_slug"]}).mappings().all()
    reviews = conn.execute(text("""select author, rating, title, body, created_at from reviews
        where product_id=:id order by created_at desc limit 20"""), {"id": r["id"]}).mappings().all()
    d["related"] = [product_dict(x) for x in related]
    d["bundle"] = [product_dict(x) for x in bundle]
    d["reviews"] = [dict(x) for x in reviews]
    return d


@router.post("/products/{slug}/reviews", status_code=201)
def add_review(slug: str, body: ReviewIn, user: CurrentUser, conn: Conn):
    pid = conn.execute(text("select id from products where slug=:s"), {"s": slug}).scalar()
    if not pid:
        raise HTTPException(404, "Product not found")
    if conn.execute(text("select 1 from reviews where product_id=:p and user_id=:u"), {"p": pid, "u": user.id}).first():
        raise HTTPException(409, "You've already reviewed this piece")
    author = (user.name or (user.email or "Collector").split("@")[0]).title()
    conn.execute(text("insert into reviews(product_id,user_id,author,rating,title,body) values (:p,:u,:a,:r,:t,:b)"),
                 {"p": pid, "u": user.id, "a": author, "r": body.rating, "t": body.title, "b": body.body})
    conn.execute(text("""update products set rating=round((rating*review_count + :r)::numeric/(review_count+1), 1),
        review_count=review_count+1 where id=:p"""), {"p": pid, "r": body.rating})
    return {"ok": True}


@router.post("/cart/quote")
def quote(body: QuoteIn, conn: Conn):
    return price_cart(conn, body.items, body.promo_code, body.payment_method)


@router.get("/team")
def team(conn: Conn):
    rows = conn.execute(text("select id, name, role, bio, photo from team_members order by sort, id")).mappings().all()
    return [dict(r) for r in rows]

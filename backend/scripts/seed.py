"""Seed catalogue, promo codes, sample reviews and workshops. Idempotent (upserts by slug). Run: python scripts/seed.py"""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sqlalchemy import text  # noqa: E402

from app.db import engine  # noqa: E402
from catalog_data import CATEGORIES, FIGMA_LEAD, GLAZES, PRODUCTS, TEAM  # noqa: E402

REVIEWS = [
    ("Ananya S.", 5, "Holds the heat beautifully", "The glaze is gorgeous in person and the weight is just right. Arrived perfectly cushioned."),
    ("Rohit M.", 5, "Looks like a museum piece", "Every piece has tiny variations - that's what makes it. Gifted a set and they loved it."),
    ("Meera K.", 4, "Lovely, slightly smaller than expected", "Colours are richer than the photos. Check the dimensions before ordering."),
    ("Dev P.", 5, "Daily use, zero chips", "Three months of daily use and dishwashers, still flawless."),
]

WORKSHOPS = [
    dict(slug="wheel-throwing-intro", title="Wheel Throwing: A Morning at the Kick-Wheel", level="Beginner", duration=180, price=2400, seats=6, image="f20",
         summary="Centre, open and pull your first vessel with master potters in the Khurja workshop.",
         description="A relaxed three-hour session on the traditional kick-wheel. You will wedge Yamuna clay, throw two small vessels and take home one glazed, fired piece (shipped to you in two weeks). Tea and a home-cooked lunch included."),
    dict(slug="sgraffito-painting", title="Hand-Etched Sgraffito & Slip Painting", level="All levels", duration=150, price=1800, seats=8, image="f28",
         summary="Paint and carve botanical motifs on a ready-to-glaze plate under the guidance of our decorators.",
         description="Learn the botanical motifs that define Khurja ceramics. You will slip-paint and carve a plate or bowl, then our kiln team will glaze and fire it. Includes all materials and shipping within India."),
    dict(slug="private-studio-session", title="Private Studio Session for Groups", level="Groups of 4-8", duration=240, price=3600, seats=8, image="f7",
         summary="A bespoke afternoon for families, teams and celebrations - clay, chai and conversation.",
         description="Reserve the studio for your group. We tailor the session - throwing, hand-building or painting - and finish with a shared lunch from the guild kitchen."),
]

PROMOS = [
    ("KILN10", "10% off your order (up to ₹500)", "percent", 10, 1000, 500),
    ("WELCOME150", "₹150 off your first order", "flat", 150, 1500, None),
    ("GUILD200", "₹200 off orders above ₹2,000", "flat", 200, 2000, None),
]


def main():
    now = datetime.now(timezone.utc)
    with engine.begin() as c:
        for ct in CATEGORIES:
            c.execute(text("""insert into categories(slug,name,italic,tagline,description,price_note,cover_image,cover_image_2,sort)
                values (:slug,:name,:italic,:tagline,:description,:price_note,:cover,:cover2,:sort)
                on conflict (slug) do update set name=excluded.name, italic=excluded.italic, tagline=excluded.tagline,
                description=excluded.description, price_note=excluded.price_note, cover_image=excluded.cover_image, cover_image_2=excluded.cover_image_2, sort=excluded.sort"""), ct)
        for g in GLAZES:
            c.execute(text("""insert into glazes(slug,name,swatch,description,sort) values (:slug,:name,:swatch,:description,:sort)
                on conflict (slug) do update set name=excluded.name, swatch=excluded.swatch, description=excluded.description, sort=excluded.sort"""), g)
        for i, p in enumerate(PRODUCTS):
            c.execute(text("""insert into products(slug,name,category_id,glaze_id,short_description,description,spec_line,capacity,badge,batch,
                  price,mrp,images,highlights,stock,rating,review_count,is_featured,sort)
                values (:slug,:name,(select id from categories where slug=:category),(select id from glazes where slug=:glaze),:short,:description,
                  :spec,:capacity,:badge,:batch,:price,:mrp,:images,:highlights,:stock,:rating,:reviews,:featured,:sort)
                on conflict (slug) do update set name=excluded.name, category_id=excluded.category_id, glaze_id=excluded.glaze_id,
                  short_description=excluded.short_description, description=excluded.description, spec_line=excluded.spec_line,
                  capacity=excluded.capacity, badge=excluded.badge, batch=excluded.batch, price=excluded.price, mrp=excluded.mrp,
                  images=excluded.images, highlights=excluded.highlights, is_featured=excluded.is_featured, sort=excluded.sort"""),
                {**p, "images": list(dict.fromkeys([*FIGMA_LEAD.get(p["slug"], []), *map(str, p["images"])])), "sort": i})
        # sample reviews for a few products, only if none exist
        for slug in ("morning-ritualist-chai-mug", "indigo-botanical-deep-bowl", "mughal-garden-dinner-plate", "raw-sandstone-cup-saucer"):
            pid = c.execute(text("select id from products where slug=:s"), {"s": slug}).scalar()
            if pid and not c.execute(text("select 1 from reviews where product_id=:p"), {"p": pid}).first():
                for k, (a, r, t, b) in enumerate(REVIEWS):
                    c.execute(text("insert into reviews(product_id,author,rating,title,body,created_at) values (:p,:a,:r,:t,:b,:d)"),
                              {"p": pid, "a": a, "r": r, "t": t, "b": b, "d": now - timedelta(days=9 * (k + 1))})
        for code, desc, kind, val, minsub, maxd in PROMOS:
            c.execute(text("""insert into promo_codes(code,description,kind,value,min_subtotal,max_discount) values (:c,:d,:k,:v,:m,:x)
                on conflict (code) do update set description=excluded.description, kind=excluded.kind, value=excluded.value,
                min_subtotal=excluded.min_subtotal, max_discount=excluded.max_discount"""), dict(c=code, d=desc, k=kind, v=val, m=minsub, x=maxd))
        for w in WORKSHOPS:
            wid = c.execute(text("""insert into workshops(slug,title,summary,description,duration_minutes,price,max_seats,image,level)
                values (:slug,:title,:summary,:description,:duration,:price,:seats,:image,:level)
                on conflict (slug) do update set title=excluded.title, summary=excluded.summary, description=excluded.description,
                duration_minutes=excluded.duration_minutes, price=excluded.price, max_seats=excluded.max_seats, image=excluded.image, level=excluded.level
                returning id"""), w).scalar_one()
            if not c.execute(text("select 1 from workshop_sessions where workshop_id=:w and starts_at > now()"), {"w": wid}).first():
                d = now.replace(hour=5, minute=0, second=0, microsecond=0)  # 10:30 IST
                d += timedelta(days=(5 - d.weekday()) % 7 or 7)
                for k in range(6):
                    c.execute(text("insert into workshop_sessions(workshop_id,starts_at,seats_left) values (:w,:s,:n)"),
                              {"w": wid, "s": d + timedelta(days=7 * k) + timedelta(minutes=30), "n": w["seats"]})
        if not c.execute(text("select 1 from team_members")).first():
            for t in TEAM:
                c.execute(text("insert into team_members(name,role,photo,sort) values (:name,:role,:photo,:sort)"), t)
    print("seeded", len(PRODUCTS), "products")


if __name__ == "__main__":
    main()

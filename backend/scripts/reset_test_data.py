"""Dev helper: wipe orders/bookings/test accounts' data and restore stock. NEVER run against a live store.
Run: python scripts/reset_test_data.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sqlalchemy import text  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import engine  # noqa: E402

if get_settings().is_prod:
    sys.exit("Refusing to run in production")
with engine.begin() as c:
    c.execute(text("""update products p set stock = p.stock + s.q from
        (select oi.product_id, sum(oi.qty) q from order_items oi join orders o on o.id=oi.order_id where o.status<>'cancelled' group by 1) s
        where s.product_id=p.id"""))
    for t in ("order_events", "order_items", "orders", "workshop_bookings", "wishlist_items", "addresses", "profiles", "contact_messages", "newsletter_subscribers"):
        c.execute(text(f"delete from {t}"))
    c.execute(text("update workshop_sessions s set seats_left=w.max_seats from workshops w where w.id=s.workshop_id"))
    c.execute(text("update promo_codes set used_count=0"))
    c.execute(text("alter sequence order_number_seq restart with 85043"))
print("reset done")

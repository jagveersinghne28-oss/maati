# Maati — hand-thrown Khurja stoneware (e-commerce + studio)

React (Vite) storefront · FastAPI backend · Supabase (Postgres + Auth) · Razorpay payments.

```
maati/
├─ .env                 # all secrets/config (git-ignored). Template: .env.example
├─ frontend/            # React 19 + Vite 8, React Router, TanStack Query
├─ backend/             # FastAPI, SQLAlchemy Core, Razorpay, Supabase JWT verification
│  ├─ migrations/       # SQL schema (RLS on, no public policies)
│  └─ scripts/          # migrate.py, seed.py, process_images.py, catalog_data.py
└─ images/              # original product photos (processed -> frontend/public/img)
```

## Run locally
```bash
# 1. backend  (http://localhost:8100, docs at /docs)
cd backend
python -m venv .venv && .venv\Scripts\activate        # already created
pip install -r requirements.txt
python scripts/migrate.py        # create tables in Supabase (idempotent)
python scripts/seed.py           # 45 products, 4 categories, glazes, promo codes, workshops
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8100

# 2. frontend (http://localhost:3000)
cd frontend && npm install && npm run dev
```
Re-run `python scripts/process_images.py` if you add photos to `images/large` and list them in `scripts/catalog_data.py`.

## What's built
| Area | Pages / features |
|---|---|
| Browse | Home, Shop (category / glaze / sort / ready-to-ship / search), Categories, Product detail (gallery + lightbox, bundle, reviews, JSON-LD), Artisan Guild, Studio Archive (filterable gallery) |
| Buy | Bag (live server pricing, promo codes, free-shipping meter), guest **or** signed-in checkout, UPI / card / netbanking / EMI via Razorpay, Cash on Delivery (≤ ₹10,000), order confirmation + timeline, guest order tracking |
| Account | Sign up / sign in (email + password, email OTP, Google), forgot / reset password, profile, saved addresses, order history, synced wishlist, product reviews |
| Studio | Pottery workshops with sessions and paid seat booking (Razorpay) |
| Other | Newsletter ("Private Kiln Openings"), contact / bespoke orders, search overlay (Ctrl/Cmd+K), shipping, care, privacy, terms pages |

## Admin console (`/admin`)
Sign in at `/login` with an admin account; you are redirected to `/admin`. Manage orders (status updates), products (create/edit/delete + image upload), categories, glazes, promo codes, workshops & sessions & bookings, reviews, contact messages, newsletter subscribers and the team (with photos).
- Admin = Supabase user with `app_metadata.role = "admin"` (settable only server-side, e.g. via the Auth admin API using `SUPABASE_SERVICE_ROLE_KEY`). Every `/api/admin/*` route re-checks this on the server; the UI gate is only a convenience.
- Uploads go to the Supabase Storage bucket `product-images` (needs `SUPABASE_SERVICE_ROLE_KEY` in `.env`).
- Change the initial admin password after first login.

Promo codes seeded: `KILN10` (10% up to ₹500, min ₹1,000), `WELCOME150`, `GUILD200`.

## Security & best practices implemented
- Prices, discounts, shipping and stock are **always recomputed on the server**; the client only sends slugs + quantities.
- Razorpay payment signature verified server-side (HMAC, constant-time); optional webhook endpoint for tab-closed payments.
- Stock is reserved in a transaction (`SELECT … FOR UPDATE`); unpaid online orders expire after 30 min and release stock.
- Supabase JWTs verified locally against the project's JWKS (ES256). All tables have RLS enabled with **no** public policies, so the browser key cannot read the database directly.
- Parameterised SQL everywhere, strict pydantic validation (Indian phone/PIN), rate limiting, CORS allow-list, security headers, no stack traces to clients.
- Guests can only view an order with order number **and** matching email.
- Frontend: route-level code splitting, responsive WebP images with `srcset`, lazy loading, skeletons, accessible markup (labels, ARIA, focus, skip link, reduced motion), SEO titles/meta.

## Before going live
1. **Rotate secrets** that were shared in chat/IDE (Figma token, Supabase access token, DB password, Razorpay test secret) and keep them only in `.env` / host env vars.
2. Supabase → Authentication → URL configuration: set the production Site URL and add it to the redirect allow-list; configure a real SMTP provider (the built-in mailer is limited to ~2 emails/hour); enable Google under Providers.
3. Switch Razorpay to live keys; in the dashboard add webhook `https://<api-host>/api/payments/webhook` (events `payment.captured`, `order.paid`) and put its secret in `RAZORPAY_WEBHOOK_SECRET`.
4. Set `APP_ENV=production`, `CORS_ORIGINS`, `SITE_URL`, `VITE_API_URL`, `VITE_SITE_URL` for your hosts. `render.yaml` (API) and `frontend/vercel.json` (SPA + headers) are included.
5. `python scripts/reset_test_data.py` wipes orders/bookings and is for development only (refuses to run when `APP_ENV=production`).

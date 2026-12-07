from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.engine import Connection

from ..db import get_conn
from ..limiter import limiter
from ..schemas import ContactIn, NewsletterIn

router = APIRouter(prefix="/api", tags=["misc"])
Conn = Annotated[Connection, Depends(get_conn)]


@router.post("/newsletter", status_code=201)
@limiter.limit("6/minute")
def newsletter(request: Request, body: NewsletterIn, conn: Conn):
    conn.execute(text("insert into newsletter_subscribers(email,source) values (:e,:s) on conflict (email) do nothing"),
                 {"e": str(body.email).lower(), "s": body.source})
    return {"ok": True}


@router.post("/contact", status_code=201)
@limiter.limit("5/minute")
def contact(request: Request, body: ContactIn, conn: Conn):
    conn.execute(text("insert into contact_messages(name,email,phone,topic,message) values (:n,:e,:p,:t,:m)"),
                 {"n": body.name, "e": str(body.email).lower(), "p": body.phone, "t": body.topic, "m": body.message})
    return {"ok": True}


@router.get("/health")
def health(conn: Conn):
    conn.execute(text("select 1"))
    return {"status": "ok"}

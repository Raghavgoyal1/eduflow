import os
import json
from typing import Optional

import httpx
import asyncpg
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

N8N_WEBHOOK_URL = os.getenv("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/student-query")
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres231897@localhost:5432/eduflow")

app = FastAPI(title="EduFlow Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # Next.js dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db_pool: Optional[asyncpg.Pool] = None


class QueryRequest(BaseModel):
    query: str
    student_id: Optional[str] = None  # e.g. Clerk/Supabase user id


@app.on_event("startup")
async def startup():
    global db_pool
    db_pool = await asyncpg.create_pool(DATABASE_URL)


@app.on_event("shutdown")
async def shutdown():
    if db_pool:
        await db_pool.close()


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/api/query")
async def query(payload: QueryRequest, authorization: Optional[str] = Header(None)):
    """
    Receives a student query from the Next.js frontend, forwards it to the
    n8n EduFlow Router webhook, stores the interaction in Postgres, and
    returns the combined agent results.
    """
    # TODO: verify `authorization` bearer token against Clerk/Supabase here
    # e.g. decode JWT and extract the real student_id instead of trusting payload.

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            resp = await client.post(N8N_WEBHOOK_URL, json={"query": payload.query})
            resp.raise_for_status()
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"n8n workflow error: {e}")

    result = resp.json()

    # Log the interaction
    if db_pool:
        async with db_pool.acquire() as conn:
            await conn.execute(
                """
                INSERT INTO queries (student_id, query_text, response_json)
                VALUES ($1, $2, $3)
                """,
                payload.student_id,
                payload.query,
                json.dumps(result),
            )

    return result

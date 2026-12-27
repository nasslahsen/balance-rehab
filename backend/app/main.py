import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import dashboard, demo, health, ml, patients, reports, rehab_games, serial, sessions
from app.database import SessionLocal, init_db
from app.services.demo_data import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if os.getenv("BALANCEREHAB_AUTO_SEED", "1") == "1":
        with SessionLocal() as db:
            seed_demo_data(db)
    yield


app = FastAPI(
    title="BalanceRehab API",
    description="Low-cost balance assessment prototype: patients, sessions, sway and posture indicators.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1):\d+$",
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (health, demo, dashboard, patients, sessions, ml, reports, serial, rehab_games):
    app.include_router(module.router, prefix="/api")

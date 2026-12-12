from fastapi import FastAPI
from backend.app.api.auth import router as auth_router
from backend.app.api.accounts import router as accounts_router
from backend.app.api.transactions import router as transactions_router
from backend.app.api.cards import router as cards_router
from backend.app.api.analytics import router as analytics_router
from backend.app.api.banking_products import router as banking_products_router
from backend.app.api.subscriptions import router as subscriptions_router
from backend.app.api.advisors import router as advisors_router
from backend.app.api.audit_logs import router as audit_logs_router
from backend.app.api.customer_updates import router as customer_updates_router
from backend.app.api.transfers import router as transfers_router
from backend.app.api.card_updates import router as card_updates_router
from backend.app.api.subscription_updates import (
    router as subscription_updates_router
)
from backend.app.api.transaction_disputes import (
    router as transaction_disputes_router
)
from contextlib import asynccontextmanager
from backend.app.mcp.server import mcp
from fastapi.middleware.cors import CORSMiddleware

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with mcp.session_manager.run():
        yield

app = FastAPI(
    title="Generative Banking API",
    description="Backend bancaire du projet Sopra Steria",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(accounts_router)
app.include_router(transactions_router)
app.include_router(cards_router)
app.include_router(analytics_router)
app.include_router(banking_products_router)
app.include_router(subscriptions_router)
app.include_router(advisors_router)
app.include_router(audit_logs_router)
app.include_router(customer_updates_router)
app.include_router(transfers_router)
app.include_router(card_updates_router)
app.include_router(subscription_updates_router)
app.include_router(transaction_disputes_router)

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "generative-banking-api"
    }
app.mount("/mcp", mcp.streamable_http_app())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import products, customers, orders, dashboard, forecast

# 모든 테이블 생성
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="야채 직거래 판매 API",
    description="직접 재배한 신선한 야채를 고객에게 판매하는 시스템",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(customers.router)
app.include_router(orders.router)
app.include_router(dashboard.router)
app.include_router(forecast.router)


@app.get("/")
def root():
    return {"message": "야채 직거래 판매 API v1.0.0", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}

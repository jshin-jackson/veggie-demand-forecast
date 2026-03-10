from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from datetime import date, timedelta
from app.database import get_db
from app.models.order import Order, OrderItem
from app.models.customer import Customer
from app.models.product import Product
from app.models.sales_history import SalesHistory

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/kpi")
def get_kpi(db: Session = Depends(get_db)):
    today = date.today()
    month_start = today.replace(day=1)
    last_month_start = (month_start - timedelta(days=1)).replace(day=1)

    # 이번 달 매출
    this_month_revenue = (
        db.query(func.sum(SalesHistory.revenue))
        .filter(SalesHistory.sale_date >= month_start)
        .scalar() or 0
    )
    last_month_revenue = (
        db.query(func.sum(SalesHistory.revenue))
        .filter(SalesHistory.sale_date >= last_month_start, SalesHistory.sale_date < month_start)
        .scalar() or 0
    )

    # 이번 달 주문 수
    this_month_orders = (
        db.query(func.count(Order.id))
        .filter(func.date(Order.ordered_at) >= month_start, Order.status != "취소")
        .scalar() or 0
    )

    total_customers = db.query(func.count(Customer.id)).scalar() or 0
    total_products = db.query(func.count(Product.id)).scalar() or 0
    low_stock_count = (
        db.query(func.count(Product.id))
        .filter(Product.stock <= Product.min_stock_alert)
        .scalar() or 0
    )
    pending_orders = (
        db.query(func.count(Order.id))
        .filter(Order.status.in_(["접수", "준비중", "배송중"]))
        .scalar() or 0
    )

    revenue_change = (
        ((this_month_revenue - last_month_revenue) / last_month_revenue * 100)
        if last_month_revenue > 0
        else 0
    )

    return {
        "this_month_revenue": round(this_month_revenue, 0),
        "last_month_revenue": round(last_month_revenue, 0),
        "revenue_change_pct": round(revenue_change, 1),
        "this_month_orders": this_month_orders,
        "total_customers": total_customers,
        "total_products": total_products,
        "low_stock_count": low_stock_count,
        "pending_orders": pending_orders,
    }


@router.get("/revenue-trend")
def get_revenue_trend(days: int = 30, db: Session = Depends(get_db)):
    start_date = date.today() - timedelta(days=days)
    rows = (
        db.query(SalesHistory.sale_date, func.sum(SalesHistory.revenue))
        .filter(SalesHistory.sale_date >= start_date)
        .group_by(SalesHistory.sale_date)
        .order_by(SalesHistory.sale_date)
        .all()
    )
    return [{"date": str(r[0]), "revenue": round(r[1], 0)} for r in rows]


@router.get("/top-products")
def get_top_products(limit: int = 10, days: int = 30, db: Session = Depends(get_db)):
    start_date = date.today() - timedelta(days=days)
    rows = (
        db.query(
            SalesHistory.product_id,
            Product.name,
            func.sum(SalesHistory.quantity).label("total_qty"),
            func.sum(SalesHistory.revenue).label("total_revenue"),
        )
        .join(Product, SalesHistory.product_id == Product.id)
        .filter(SalesHistory.sale_date >= start_date)
        .group_by(SalesHistory.product_id, Product.name)
        .order_by(func.sum(SalesHistory.revenue).desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "product_id": r[0],
            "product_name": r[1],
            "total_qty": round(r[2], 2),
            "total_revenue": round(r[3], 0),
        }
        for r in rows
    ]


@router.get("/customer-stats")
def get_customer_stats(db: Session = Depends(get_db)):
    grade_counts = (
        db.query(Customer.grade, func.count(Customer.id))
        .group_by(Customer.grade)
        .all()
    )
    return {"by_grade": [{"grade": g, "count": c} for g, c in grade_counts]}


@router.get("/low-stock-alerts")
def get_low_stock_alerts(db: Session = Depends(get_db)):
    products = (
        db.query(Product)
        .filter(Product.stock <= Product.min_stock_alert)
        .order_by(Product.stock.asc())
        .all()
    )
    return [
        {
            "id": p.id,
            "name": p.name,
            "stock": p.stock,
            "unit": p.unit,
            "min_stock_alert": p.min_stock_alert,
        }
        for p in products
    ]


@router.get("/order-status-summary")
def get_order_status_summary(db: Session = Depends(get_db)):
    rows = (
        db.query(Order.status, func.count(Order.id))
        .group_by(Order.status)
        .all()
    )
    return [{"status": s, "count": c} for s, c in rows]

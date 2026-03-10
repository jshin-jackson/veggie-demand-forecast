from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional, List
from pydantic import BaseModel
from app.database import get_db
from app.models.order import Order, OrderItem
from app.models.customer import Customer
from app.models.product import Product
from app.models.sales_history import SalesHistory
from datetime import date

router = APIRouter(prefix="/api/orders", tags=["orders"])


class OrderItemIn(BaseModel):
    product_id: int
    quantity: float


class OrderCreate(BaseModel):
    customer_id: int
    items: List[OrderItemIn]
    delivery_address: Optional[str] = None
    note: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    status: str


VALID_STATUSES = ["접수", "준비중", "배송중", "완료", "취소"]


@router.get("")
def list_orders(
    status: Optional[str] = None,
    customer_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    query = db.query(Order)
    if status:
        query = query.filter(Order.status == status)
    if customer_id:
        query = query.filter(Order.customer_id == customer_id)
    total = query.count()
    orders = query.order_by(Order.ordered_at.desc()).offset(skip).limit(limit).all()

    result = []
    for order in orders:
        customer = db.query(Customer).filter(Customer.id == order.customer_id).first()
        items = (
            db.query(OrderItem, Product.name, Product.unit)
            .join(Product, OrderItem.product_id == Product.id)
            .filter(OrderItem.order_id == order.id)
            .all()
        )
        result.append({
            "id": order.id,
            "customer_id": order.customer_id,
            "customer_name": customer.name if customer else "삭제된 고객",
            "status": order.status,
            "total_amount": order.total_amount,
            "delivery_address": order.delivery_address,
            "note": order.note,
            "ordered_at": order.ordered_at,
            "items": [
                {
                    "id": item.id,
                    "product_id": item.product_id,
                    "product_name": name,
                    "unit": unit,
                    "quantity": item.quantity,
                    "unit_price": item.unit_price,
                    "subtotal": item.subtotal,
                }
                for item, name, unit in items
            ],
        })
    return {"total": total, "items": result}


@router.get("/{order_id}")
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="주문을 찾을 수 없습니다")
    customer = db.query(Customer).filter(Customer.id == order.customer_id).first()
    items = (
        db.query(OrderItem, Product.name, Product.unit)
        .join(Product, OrderItem.product_id == Product.id)
        .filter(OrderItem.order_id == order.id)
        .all()
    )
    return {
        "id": order.id,
        "customer_id": order.customer_id,
        "customer_name": customer.name if customer else "삭제된 고객",
        "status": order.status,
        "total_amount": order.total_amount,
        "delivery_address": order.delivery_address,
        "note": order.note,
        "ordered_at": order.ordered_at,
        "items": [
            {
                "id": item.id,
                "product_id": item.product_id,
                "product_name": name,
                "unit": unit,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "subtotal": item.subtotal,
            }
            for item, name, unit in items
        ],
    }


@router.post("", status_code=201)
def create_order(payload: OrderCreate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")

    total = 0.0
    order_items = []
    for item_in in payload.items:
        product = db.query(Product).filter(Product.id == item_in.product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"상품 {item_in.product_id}를 찾을 수 없습니다")
        subtotal = round(product.price * item_in.quantity, 2)
        total += subtotal
        order_items.append(OrderItem(
            product_id=product.id,
            quantity=item_in.quantity,
            unit_price=product.price,
            subtotal=subtotal,
        ))

    order = Order(
        customer_id=payload.customer_id,
        total_amount=round(total, 2),
        delivery_address=payload.delivery_address,
        note=payload.note,
    )
    db.add(order)
    db.flush()

    for oi in order_items:
        oi.order_id = order.id
        db.add(oi)

    customer.total_purchase_amount = round((customer.total_purchase_amount or 0) + total, 2)
    customer.purchase_count = (customer.purchase_count or 0) + 1
    if customer.total_purchase_amount >= 1_000_000:
        customer.grade = "VIP"
    elif customer.total_purchase_amount >= 300_000:
        customer.grade = "단골"

    db.commit()
    db.refresh(order)
    return order


@router.patch("/{order_id}/status")
def update_order_status(order_id: int, payload: OrderStatusUpdate, db: Session = Depends(get_db)):
    if payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"유효하지 않은 상태입니다. 가능: {VALID_STATUSES}")
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="주문을 찾을 수 없습니다")

    order.status = payload.status

    # 완료 시 재고 차감 및 판매 이력 기록
    if payload.status == "완료":
        items = db.query(OrderItem).filter(OrderItem.order_id == order_id).all()
        for item in items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if product:
                product.stock = max(0, product.stock - item.quantity)
            existing = (
                db.query(SalesHistory)
                .filter(SalesHistory.product_id == item.product_id, SalesHistory.sale_date == date.today())
                .first()
            )
            if existing:
                existing.quantity += item.quantity
                existing.revenue += item.subtotal
            else:
                db.add(SalesHistory(
                    product_id=item.product_id,
                    sale_date=date.today(),
                    quantity=item.quantity,
                    revenue=item.subtotal,
                ))

    db.commit()
    db.refresh(order)
    return order

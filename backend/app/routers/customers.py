from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel
from app.database import get_db
from app.models.customer import Customer
from app.models.order import Order, OrderItem
from app.models.product import Product

router = APIRouter(prefix="/api/customers", tags=["customers"])


class CustomerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    grade: str = "일반"
    note: Optional[str] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    grade: Optional[str] = None
    note: Optional[str] = None


@router.get("")
def list_customers(
    grade: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
):
    query = db.query(Customer)
    if grade:
        query = query.filter(Customer.grade == grade)
    if search:
        query = query.filter(Customer.name.contains(search) | Customer.phone.contains(search))
    total = query.count()
    customers = query.order_by(Customer.total_purchase_amount.desc()).offset(skip).limit(limit).all()
    return {"total": total, "items": customers}


@router.get("/{customer_id}")
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    return customer


@router.post("", status_code=201)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    customer = Customer(**payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.put("/{customer_id}")
def update_customer(customer_id: int, payload: CustomerUpdate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    for key, value in payload.model_dump(exclude_none=True).items():
        setattr(customer, key, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=204)
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    db.delete(customer)
    db.commit()


@router.get("/{customer_id}/orders")
def get_customer_orders(customer_id: int, skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")

    orders = (
        db.query(Order)
        .filter(Order.customer_id == customer_id)
        .order_by(Order.ordered_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    result = []
    for order in orders:
        items = (
            db.query(OrderItem, Product.name)
            .join(Product, OrderItem.product_id == Product.id)
            .filter(OrderItem.order_id == order.id)
            .all()
        )
        result.append({
            "id": order.id,
            "status": order.status,
            "total_amount": order.total_amount,
            "ordered_at": order.ordered_at,
            "items": [
                {
                    "product_name": name,
                    "quantity": item.quantity,
                    "unit_price": item.unit_price,
                    "subtotal": item.subtotal,
                }
                for item, name in items
            ],
        })
    return result

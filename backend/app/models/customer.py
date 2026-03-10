from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, func
import enum
from app.database import Base


class CustomerGrade(str, enum.Enum):
    NORMAL = "일반"
    REGULAR = "단골"
    VIP = "VIP"


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False)
    phone = Column(String(20))
    email = Column(String(100))
    address = Column(String(200))
    grade = Column(String(10), default=CustomerGrade.NORMAL)
    total_purchase_amount = Column(Float, default=0.0)
    purchase_count = Column(Integer, default=0)
    note = Column(String(500))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

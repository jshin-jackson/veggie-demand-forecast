from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.sales_history import SalesHistory
from app.models.product import Product
from app.ml import forecaster

router = APIRouter(prefix="/api/forecast", tags=["forecast"])


def _get_history(product_id: int, db: Session):
    rows = (
        db.query(SalesHistory)
        .filter(SalesHistory.product_id == product_id)
        .order_by(SalesHistory.sale_date)
        .all()
    )
    return [{"sale_date": r.sale_date, "quantity": r.quantity} for r in rows]


@router.post("/train/{product_id}")
def train(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    history = _get_history(product_id, db)
    result = forecaster.train_model(product_id, history)
    return result


@router.post("/train-all")
def train_all(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """모든 상품에 대해 백그라운드로 모델 학습"""
    product_ids = [row[0] for row in db.query(Product.id).all()]

    def run_all():
        from app.database import SessionLocal
        session = SessionLocal()
        for pid in product_ids:
            history = _get_history(pid, session)
            forecaster.train_model(pid, history)
        session.close()

    background_tasks.add_task(run_all)
    return {"message": f"{len(product_ids)}개 상품 모델 학습을 백그라운드에서 시작했습니다"}


@router.get("/predict/{product_id}")
def predict(product_id: int, periods: int = 30, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    result = forecaster.predict(product_id, periods)
    result["product_name"] = product.name
    return result


@router.get("/components/{product_id}")
def get_components(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    result = forecaster.get_components(product_id)
    result["product_name"] = product.name
    return result


@router.get("/trained-models")
def list_trained():
    return {"trained_product_ids": forecaster.list_trained_models()}


@router.get("/history/{product_id}")
def get_history(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    history = _get_history(product_id, db)
    return {"product_id": product_id, "product_name": product.name, "history": history}

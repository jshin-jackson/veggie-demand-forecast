"""
Prophet 기반 야채별 수요예측 모듈.
판매 이력(SalesHistory)을 ds/y 형식으로 변환하고 모델을 학습/저장/예측합니다.
"""
import os
import joblib
import pandas as pd
from datetime import date, timedelta
from typing import List, Dict, Any

try:
    from prophet import Prophet
    _PROPHET_AVAILABLE = True
except ImportError:
    Prophet = None  # type: ignore[assignment,misc]
    _PROPHET_AVAILABLE = False

MODELS_DIR = os.path.join(os.path.dirname(__file__), "saved_models")
os.makedirs(MODELS_DIR, exist_ok=True)


def _model_path(product_id: int) -> str:
    return os.path.join(MODELS_DIR, f"product_{product_id}.pkl")


def train_model(product_id: int, history: List[Dict]) -> Dict[str, Any]:
    """
    history: [{"sale_date": date, "quantity": float}, ...]
    """
    if not _PROPHET_AVAILABLE:
        return {"success": False, "message": "Prophet이 설치되지 않았습니다. pip install prophet"}
    if len(history) < 10:
        return {"success": False, "message": "데이터 부족 (최소 10일 필요)"}

    df = pd.DataFrame(history)
    df["ds"] = pd.to_datetime(df["sale_date"])
    df["y"] = df["quantity"].astype(float)
    df = df[["ds", "y"]].sort_values("ds").drop_duplicates("ds")

    model = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=True,
        daily_seasonality=False,
        seasonality_mode="multiplicative",
        changepoint_prior_scale=0.05,
    )
    model.fit(df)
    joblib.dump(model, _model_path(product_id))

    return {"success": True, "data_points": len(df), "message": "모델 학습 완료"}


def predict(product_id: int, periods: int = 30) -> Dict[str, Any]:
    if not _PROPHET_AVAILABLE:
        return {"success": False, "message": "Prophet이 설치되지 않았습니다. pip install prophet"}
    path = _model_path(product_id)
    if not os.path.exists(path):
        return {"success": False, "message": "학습된 모델이 없습니다. 먼저 학습을 실행하세요."}

    model: Prophet = joblib.load(path)
    future = model.make_future_dataframe(periods=periods)
    forecast = model.predict(future)

    result_cols = ["ds", "yhat", "yhat_lower", "yhat_upper", "trend", "weekly", "yearly"]
    available_cols = [c for c in result_cols if c in forecast.columns]
    forecast_out = forecast[available_cols].tail(periods)

    forecast_list = []
    for _, row in forecast_out.iterrows():
        entry: Dict[str, Any] = {
            "date": row["ds"].strftime("%Y-%m-%d"),
            "predicted_qty": max(0.0, round(float(row["yhat"]), 2)),
            "lower_bound": max(0.0, round(float(row["yhat_lower"]), 2)),
            "upper_bound": max(0.0, round(float(row["yhat_upper"]), 2)),
        }
        if "trend" in row:
            entry["trend"] = round(float(row["trend"]), 2)
        forecast_list.append(entry)

    # 추천 발주량: 예측 최대값의 120%
    max_predicted = max(f["upper_bound"] for f in forecast_list) if forecast_list else 0
    recommended_order = round(max_predicted * 1.2, 2)

    return {
        "success": True,
        "product_id": product_id,
        "periods": periods,
        "forecast": forecast_list,
        "recommended_order_qty": recommended_order,
    }


def get_components(product_id: int) -> Dict[str, Any]:
    """계절성 컴포넌트 분해 반환"""
    path = _model_path(product_id)
    if not os.path.exists(path):
        return {"success": False, "message": "학습된 모델이 없습니다"}

    model: Prophet = joblib.load(path)
    # 1년치 날짜로 컴포넌트 계산
    future = model.make_future_dataframe(periods=365)
    forecast = model.predict(future)

    weekly_cols = [c for c in forecast.columns if c.startswith("weekly")]
    yearly_cols = [c for c in forecast.columns if c.startswith("yearly")]

    weekly = []
    if weekly_cols:
        w = forecast[["ds"] + weekly_cols[-1:]].tail(7)
        weekly = [{"day": r["ds"].strftime("%a"), "effect": round(float(r[weekly_cols[-1]]), 4)} for _, r in w.iterrows()]

    yearly = []
    if yearly_cols:
        y = forecast[["ds"] + yearly_cols[-1:]].tail(365)
        yearly = [{"date": r["ds"].strftime("%Y-%m-%d"), "effect": round(float(r[yearly_cols[-1]]), 4)} for _, r in y.iterrows()]

    return {"success": True, "weekly_seasonality": weekly, "yearly_seasonality": yearly}


def list_trained_models() -> List[int]:
    """학습 완료된 product_id 목록"""
    result = []
    for fname in os.listdir(MODELS_DIR):
        if fname.startswith("product_") and fname.endswith(".pkl"):
            try:
                pid = int(fname.replace("product_", "").replace(".pkl", ""))
                result.append(pid)
            except ValueError:
                pass
    return sorted(result)

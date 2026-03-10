"""
SDV (Synthetic Data Vault) 기반 합성 데이터 생성 스크립트.

실행: python scripts/generate_synthetic_data.py
     (backend/ 디렉터리에서 실행)

생성 규모:
  - 상품:         20종 (고정 시드)
  - 고객:        ~500명
  - 주문:      ~5,000건
  - 주문 항목: ~15,000건
  - 판매 이력:  2년치 일별 데이터 (야채별 계절성 반영)
"""

import os
import sys
import random
import sqlite3
from datetime import date, timedelta

import numpy as np
import pandas as pd
from sdv.metadata import MultiTableMetadata
from sdv.multi_table import HMASynthesizer

# ── 경로 설정 ──────────────────────────────────────────────
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND_DIR)
DB_PATH = os.path.join(BACKEND_DIR, "veggie.db")

# ── 재현성 ─────────────────────────────────────────────────
SEED = 42
random.seed(SEED)
np.random.seed(SEED)

# ─────────────────────────────────────────────────────────────────────────────
# 1. 야채 시드 데이터 (20종, 계절성 포함)
# ─────────────────────────────────────────────────────────────────────────────
VEGGIE_SEED = [
    # name, category, price(원), unit, season, peak_months(수요 피크)
    ("상추",      "엽채류",   3000,  "kg",   "봄/여름",   [4, 5, 6, 7]),
    ("시금치",    "엽채류",   4000,  "kg",   "봄/가을",   [3, 4, 9, 10]),
    ("깻잎",      "엽채류",   5000,  "kg",   "여름",      [6, 7, 8]),
    ("청경채",    "엽채류",   3500,  "kg",   "봄/가을",   [4, 5, 9, 10]),
    ("오이",      "과채류",   2500,  "kg",   "여름",      [6, 7, 8]),
    ("토마토",    "과채류",   6000,  "kg",   "여름",      [7, 8, 9]),
    ("방울토마토","과채류",   8000,  "kg",   "여름",      [6, 7, 8, 9]),
    ("파프리카",  "과채류",  10000,  "kg",   "여름",      [6, 7, 8]),
    ("호박",      "과채류",   3000,  "개",   "여름/가을", [7, 8, 9]),
    ("당근",      "뿌리채소", 2500,  "kg",   "가을/겨울", [9, 10, 11, 12]),
    ("무",        "뿌리채소", 1500,  "kg",   "겨울",      [11, 12, 1, 2]),
    ("고구마",    "뿌리채소", 3500,  "kg",   "가을",      [9, 10, 11]),
    ("감자",      "뿌리채소", 2000,  "kg",   "봄/여름",   [5, 6, 7]),
    ("대파",      "향신채",   3000,  "단",   "겨울/봄",   [11, 12, 1, 2, 3]),
    ("쪽파",      "향신채",   4000,  "단",   "봄/가을",   [3, 4, 9, 10]),
    ("마늘",      "향신채",  12000,  "kg",   "여름",      [6, 7]),
    ("양파",      "향신채",   2500,  "kg",   "봄",        [4, 5, 6]),
    ("배추",      "결구채",   2000,  "포기", "가을/겨울", [9, 10, 11, 12]),
    ("양배추",    "결구채",   2500,  "kg",   "봄/가을",   [4, 5, 9, 10]),
    ("브로콜리",  "결구채",   5000,  "kg",   "가을/봄",   [3, 4, 9, 10, 11]),
]

CITIES = ["서울", "경기", "인천", "부산", "대구", "광주", "대전", "울산", "세종",
          "강원", "충북", "충남", "전북", "전남", "경북", "경남"]
DONGS  = ["신촌동", "마포동", "홍대동", "강남동", "서초동", "송파동", "노원동",
          "성북동", "관악동", "영등포동", "구로동", "은평동", "중랑동"]
FIRST_NAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임",
               "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"]
LAST_NAMES  = ["민준", "서준", "도윤", "예준", "시우", "주원", "하준", "지호",
               "지후", "준서", "서연", "서윤", "지우", "서현", "하은", "하린",
               "수아", "지민", "채원", "지아"]


def rand_name():    return random.choice(FIRST_NAMES) + random.choice(LAST_NAMES)
def rand_phone():   return f"010-{random.randint(1000,9999)}-{random.randint(1000,9999)}"
def rand_address(): return f"{random.choice(CITIES)} {random.choice(DONGS)} {random.randint(1,999)}번지"


# ─────────────────────────────────────────────────────────────────────────────
# 2. 시드 DataFrame 생성
# ─────────────────────────────────────────────────────────────────────────────

def build_seed_dataframes(n_customers: int = 30, n_orders_per_customer: int = 5):
    # products (고정 — SDV 외부에서 관리)
    product_rows = []
    for i, (name, cat, price, unit, season, _) in enumerate(VEGGIE_SEED, start=1):
        product_rows.append({
            "id": i, "name": name, "category": cat, "price": float(price),
            "stock": random.randint(20, 200), "unit": unit, "season": season,
            "description": f"신선한 {name}", "image_url": "",
            "min_stock_alert": 10,
        })
    df_products = pd.DataFrame(product_rows)

    # customers
    cust_rows = []
    for i in range(1, n_customers + 1):
        grade = random.choices(["일반", "단골", "VIP"], weights=[60, 30, 10])[0]
        total = {"일반": random.uniform(0, 299_999),
                 "단골": random.uniform(300_000, 999_999),
                 "VIP":  random.uniform(1_000_000, 5_000_000)}[grade]
        cust_rows.append({
            "customer_id": i, "name": rand_name(), "phone": rand_phone(),
            "email": f"user{i}@email.com", "address": rand_address(),
            "grade": grade,
            "total_purchase_amount": round(total, 0),
            "purchase_count": random.randint(1, 50), "note": "",
        })
    df_customers = pd.DataFrame(cust_rows)

    # orders + order_items
    order_rows, item_rows = [], []
    order_id, item_id = 1, 1
    statuses = ["접수", "준비중", "배송중", "완료", "완료", "완료", "완료"]
    pids = df_products["id"].tolist()
    for cid in range(1, n_customers + 1):
        for _ in range(n_orders_per_customer):
            selected = random.sample(pids, random.randint(1, 4))
            total = 0.0
            for pid in selected:
                prod  = df_products[df_products["id"] == pid].iloc[0]
                qty   = round(random.uniform(0.5, 5.0), 1)
                sub   = round(prod["price"] * qty, 0)
                total += sub
                item_rows.append({
                    "item_id": item_id, "order_id": order_id,
                    "product_id": pid, "quantity": qty,
                    "unit_price": prod["price"], "subtotal": sub,
                })
                item_id += 1
            order_rows.append({
                "order_id": order_id, "customer_id": cid,
                "status": random.choice(statuses),
                "total_amount": round(total, 0),
                "delivery_address": rand_address(), "note": "",
            })
            order_id += 1

    df_orders = pd.DataFrame(order_rows)
    df_items  = pd.DataFrame(item_rows)
    return df_products, df_customers, df_orders, df_items


# ─────────────────────────────────────────────────────────────────────────────
# 3. SDV HMASynthesizer로 대량 합성 데이터 생성
# ─────────────────────────────────────────────────────────────────────────────

def generate_with_sdv(df_customers, df_orders, df_items, target_customers: int = 500):
    """
    SDV MultiTableMetadata + HMASynthesizer를 사용해
    customers → orders → order_items 계층 구조를 유지하며 대량 생성.
    """
    print("[SDV] MultiTableMetadata 설정 중...")

    # detect_from_dataframes 대신 load_from_dict 로 메타데이터를 한 번에 명시.
    # (detect_from_dataframes 는 FK 관계를 자동 감지하므로 이후 add_relationship 호출 시 중복 에러 발생)
    metadata = MultiTableMetadata.load_from_dict({
        "tables": {
            "customers": {
                "primary_key": "customer_id",
                "columns": {
                    "customer_id":            {"sdtype": "id"},
                    "name":                   {"sdtype": "categorical"},
                    "phone":                  {"sdtype": "categorical"},
                    "email":                  {"sdtype": "categorical"},
                    "address":                {"sdtype": "categorical"},
                    "grade":                  {"sdtype": "categorical"},
                    "total_purchase_amount":  {"sdtype": "numerical"},
                    "purchase_count":         {"sdtype": "numerical"},
                    "note":                   {"sdtype": "categorical"},
                },
            },
            "orders": {
                "primary_key": "order_id",
                "columns": {
                    "order_id":          {"sdtype": "id"},
                    "customer_id":       {"sdtype": "id"},
                    "status":            {"sdtype": "categorical"},
                    "total_amount":      {"sdtype": "numerical"},
                    "delivery_address":  {"sdtype": "categorical"},
                    "note":              {"sdtype": "categorical"},
                },
            },
            "order_items": {
                "primary_key": "item_id",
                "columns": {
                    "item_id":    {"sdtype": "id"},
                    "order_id":   {"sdtype": "id"},
                    "product_id": {"sdtype": "numerical"},
                    "quantity":   {"sdtype": "numerical"},
                    "unit_price": {"sdtype": "numerical"},
                    "subtotal":   {"sdtype": "numerical"},
                },
            },
        },
        "relationships": [
            {
                "parent_table_name":  "customers",
                "parent_primary_key": "customer_id",
                "child_table_name":   "orders",
                "child_foreign_key":  "customer_id",
            },
            {
                "parent_table_name":  "orders",
                "parent_primary_key": "order_id",
                "child_table_name":   "order_items",
                "child_foreign_key":  "order_id",
            },
        ],
    })

    tables = {
        "customers":   df_customers,
        "orders":      df_orders,
        "order_items": df_items,
    }

    print("[SDV] HMASynthesizer 학습 중 (잠시 기다려 주세요)...")
    synthesizer = HMASynthesizer(metadata)
    synthesizer.fit(tables)

    scale = target_customers / len(df_customers)
    print(f"[SDV] 합성 데이터 생성 중 (scale={scale:.1f}x)...")
    synthetic = synthesizer.sample(scale=scale)

    syn_customers = synthetic["customers"].reset_index(drop=True)
    syn_orders    = synthetic["orders"].reset_index(drop=True)
    syn_items     = synthetic["order_items"].reset_index(drop=True)
    return syn_customers, syn_orders, syn_items


# ─────────────────────────────────────────────────────────────────────────────
# 4. 계절성 반영 판매 이력 생성 (Prophet 학습용)
# ─────────────────────────────────────────────────────────────────────────────

def generate_sales_history(product_id_list: list, months: int = 24) -> pd.DataFrame:
    """계절성 + 주간 패턴 + 트렌드가 반영된 일별 판매 이력을 생성한다."""
    today = date.today()
    start = today - timedelta(days=months * 30)
    rows  = []

    for pid, (_, _, price, _, _, peak_months) in zip(product_id_list, VEGGIE_SEED):
        base_qty   = random.uniform(8, 25)
        trend_coef = random.uniform(0.001, 0.003)
        current, day_idx = start, 0

        while current <= today:
            m = current.month
            if m in peak_months:
                season_factor = random.uniform(1.5, 2.5)
            else:
                min_dist      = min(abs(m - pm) % 12 for pm in peak_months)
                season_factor = max(0.3, 1.0 - min_dist * 0.15)

            weekday     = current.weekday()
            week_factor = 1.3 if weekday >= 5 else (0.8 if weekday == 2 else 1.0)
            trend       = 1.0 + trend_coef * day_idx
            noise       = np.random.lognormal(0, 0.15)

            qty     = max(0.1, round(base_qty * season_factor * week_factor * trend * noise, 2))
            revenue = round(qty * price, 0)
            rows.append({"product_id": pid, "sale_date": current.isoformat(),
                         "quantity": qty, "revenue": revenue})
            current += timedelta(days=1)
            day_idx += 1

    return pd.DataFrame(rows)


# ─────────────────────────────────────────────────────────────────────────────
# 5. SQLite DB에 적재 (ID 재매핑으로 정합성 보장)
# ─────────────────────────────────────────────────────────────────────────────

def load_to_db(df_products, syn_customers, syn_orders, syn_items, df_sales):
    print(f"[DB] {DB_PATH} 에 데이터 적재 중...")

    from app.database import engine, Base
    from app.models import Product, Customer, Order, OrderItem  # noqa: F401
    Base.metadata.create_all(bind=engine)

    conn   = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    for tbl in ["sales_history", "order_items", "orders", "customers", "products"]:
        cursor.execute(f"DELETE FROM {tbl}")
    conn.commit()

    # ── products (고정 시드) ──────────────────────────────────────
    cursor.executemany(
        "INSERT INTO products (id,name,category,price,stock,unit,season,"
        "description,image_url,min_stock_alert) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [
            (int(r["id"]), str(r["name"]), str(r["category"]), float(r["price"]),
             int(r.get("stock", 50)), str(r.get("unit", "kg")), str(r.get("season", "")),
             str(r.get("description", "")), str(r.get("image_url", "")),
             int(r.get("min_stock_alert", 10)))
            for _, r in df_products.iterrows()
        ],
    )

    # ── customers: 순번 ID 부여 + SDV old_id → new_id 매핑 ────────
    def _grade(amt):
        amt = float(amt or 0)
        if amt >= 1_000_000: return "VIP"
        if amt >= 300_000:   return "단골"
        return "일반"

    # SDV는 customer_id 컬럼을 보존하지만 값이 float일 수 있음
    syn_customers = syn_customers.reset_index(drop=True).copy()
    old_cid_col   = "customer_id" if "customer_id" in syn_customers.columns else syn_customers.columns[0]
    old_cids      = syn_customers[old_cid_col].tolist()
    cid_map       = {oc: (i + 1) for i, oc in enumerate(old_cids)}

    cursor.executemany(
        "INSERT INTO customers (id,name,phone,email,address,grade,"
        "total_purchase_amount,purchase_count,note) VALUES (?,?,?,?,?,?,?,?,?)",
        [
            (
                cid_map[r[old_cid_col]],
                str(r.get("name", rand_name()))[:50],
                str(r.get("phone", rand_phone()))[:20],
                str(r.get("email", ""))[:100],
                str(r.get("address", rand_address()))[:200],
                _grade(r.get("total_purchase_amount", 0)),
                float(r.get("total_purchase_amount", 0) or 0),
                int(r.get("purchase_count", 0) or 0),
                str(r.get("note", "")),
            )
            for _, r in syn_customers.iterrows()
        ],
    )

    # ── orders: SDV customer_id 매핑 적용 ────────────────────────
    syn_orders = syn_orders.reset_index(drop=True).copy()
    old_oid_col = "order_id" if "order_id" in syn_orders.columns else syn_orders.columns[0]
    old_oids    = syn_orders[old_oid_col].tolist()
    oid_map     = {oo: (i + 1) for i, oo in enumerate(old_oids)}

    valid_statuses = {"접수", "준비중", "배송중", "완료", "취소"}
    n_cids = len(cid_map)

    def _map_cid(x):
        k = x
        if k in cid_map: return cid_map[k]
        return (int(float(k)) % n_cids) + 1

    cursor.executemany(
        "INSERT INTO orders (id,customer_id,status,total_amount,"
        "delivery_address,note) VALUES (?,?,?,?,?,?)",
        [
            (
                oid_map[r[old_oid_col]],
                _map_cid(r.get("customer_id", 1)),
                r.get("status", "완료") if r.get("status") in valid_statuses else "완료",
                float(r.get("total_amount", 0) or 0),
                str(r.get("delivery_address", rand_address()))[:200],
                str(r.get("note", "")),
            )
            for _, r in syn_orders.iterrows()
        ],
    )

    # ── order_items: SDV order_id 매핑 + product_id 재매핑 ────────
    syn_items = syn_items.reset_index(drop=True).copy()
    valid_pids = list(df_products["id"].astype(int))
    n_pids     = len(valid_pids)
    old_iid_col = "item_id" if "item_id" in syn_items.columns else syn_items.columns[0]
    n_oids      = len(oid_map)

    def _map_oid(x):
        if x in oid_map: return oid_map[x]
        return (int(float(x)) % n_oids) + 1

    def _map_pid(x):
        return valid_pids[int(float(x)) % n_pids]

    item_rows_db = []
    for i, (_, r) in enumerate(syn_items.iterrows(), start=1):
        qty      = max(0.1, round(float(r.get("quantity", 1) or 1), 2))
        uprice   = max(100.0, round(float(r.get("unit_price", 1000) or 1000), 0))
        subtotal = round(qty * uprice, 0)
        item_rows_db.append((
            i,
            _map_oid(r.get("order_id", 1)),
            _map_pid(r.get("product_id", 1)),
            qty, uprice, subtotal,
        ))

    cursor.executemany(
        "INSERT INTO order_items (id,order_id,product_id,quantity,"
        "unit_price,subtotal) VALUES (?,?,?,?,?,?)",
        item_rows_db,
    )

    # ── sales_history ─────────────────────────────────────────────
    cursor.executemany(
        "INSERT INTO sales_history (product_id,sale_date,quantity,revenue) VALUES (?,?,?,?)",
        [
            (int(r["product_id"]), str(r["sale_date"]), float(r["quantity"]), float(r["revenue"]))
            for _, r in df_sales.iterrows()
        ],
    )

    conn.commit()
    conn.close()

    print(f"  ✔ 상품:      {len(df_products):>6,}개")
    print(f"  ✔ 고객:      {len(syn_customers):>6,}명")
    print(f"  ✔ 주문:      {len(syn_orders):>6,}건")
    print(f"  ✔ 주문 항목: {len(syn_items):>6,}건")
    print(f"  ✔ 판매 이력: {len(df_sales):>6,}건")


# ─────────────────────────────────────────────────────────────────────────────
# 메인
# ─────────────────────────────────────────────────────────────────────────────

def main():
    print("=" * 55)
    print("  야채 직거래 합성 데이터 생성 (SDV HMASynthesizer)")
    print("=" * 55)

    print("\n[1/4] 시드 데이터 생성...")
    df_products, df_customers, df_orders, df_items = build_seed_dataframes(
        n_customers=30, n_orders_per_customer=5
    )
    print(f"  시드: 상품 {len(df_products)}개, 고객 {len(df_customers)}명, "
          f"주문 {len(df_orders)}건, 항목 {len(df_items)}건")

    print("\n[2/4] SDV로 대량 합성 데이터 생성 (목표: 고객 ~500명)...")
    syn_customers, syn_orders, syn_items = generate_with_sdv(
        df_customers, df_orders, df_items, target_customers=500,
    )
    print(f"  합성: 고객 {len(syn_customers)}명, 주문 {len(syn_orders)}건, "
          f"항목 {len(syn_items)}건")

    print("\n[3/4] 판매 이력 생성 (2년치, 계절성 반영)...")
    product_ids = df_products["id"].tolist()
    df_sales    = generate_sales_history(product_ids, months=24)
    print(f"  생성: {len(df_sales):,}건 ({len(product_ids)}개 상품 × ~730일)")

    print("\n[4/4] DB 적재...")
    load_to_db(df_products, syn_customers, syn_orders, syn_items, df_sales)

    print("\n완료! 이제 Prophet 모델 학습을 실행하세요:")
    print("  curl -X POST http://localhost:8000/api/forecast/train-all")
    print("  또는 수요예측 페이지에서 '전체 학습' 버튼 클릭")


if __name__ == "__main__":
    main()

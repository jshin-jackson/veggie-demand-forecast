# 🥬 신선 야채 직거래 판매 시스템

직접 재배한 신선한 야채를 고객에게 판매하는 풀스택 웹 애플리케이션입니다.  
판매 관리부터 고객 관리, AI 기반 수요 예측까지 한 화면에서 처리할 수 있습니다.

---

## 화면 미리보기

### 1. 모니터링 대시보드
> 앱을 처음 열면 보이는 메인 화면입니다.

![모니터링 대시보드](./screenshots/01-dashboard.png)

이번 달 매출, 주문 건수, 고객 수, 재고 부족 상품을 한눈에 볼 수 있습니다.  
- **매출 트렌드**: 최근 7일·30일·90일 매출 흐름을 그래프로 표시
- **주문 상태 파이차트**: 접수·준비중·배송중·완료 비율
- **상품별 매출 순위**: 잘 팔리는 야채 Top 10
- **고객 등급 분포**: 일반·단골·VIP 고객 비율
- **재고 부족 알림**: 설정 기준 이하로 떨어진 상품 즉시 표시

---

### 2. 상품 관리
> 판매할 야채를 등록하고 재고를 관리하는 화면입니다.

![상품 관리](./screenshots/02-products.png)

- 야채 이름, 카테고리, 가격, 재고, 단위(kg·개·단 등), 수확 계절을 등록
- 재고가 기준치 이하이면 **빨간색·주황색 뱃지**로 즉시 알림
- 카테고리별 필터·정렬 지원

---

### 3. 주문 현황
> 접수된 주문 목록과 처리 상태를 확인하는 화면입니다.

![주문 현황](./screenshots/03-orders.png)

- 주문은 **접수 → 준비중 → 배송중 → 완료** 순서로 진행
- 버튼 한 번으로 다음 단계로 이동
- 고객명·주문번호로 검색, 상태별 필터 지원
- 주문 상세 클릭 시 오른쪽에 주문 내역(상품·수량·금액) 표시

---

### 4. 새 주문 접수
> 고객의 주문을 직접 입력하는 화면입니다.

![새 주문](./screenshots/04-new-order.png)

1. **고객 선택**: 등록된 고객을 검색해 선택 (배송 주소 자동 입력)
2. **상품 추가**: 야채를 골라 수량을 입력 후 장바구니에 추가
3. **메모 입력**: 새벽 배송 요청, 부재 시 문앞 배치 등
4. **주문 접수** 버튼 클릭 → 주문 현황 화면으로 자동 이동

---

### 5. 고객 목록
> 등록된 고객 전체 목록과 구매 통계를 보는 화면입니다.

![고객 목록](./screenshots/05-customers.png)

- 누적 구매 금액에 따라 **일반 → 단골 → VIP** 등급 자동 부여
  - 일반: 30만원 미만 / 단골: 30만~100만원 / VIP: 100만원 이상
- 이름·전화번호 검색, 등급별 필터 지원

---

### 6. 고객 상세 및 구매 이력
> 고객 한 명의 정보와 그동안의 주문 내역을 확인하는 화면입니다.

![고객 상세](./screenshots/06-customer-detail.png)

- 누적 구매 금액, 총 주문 횟수, 등급 요약
- 연락처·주소 정보
- 주문 이력 타임라인: 날짜·상품·금액을 시간순으로 표시

---

### 7. 수요 예측 (AI)
> 과거 판매 데이터를 분석해 앞으로 얼마나 팔릴지 예측하는 화면입니다.

![수요 예측](./screenshots/07-forecast.png)

- 야채를 선택하고 **모델 학습** 버튼을 누르면 AI(Prophet)가 2년치 판매 이력을 학습
- **파란선**: 실제 판매량, **초록 점선**: 예측 수요, **주황선**: 상한·하한 범위
- 빨간 세로선(`오늘`) 기준으로 오른쪽이 미래 예측 구간
- **권장 발주량**: 예측 최대치의 120%를 자동으로 계산해 재고 주문 가이드 제공
- **요일별 계절성 탭**: 요일별 판매 패턴(주말 수요 증가 등) 시각화

---

## 빠른 시작

### 1. 백엔드 환경 설치

```bash
cd backend
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. CmdStan 설치 (Prophet 필수 — 최초 1회만)

```bash
# backend/ 디렉터리에서 실행
python scripts/setup_cmdstan.py
```

> Prophet AI 예측 엔진이 사용하는 Stan 통계 라이브러리를 설치합니다.  
> 처음 한 번만 실행하면 이후에는 불필요합니다.

### 3. 합성 데이터 생성 (SDV)

```bash
python scripts/generate_synthetic_data.py
```

> 고객 500명, 주문 2,500건, 2년치 판매 이력을 자동으로 생성해 DB에 저장합니다.

### 4. 백엔드 서버 실행

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API 문서 확인: http://localhost:8000/docs

### 5. Prophet AI 모델 초기 학습

```bash
curl -X POST http://localhost:8000/api/forecast/train-all
```

> 또는 앱 실행 후 **수요예측** 페이지에서 `전체 학습` 버튼 클릭

### 6. 프론트엔드 실행

```bash
cd frontend
npm install
npm run dev
```

웹 앱: http://localhost:3001

---

## 기술 스택

| 구분 | 기술 |
|------|------|
| 백엔드 | FastAPI · SQLAlchemy · SQLite |
| 프론트엔드 | React 18 · TypeScript · Ant Design · Recharts |
| AI/ML | Prophet (시계열 수요예측) |
| 합성 데이터 | SDV HMASynthesizer |

## 프로젝트 구조

```
veggie-demand-forecast/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI 앱 진입점
│   │   ├── database.py          # SQLite 설정
│   │   ├── models/              # DB 모델 (Product, Customer, Order...)
│   │   ├── routers/             # API 엔드포인트 (4개 모듈)
│   │   └── ml/forecaster.py     # Prophet 학습·예측 엔진
│   ├── scripts/
│   │   ├── generate_synthetic_data.py  # SDV 합성 데이터 생성
│   │   └── setup_cmdstan.py            # CmdStan 설치 도우미
│   └── requirements.txt
├── frontend/
│   └── src/pages/
│       ├── Dashboard/           # 모니터링 대시보드
│       ├── Sales/               # 판매 (상품·주문·새주문)
│       ├── Customers/           # 고객 관리
│       └── Forecast/            # 수요 예측
├── screenshots/              # 화면 캡처 이미지
└── README.md
```

## 주요 API

```
GET  /api/products              # 상품 목록 조회
POST /api/orders                # 주문 생성
PATCH /api/orders/{id}/status   # 주문 상태 변경 (준비중→배송중→완료)

GET  /api/customers             # 고객 목록
GET  /api/customers/{id}/orders # 고객별 주문 이력

GET  /api/dashboard/kpi         # 대시보드 핵심 지표
GET  /api/dashboard/revenue-trend?days=30  # 매출 트렌드

POST /api/forecast/train/{id}   # 상품별 AI 모델 학습
POST /api/forecast/train-all    # 전체 상품 일괄 학습
GET  /api/forecast/predict/{id}?periods=30  # 수요 예측
```

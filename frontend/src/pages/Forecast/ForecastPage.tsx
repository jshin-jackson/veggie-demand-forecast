import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Select, Button, Card, Row, Col, Statistic, Spin, Alert,
  Space, Segmented, Table, Tag, message, Tabs, Empty
} from "antd";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Area, AreaChart, BarChart, Bar, Legend
} from "recharts";
import { RobotOutlined, ThunderboltOutlined, OrderedListOutlined } from "@ant-design/icons";
import { getProducts } from "../../api/products";
import {
  trainModel, predictDemand, getForecastComponents,
  getTrainedModels, getSalesHistory, trainAllModels
} from "../../api/forecast";

export default function ForecastPage() {
  const [selectedProduct, setSelectedProduct] = useState<number | null>(null);
  const [periods, setPeriods] = useState<number>(30);
  const qc = useQueryClient();

  const { data: products } = useQuery({ queryKey: ["products"], queryFn: () => getProducts() });
  const { data: trainedData } = useQuery({ queryKey: ["trained-models"], queryFn: getTrainedModels });
  const trainedIds: number[] = trainedData?.trained_product_ids ?? [];

  const { data: forecast, isLoading: forecastLoading } = useQuery({
    queryKey: ["forecast", selectedProduct, periods],
    queryFn: () => predictDemand(selectedProduct!, periods),
    enabled: !!selectedProduct && trainedIds.includes(selectedProduct),
  });

  const { data: history } = useQuery({
    queryKey: ["history", selectedProduct],
    queryFn: () => getSalesHistory(selectedProduct!),
    enabled: !!selectedProduct,
  });

  const { data: components } = useQuery({
    queryKey: ["components", selectedProduct],
    queryFn: () => getForecastComponents(selectedProduct!),
    enabled: !!selectedProduct && trainedIds.includes(selectedProduct),
  });

  const trainMut = useMutation({
    mutationFn: () => trainModel(selectedProduct!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["trained-models"] }); qc.invalidateQueries({ queryKey: ["forecast"] }); message.success("모델 학습 완료!"); },
    onError: () => message.error("모델 학습 중 오류가 발생했습니다"),
  });

  const trainAllMut = useMutation({
    mutationFn: trainAllModels,
    onSuccess: () => { message.success("모든 상품 모델 학습이 시작되었습니다 (백그라운드)"); },
  });

  const isTrained = selectedProduct ? trainedIds.includes(selectedProduct) : false;

  // 이력 + 예측 합쳐서 하나의 차트로
  const historyData = (history?.history ?? []).slice(-60).map((h: { sale_date: string; quantity: number }) => ({
    date: h.sale_date,
    actual: h.quantity,
  }));
  const forecastData = (forecast?.forecast ?? []).map((f: { date: string; predicted_qty: number; lower_bound: number; upper_bound: number }) => ({
    date: f.date,
    predicted: f.predicted_qty,
    lower: f.lower_bound,
    upper: f.upper_bound,
  }));

  const combinedData = [
    ...historyData,
    ...forecastData,
  ];
  const today = new Date().toISOString().split("T")[0];

  return (
    <div>
      {/* 컨트롤 영역 */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} align="middle">
          <Col xs={24} sm={10}>
            <div style={{ marginBottom: 4, fontWeight: 500 }}>야채 선택</div>
            <Select
              showSearch
              style={{ width: "100%" }}
              placeholder="예측할 야채를 선택하세요"
              optionFilterProp="label"
              value={selectedProduct}
              onChange={setSelectedProduct}
              options={(products?.items ?? []).map((p: { id: number; name: string }) => ({
                label: (
                  <span>
                    {p.name}
                    {trainedIds.includes(p.id) && <Tag color="green" style={{ marginLeft: 8 }}>학습됨</Tag>}
                  </span>
                ),
                value: p.id,
              }))}
            />
          </Col>
          <Col xs={24} sm={6}>
            <div style={{ marginBottom: 4, fontWeight: 500 }}>예측 기간</div>
            <Segmented
              options={[
                { label: "7일", value: 7 },
                { label: "30일", value: 30 },
                { label: "90일", value: 90 },
              ]}
              value={periods}
              onChange={(v) => setPeriods(Number(v))}
            />
          </Col>
          <Col xs={24} sm={8}>
            <Space wrap style={{ marginTop: 20 }}>
              <Button
                type="primary"
                icon={<RobotOutlined />}
                onClick={() => trainMut.mutate()}
                loading={trainMut.isPending}
                disabled={!selectedProduct}
              >
                {isTrained ? "재학습" : "모델 학습"}
              </Button>
              <Button
                icon={<ThunderboltOutlined />}
                onClick={() => trainAllMut.mutate()}
                loading={trainAllMut.isPending}
              >
                전체 학습
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {!selectedProduct && (
        <Empty description="위에서 야채를 선택하고 모델을 학습하세요" style={{ padding: 80 }} />
      )}

      {selectedProduct && !isTrained && (
        <Alert
          type="info"
          showIcon
          message="모델이 학습되지 않았습니다"
          description="'모델 학습' 버튼을 클릭하여 이 상품의 수요예측 모델을 학습시키세요."
          style={{ marginBottom: 16 }}
        />
      )}

      {selectedProduct && isTrained && (
        <>
          {/* 핵심 KPI */}
          {forecast?.success && (
            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              <Col xs={24} sm={8}>
                <Card className="stat-card">
                  <Statistic
                    title={`${periods}일 평균 예측 수요`}
                    value={forecast.forecast.reduce((s: number, f: { predicted_qty: number }) => s + f.predicted_qty, 0) / forecast.forecast.length}
                    precision={1}
                    suffix={products?.items.find((p: { id: number; unit: string }) => p.id === selectedProduct)?.unit ?? "kg"}
                    valueStyle={{ color: "#1677ff" }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card className="stat-card">
                  <Statistic
                    title="최대 예측 수요일"
                    value={forecast.forecast.length ? Math.max(...forecast.forecast.map((f: { predicted_qty: number }) => f.predicted_qty)) : 0}
                    precision={1}
                    suffix={products?.items.find((p: { id: number; unit: string }) => p.id === selectedProduct)?.unit ?? "kg"}
                    valueStyle={{ color: "#fa8c16" }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card className="stat-card">
                  <Statistic
                    title="권장 발주량"
                    value={forecast.recommended_order_qty}
                    precision={1}
                    suffix={products?.items.find((p: { id: number; unit: string }) => p.id === selectedProduct)?.unit ?? "kg"}
                    valueStyle={{ color: "#52c41a" }}
                  />
                  <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>최대 예측치의 120%</div>
                </Card>
              </Col>
            </Row>
          )}

          <Tabs
            items={[
              {
                key: "forecast",
                label: "수요 예측 차트",
                icon: <OrderedListOutlined />,
                children: (
                  <Card>
                    {forecastLoading ? (
                      <Spin style={{ display: "block", margin: "40px auto" }} />
                    ) : (
                      <ResponsiveContainer width="100%" height={360}>
                        <AreaChart data={combinedData}>
                          <defs>
                            <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#1677ff" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#1677ff" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gradPredicted" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#52c41a" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="#52c41a" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <ReferenceLine x={today} stroke="#f5222d" strokeDasharray="6 3" label={{ value: "오늘", position: "top", fontSize: 11 }} />
                          <Area type="monotone" dataKey="actual" stroke="#1677ff" fill="url(#gradActual)" strokeWidth={2} name="실제 판매량" dot={false} />
                          <Area type="monotone" dataKey="predicted" stroke="#52c41a" fill="url(#gradPredicted)" strokeWidth={2} name="예측 수요" strokeDasharray="6 3" dot={false} />
                          <Line type="monotone" dataKey="upper" stroke="#fa8c16" strokeDasharray="3 3" strokeWidth={1} name="상한" dot={false} />
                          <Line type="monotone" dataKey="lower" stroke="#fa8c16" strokeDasharray="3 3" strokeWidth={1} name="하한" dot={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </Card>
                ),
              },
              {
                key: "weekly",
                label: "요일별 계절성",
                children: (
                  <Card>
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={components?.weekly_seasonality ?? []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis tickFormatter={(v) => v.toFixed(2)} />
                        <Tooltip formatter={(v: number) => [v.toFixed(4), "계절성 효과"]} />
                        <Bar dataKey="effect" fill="#722ed1" radius={[4, 4, 0, 0]} name="요일 효과" />
                      </BarChart>
                    </ResponsiveContainer>
                  </Card>
                ),
              },
              {
                key: "table",
                label: "예측 데이터 표",
                children: (
                  <Table
                    dataSource={forecast?.forecast ?? []}
                    rowKey="date"
                    pagination={{ pageSize: 15 }}
                    columns={[
                      { title: "날짜", dataIndex: "date", key: "date" },
                      { title: "예측 수요", dataIndex: "predicted_qty", key: "predicted_qty", render: (v: number) => v.toFixed(2) },
                      { title: "하한", dataIndex: "lower_bound", key: "lower_bound", render: (v: number) => v.toFixed(2) },
                      { title: "상한", dataIndex: "upper_bound", key: "upper_bound", render: (v: number) => v.toFixed(2) },
                    ]}
                  />
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}

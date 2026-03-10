import { useQuery } from "@tanstack/react-query";
import { Row, Col, Card, Statistic, Alert, Table, Tag, Segmented, Spin } from "antd";
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  WarningOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useState } from "react";
import {
  getKpi,
  getRevenueTrend,
  getTopProducts,
  getCustomerStats,
  getLowStockAlerts,
  getOrderStatusSummary,
} from "../../api/dashboard";

const GRADE_COLORS: Record<string, string> = { VIP: "#f5222d", 단골: "#fa8c16", 일반: "#52c41a" };
const STATUS_COLORS: Record<string, string> = {
  접수: "#1677ff", 준비중: "#fa8c16", 배송중: "#722ed1", 완료: "#52c41a", 취소: "#d9d9d9",
};
const CHART_COLORS = ["#52c41a", "#1677ff", "#fa8c16", "#722ed1", "#f5222d", "#13c2c2"];

function fmtMoney(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}백만원`;
  if (v >= 10_000) return `${Math.round(v / 10_000)}만원`;
  return `${v.toLocaleString()}원`;
}

export default function DashboardPage() {
  const [trendDays, setTrendDays] = useState<number>(30);

  const { data: kpi, isLoading: kpiLoading } = useQuery({ queryKey: ["kpi"], queryFn: getKpi });
  const { data: trend } = useQuery({
    queryKey: ["revenue-trend", trendDays],
    queryFn: () => getRevenueTrend(trendDays),
  });
  const { data: topProducts } = useQuery({
    queryKey: ["top-products", trendDays],
    queryFn: () => getTopProducts(trendDays),
  });
  const { data: customerStats } = useQuery({ queryKey: ["customer-stats"], queryFn: getCustomerStats });
  const { data: lowStock } = useQuery({ queryKey: ["low-stock-alerts"], queryFn: getLowStockAlerts });
  const { data: orderSummary } = useQuery({ queryKey: ["order-status-summary"], queryFn: getOrderStatusSummary });

  if (kpiLoading) return <Spin size="large" style={{ display: "block", margin: "80px auto" }} />;

  const revChange = kpi?.revenue_change_pct ?? 0;

  return (
    <div>
      {/* 재고 부족 알림 */}
      {Array.isArray(lowStock) && lowStock.length > 0 && (
        <Alert
          type="warning"
          icon={<WarningOutlined />}
          showIcon
          message={`재고 부족 알림: ${lowStock.map((p: { name: string }) => p.name).join(", ")} (${lowStock.length}개 상품)`}
          style={{ marginBottom: 16 }}
        />
      )}

      {/* KPI 카드 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="이번 달 매출"
              value={kpi?.this_month_revenue ?? 0}
              formatter={(v) => fmtMoney(Number(v))}
              prefix={revChange >= 0 ? <ArrowUpOutlined style={{ color: "#52c41a" }} /> : <ArrowDownOutlined style={{ color: "#f5222d" }} />}
              valueStyle={{ color: revChange >= 0 ? "#52c41a" : "#f5222d" }}
            />
            <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
              전월 대비 {revChange >= 0 ? "+" : ""}{revChange}%
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="이번 달 주문"
              value={kpi?.this_month_orders ?? 0}
              suffix="건"
              prefix={<ShoppingCartOutlined style={{ color: "#1677ff" }} />}
              valueStyle={{ color: "#1677ff" }}
            />
            <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
              처리 대기 {kpi?.pending_orders ?? 0}건
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="전체 고객"
              value={kpi?.total_customers ?? 0}
              suffix="명"
              prefix={<TeamOutlined style={{ color: "#722ed1" }} />}
              valueStyle={{ color: "#722ed1" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="상품 수 / 재고 부족"
              value={kpi?.total_products ?? 0}
              suffix={<span>종 / <span style={{ color: "#f5222d" }}>{kpi?.low_stock_count ?? 0}건</span></span>}
              prefix={<AppstoreOutlined style={{ color: "#fa8c16" }} />}
              valueStyle={{ color: "#fa8c16" }}
            />
          </Card>
        </Col>
      </Row>

      {/* 매출 트렌드 + 주문 상태 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={16}>
          <Card
            title="매출 트렌드"
            extra={
              <Segmented
                size="small"
                options={[
                  { label: "7일", value: 7 },
                  { label: "30일", value: 30 },
                  { label: "90일", value: 90 },
                ]}
                value={trendDays}
                onChange={(v) => setTrendDays(Number(v))}
              />
            }
          >
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trend ?? []}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#52c41a" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#52c41a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: number) => [`${v.toLocaleString()}원`, "매출"]} />
                <Area type="monotone" dataKey="revenue" stroke="#52c41a" fill="url(#colorRevenue)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="주문 상태 현황" style={{ height: "100%" }}>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={orderSummary ?? []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {(orderSummary ?? []).map((entry: { status: string }, i: number) => (
                    <Cell key={i} fill={STATUS_COLORS[entry.status] ?? CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </Col>
      </Row>

      {/* 상품별 매출 순위 + 고객 등급 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card title={`상품별 매출 순위 (최근 ${trendDays}일)`}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topProducts ?? []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis dataKey="product_name" type="category" tick={{ fontSize: 12 }} width={70} />
                <Tooltip formatter={(v: number) => [`${v.toLocaleString()}원`, "매출"]} />
                <Bar dataKey="total_revenue" fill="#52c41a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="고객 등급 분포">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={customerStats?.by_grade ?? []}
                  dataKey="count"
                  nameKey="grade"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                >
                  {(customerStats?.by_grade ?? []).map((entry: { grade: string }, i: number) => (
                    <Cell key={i} fill={GRADE_COLORS[entry.grade] ?? CHART_COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          {/* 재고 부족 목록 */}
          {Array.isArray(lowStock) && lowStock.length > 0 && (
            <Card title="재고 부족 상품" style={{ marginTop: 16 }} size="small">
              <Table
                size="small"
                pagination={false}
                dataSource={lowStock}
                rowKey="id"
                columns={[
                  { title: "상품", dataIndex: "name", key: "name" },
                  {
                    title: "재고",
                    key: "stock",
                    render: (_, r: { stock: number; min_stock_alert: number; unit: string }) => (
                      <Tag color={r.stock === 0 ? "red" : "orange"}>
                        {r.stock} {r.unit}
                      </Tag>
                    ),
                  },
                ]}
              />
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
}

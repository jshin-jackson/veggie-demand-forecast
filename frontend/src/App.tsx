import { Routes, Route, NavLink, useLocation } from "react-router-dom";
import { Layout, Menu, Typography, Badge } from "antd";
import {
  ShoppingCartOutlined,
  TeamOutlined,
  LineChartOutlined,
  DashboardOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { getLowStockAlerts } from "./api/dashboard";

import SalesPage from "./pages/Sales/SalesPage";
import CustomersPage from "./pages/Customers/CustomersPage";
import ForecastPage from "./pages/Forecast/ForecastPage";
import DashboardPage from "./pages/Dashboard/DashboardPage";

const { Header, Sider, Content } = Layout;

export default function App() {
  const location = useLocation();

  const { data: alerts } = useQuery({
    queryKey: ["low-stock-alerts"],
    queryFn: getLowStockAlerts,
    refetchInterval: 60_000,
  });
  const lowStockCount = Array.isArray(alerts) ? alerts.length : 0;

  const selectedKey = location.pathname.split("/")[1] || "dashboard";

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider width={220} theme="dark" style={{ position: "fixed", height: "100vh", left: 0, zIndex: 100 }}>
        <div style={{ padding: "20px 16px 12px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <Typography.Text style={{ color: "#52c41a", fontWeight: 700, fontSize: 18 }}>
            🥬 야채 직거래
          </Typography.Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          style={{ marginTop: 8 }}
          items={[
            {
              key: "dashboard",
              icon: <DashboardOutlined />,
              label: (
                <NavLink to="/dashboard">
                  모니터링
                  {lowStockCount > 0 && (
                    <Badge count={lowStockCount} size="small" style={{ marginLeft: 8 }} />
                  )}
                </NavLink>
              ),
            },
            {
              key: "sales",
              icon: <ShoppingCartOutlined />,
              label: <NavLink to="/sales">판매</NavLink>,
            },
            {
              key: "customers",
              icon: <TeamOutlined />,
              label: <NavLink to="/customers">고객 관리</NavLink>,
            },
            {
              key: "forecast",
              icon: <LineChartOutlined />,
              label: <NavLink to="/forecast">수요예측</NavLink>,
            },
          ]}
        />
      </Sider>

      <Layout style={{ marginLeft: 220 }}>
        <Header
          style={{
            background: "#fff",
            padding: "0 24px",
            borderBottom: "1px solid #f0f0f0",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Typography.Text style={{ fontSize: 16, fontWeight: 600, color: "#333" }}>
            {{
              dashboard: "모니터링 대시보드",
              sales: "판매 관리",
              customers: "고객 관리",
              forecast: "수요 예측",
            }[selectedKey] ?? "야채 직거래 판매"}
          </Typography.Text>
        </Header>

        <Content style={{ padding: 24, background: "#f5f5f5", minHeight: "calc(100vh - 64px)" }}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/sales/*" element={<SalesPage />} />
            <Route path="/customers/*" element={<CustomersPage />} />
            <Route path="/forecast" element={<ForecastPage />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

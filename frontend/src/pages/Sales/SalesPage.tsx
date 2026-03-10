import { Routes, Route, NavLink, useLocation } from "react-router-dom";
import { Tabs } from "antd";
import ProductsTab from "./ProductsTab";
import OrdersTab from "./OrdersTab";
import NewOrderTab from "./NewOrderTab";

export default function SalesPage() {
  const location = useLocation();
  const tab = location.pathname.includes("new-order")
    ? "new-order"
    : location.pathname.includes("orders")
    ? "orders"
    : "products";

  return (
    <div>
      <Tabs
        activeKey={tab}
        items={[
          { key: "products", label: <NavLink to="/sales">상품 관리</NavLink> },
          { key: "orders", label: <NavLink to="/sales/orders">주문 현황</NavLink> },
          { key: "new-order", label: <NavLink to="/sales/new-order">새 주문</NavLink> },
        ]}
      />
      <Routes>
        <Route index element={<ProductsTab />} />
        <Route path="orders" element={<OrdersTab />} />
        <Route path="new-order" element={<NewOrderTab />} />
      </Routes>
    </div>
  );
}

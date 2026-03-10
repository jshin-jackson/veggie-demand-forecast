import client from "./client";

export const getKpi = () => client.get("/dashboard/kpi").then((r) => r.data);
export const getRevenueTrend = (days = 30) =>
  client.get("/dashboard/revenue-trend", { params: { days } }).then((r) => r.data);
export const getTopProducts = (days = 30) =>
  client.get("/dashboard/top-products", { params: { days } }).then((r) => r.data);
export const getCustomerStats = () =>
  client.get("/dashboard/customer-stats").then((r) => r.data);
export const getLowStockAlerts = () =>
  client.get("/dashboard/low-stock-alerts").then((r) => r.data);
export const getOrderStatusSummary = () =>
  client.get("/dashboard/order-status-summary").then((r) => r.data);

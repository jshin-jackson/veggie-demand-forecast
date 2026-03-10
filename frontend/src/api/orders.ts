import client from "./client";

export interface OrderItem {
  id: number;
  product_id: number;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Order {
  id: number;
  customer_id: number;
  customer_name: string;
  status: string;
  total_amount: number;
  delivery_address?: string;
  note?: string;
  ordered_at: string;
  items: OrderItem[];
}

export interface CreateOrderPayload {
  customer_id: number;
  items: { product_id: number; quantity: number }[];
  delivery_address?: string;
  note?: string;
}

export const getOrders = (params?: Record<string, unknown>) =>
  client.get<{ total: number; items: Order[] }>("/orders", { params }).then((r) => r.data);

export const getOrder = (id: number) =>
  client.get<Order>(`/orders/${id}`).then((r) => r.data);

export const createOrder = (data: CreateOrderPayload) =>
  client.post<Order>("/orders", data).then((r) => r.data);

export const updateOrderStatus = (id: number, status: string) =>
  client.patch(`/orders/${id}/status`, { status }).then((r) => r.data);

export const ORDER_STATUSES = ["접수", "준비중", "배송중", "완료", "취소"] as const;

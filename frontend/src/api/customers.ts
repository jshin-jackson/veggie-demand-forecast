import client from "./client";

export interface Customer {
  id: number;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  grade: string;
  total_purchase_amount: number;
  purchase_count: number;
  note?: string;
  created_at?: string;
}

export const getCustomers = (params?: Record<string, unknown>) =>
  client.get<{ total: number; items: Customer[] }>("/customers", { params }).then((r) => r.data);

export const getCustomer = (id: number) =>
  client.get<Customer>(`/customers/${id}`).then((r) => r.data);

export const createCustomer = (data: Partial<Customer>) =>
  client.post<Customer>("/customers", data).then((r) => r.data);

export const updateCustomer = (id: number, data: Partial<Customer>) =>
  client.put<Customer>(`/customers/${id}`, data).then((r) => r.data);

export const deleteCustomer = (id: number) =>
  client.delete(`/customers/${id}`);

export const getCustomerOrders = (id: number) =>
  client.get(`/customers/${id}/orders`).then((r) => r.data);

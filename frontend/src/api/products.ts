import client from "./client";

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  unit: string;
  season?: string;
  description?: string;
  min_stock_alert: number;
}

export const getProducts = (params?: Record<string, unknown>) =>
  client.get<{ total: number; items: Product[] }>("/products", { params }).then((r) => r.data);

export const getProduct = (id: number) =>
  client.get<Product>(`/products/${id}`).then((r) => r.data);

export const createProduct = (data: Partial<Product>) =>
  client.post<Product>("/products", data).then((r) => r.data);

export const updateProduct = (id: number, data: Partial<Product>) =>
  client.put<Product>(`/products/${id}`, data).then((r) => r.data);

export const deleteProduct = (id: number) =>
  client.delete(`/products/${id}`);

export const getCategories = () =>
  client.get<string[]>("/products/meta/categories").then((r) => r.data);

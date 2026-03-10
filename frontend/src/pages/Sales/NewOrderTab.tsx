import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Form, Select, Button, Table, InputNumber, Space,
  Card, Statistic, message, Typography, Empty
} from "antd";
import { PlusOutlined, DeleteOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { getProducts, Product } from "../../api/products";
import { getCustomers } from "../../api/customers";
import { createOrder } from "../../api/orders";
import { useNavigate } from "react-router-dom";

interface CartItem {
  product_id: number;
  product_name: string;
  price: number;
  unit: string;
  quantity: number;
}

export default function NewOrderTab() {
  const [form] = Form.useForm();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<number | null>(null);
  const [qty, setQty] = useState<number>(1);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: products } = useQuery({ queryKey: ["products"], queryFn: () => getProducts() });
  const { data: customers } = useQuery({ queryKey: ["customers"], queryFn: () => getCustomers() });

  const createMut = useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      message.success("주문이 접수되었습니다");
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["kpi"] });
      navigate("/sales/orders");
    },
  });

  const addToCart = () => {
    if (!selectedProduct) return;
    const product = products?.items.find((p) => p.id === selectedProduct);
    if (!product) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === selectedProduct);
      if (existing) return prev.map((i) => i.product_id === selectedProduct ? { ...i, quantity: i.quantity + qty } : i);
      return [...prev, { product_id: product.id, product_name: product.name, price: product.price, unit: product.unit, quantity: qty }];
    });
    setSelectedProduct(null);
    setQty(1);
  };

  const removeFromCart = (id: number) => setCart((prev) => prev.filter((i) => i.product_id !== id));

  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  const handleSubmit = (values: { customer_id: number; delivery_address?: string; note?: string }) => {
    if (cart.length === 0) { message.warning("상품을 추가해주세요"); return; }
    createMut.mutate({
      customer_id: values.customer_id,
      items: cart.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      delivery_address: values.delivery_address,
      note: values.note,
    });
  };

  return (
    <div style={{ maxWidth: 800 }}>
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Card title="고객 선택" style={{ marginBottom: 16 }}>
          <Form.Item name="customer_id" label="고객" rules={[{ required: true, message: "고객을 선택해주세요" }]}>
            <Select
              showSearch
              placeholder="고객 검색..."
              optionFilterProp="label"
              options={(customers?.items ?? []).map((c) => ({
                label: `${c.name} (${c.phone ?? ""}) - ${c.grade}`,
                value: c.id,
              }))}
            />
          </Form.Item>
          <Form.Item name="delivery_address" label="배송 주소">
            <Select
              showSearch
              placeholder="고객 선택 시 자동 입력"
              allowClear
              options={(customers?.items ?? []).map((c) => ({ label: c.address, value: c.address }))}
            />
          </Form.Item>
        </Card>

        <Card title="상품 추가" style={{ marginBottom: 16 }}>
          <Space style={{ marginBottom: 12 }} wrap>
            <Select
              showSearch
              placeholder="상품 선택..."
              style={{ width: 280 }}
              value={selectedProduct}
              onChange={setSelectedProduct}
              optionFilterProp="label"
              options={(products?.items ?? []).map((p: Product) => ({
                label: `${p.name} (${p.price.toLocaleString()}원/${p.unit}) - 재고: ${p.stock}`,
                value: p.id,
              }))}
            />
            <InputNumber
              min={0.1}
              step={0.5}
              value={qty}
              onChange={(v) => setQty(v ?? 1)}
              style={{ width: 100 }}
            />
            <Button icon={<PlusOutlined />} onClick={addToCart} disabled={!selectedProduct}>
              추가
            </Button>
          </Space>

          {cart.length === 0 ? (
            <Empty description="상품을 추가해주세요" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <Table
              size="small"
              dataSource={cart}
              rowKey="product_id"
              pagination={false}
              columns={[
                { title: "상품명", dataIndex: "product_name" },
                {
                  title: "수량",
                  render: (_, r: CartItem) => (
                    <InputNumber
                      min={0.1} step={0.5} value={r.quantity}
                      onChange={(v) => setCart((prev) => prev.map((i) => i.product_id === r.product_id ? { ...i, quantity: v ?? 0.1 } : i))}
                      style={{ width: 80 }}
                    />
                  ),
                },
                { title: "단가", dataIndex: "price", render: (v: number, r: CartItem) => `${v.toLocaleString()}원/${r.unit}` },
                { title: "소계", render: (_: unknown, r: CartItem) => `${(r.price * r.quantity).toLocaleString()}원` },
                {
                  title: "", render: (_: unknown, r: CartItem) => (
                    <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeFromCart(r.product_id)} />
                  ),
                },
              ]}
              summary={() => (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={3}>
                    <Typography.Text strong>합계</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3}>
                    <Typography.Text strong type="danger">{total.toLocaleString()}원</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} />
                </Table.Summary.Row>
              )}
            />
          )}
        </Card>

        <Card style={{ marginBottom: 16 }}>
          <Statistic title="주문 총액" value={total} formatter={(v) => `${Number(v).toLocaleString()}원`} valueStyle={{ color: "#52c41a", fontSize: 28 }} prefix={<ShoppingCartOutlined />} />
        </Card>

        <Form.Item name="note" label="메모">
          <Select placeholder="특이사항 없음" allowClear options={["부재 시 문앞 배치", "새벽 배송 요청", "파손 주의"].map((v) => ({ label: v, value: v }))} />
        </Form.Item>

        <Button type="primary" size="large" htmlType="submit" loading={createMut.isPending} block>
          주문 접수
        </Button>
      </Form>
    </div>
  );
}

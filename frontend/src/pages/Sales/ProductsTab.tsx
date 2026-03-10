import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Table, Button, Tag, Modal, Form, Input, InputNumber,
  Select, Space, Popconfirm, message, Badge
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import { getProducts, createProduct, updateProduct, deleteProduct, getCategories, Product } from "../../api/products";

const SEASONS = ["봄", "여름", "가을", "겨울", "봄/여름", "여름/가을", "가을/겨울", "겨울/봄", "봄/가을", "사계절"];
const UNITS = ["kg", "g", "개", "단", "포기", "묶음", "박스"];

export default function ProductsTab() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form] = Form.useForm();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ["products"], queryFn: () => getProducts() });
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: getCategories });

  const createMut = useMutation({
    mutationFn: createProduct,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); setModalOpen(false); message.success("상품 등록 완료"); },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Product> }) => updateProduct(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); setModalOpen(false); message.success("상품 수정 완료"); },
  });
  const deleteMut = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products"] }); message.success("상품 삭제 완료"); },
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); form.setFieldsValue(p); setModalOpen(true); };
  const handleSubmit = (values: Partial<Product>) => {
    if (editing) updateMut.mutate({ id: editing.id, data: values });
    else createMut.mutate(values);
  };

  const columns = [
    { title: "상품명", dataIndex: "name", key: "name", sorter: (a: Product, b: Product) => a.name.localeCompare(b.name) },
    { title: "카테고리", dataIndex: "category", key: "category", render: (v: string) => <Tag color="green">{v}</Tag> },
    { title: "가격", dataIndex: "price", key: "price", render: (v: number, r: Product) => `${v.toLocaleString()}원/${r.unit}`, sorter: (a: Product, b: Product) => a.price - b.price },
    {
      title: "재고", dataIndex: "stock", key: "stock",
      render: (v: number, r: Product) => (
        <Badge
          status={v <= 0 ? "error" : v <= r.min_stock_alert ? "warning" : "success"}
          text={`${v} ${r.unit}`}
        />
      ),
      sorter: (a: Product, b: Product) => a.stock - b.stock,
    },
    { title: "계절", dataIndex: "season", key: "season" },
    {
      title: "작업", key: "actions",
      render: (_: unknown, r: Product) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>수정</Button>
          <Popconfirm title="삭제하시겠습니까?" onConfirm={() => deleteMut.mutate(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />}>삭제</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <div style={{ marginBottom: 12, display: "flex", justifyContent: "flex-end" }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>상품 등록</Button>
      </div>

      <Table
        columns={columns}
        dataSource={data?.items ?? []}
        rowKey="id"
        loading={isLoading}
        pagination={{ pageSize: 20, showTotal: (t) => `총 ${t}개` }}
      />

      <Modal
        open={modalOpen}
        title={editing ? "상품 수정" : "상품 등록"}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMut.isPending || updateMut.isPending}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="상품명" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="category" label="카테고리" rules={[{ required: true }]}>
            <Select options={(categories ?? []).map((c: string) => ({ label: c, value: c }))} allowClear showSearch />
          </Form.Item>
          <Form.Item name="price" label="가격 (원)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: "100%" }} addonAfter="원" />
          </Form.Item>
          <Form.Item name="stock" label="현재 재고">
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="unit" label="단위">
            <Select options={UNITS.map((u) => ({ label: u, value: u }))} />
          </Form.Item>
          <Form.Item name="season" label="수확 계절">
            <Select options={SEASONS.map((s) => ({ label: s, value: s }))} allowClear />
          </Form.Item>
          <Form.Item name="min_stock_alert" label="재고 알림 기준">
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="description" label="설명">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

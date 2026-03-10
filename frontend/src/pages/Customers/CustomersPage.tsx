import { useState } from "react";
import type { ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Table, Button, Tag, Modal, Form, Input, Select,
  Space, Popconfirm, message, Drawer, Descriptions,
  Statistic, Row, Col, Timeline, Badge
} from "antd";
import {
  PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined, CrownOutlined
} from "@ant-design/icons";
import {
  getCustomers, createCustomer, updateCustomer, deleteCustomer,
  getCustomerOrders, Customer
} from "../../api/customers";
import dayjs from "dayjs";

const GRADE_COLORS: Record<string, string> = { VIP: "red", 단골: "orange", 일반: "green" };
const GRADE_ICONS: Record<string, ReactNode> = { VIP: <CrownOutlined />, 단골: "⭐", 일반: "" };

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string | undefined>();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [form] = Form.useForm();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["customers", gradeFilter, search],
    queryFn: () => getCustomers({ grade: gradeFilter, search: search || undefined }),
  });

  const { data: customerOrders } = useQuery({
    queryKey: ["customer-orders", detailId],
    queryFn: () => getCustomerOrders(detailId!),
    enabled: !!detailId,
  });

  const detailCustomer = data?.items.find((c) => c.id === detailId);

  const createMut = useMutation({
    mutationFn: createCustomer,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); setModalOpen(false); message.success("고객 등록 완료"); },
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Customer> }) => updateCustomer(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); setModalOpen(false); message.success("고객 정보 수정 완료"); },
  });
  const deleteMut = useMutation({
    mutationFn: deleteCustomer,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); message.success("고객 삭제 완료"); },
  });

  const openCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const openEdit = (c: Customer) => { setEditing(c); form.setFieldsValue(c); setModalOpen(true); };
  const handleSubmit = (values: Partial<Customer>) => {
    if (editing) updateMut.mutate({ id: editing.id, data: values });
    else createMut.mutate(values);
  };

  const columns = [
    { title: "이름", dataIndex: "name", key: "name", sorter: (a: Customer, b: Customer) => a.name.localeCompare(b.name) },
    { title: "연락처", dataIndex: "phone", key: "phone" },
    { title: "이메일", dataIndex: "email", key: "email" },
    {
      title: "등급", dataIndex: "grade", key: "grade",
      render: (v: string) => <Tag color={GRADE_COLORS[v]} icon={GRADE_ICONS[v]}>{v}</Tag>,
    },
    {
      title: "누적 구매",
      dataIndex: "total_purchase_amount",
      key: "total_purchase_amount",
      render: (v: number) => `${v.toLocaleString()}원`,
      sorter: (a: Customer, b: Customer) => a.total_purchase_amount - b.total_purchase_amount,
    },
    { title: "주문 수", dataIndex: "purchase_count", key: "purchase_count", render: (v: number) => `${v}회` },
    {
      title: "작업", key: "actions",
      render: (_: unknown, r: Customer) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setDetailId(r.id)}>이력</Button>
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
      <Space style={{ marginBottom: 12 }} wrap>
        <Input.Search
          placeholder="이름 또는 전화번호 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 240 }}
          allowClear
        />
        <Select
          placeholder="등급 필터"
          allowClear
          style={{ width: 120 }}
          options={["VIP", "단골", "일반"].map((g) => ({ label: g, value: g }))}
          onChange={setGradeFilter}
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>고객 등록</Button>
      </Space>

      <Table
        columns={columns}
        dataSource={data?.items ?? []}
        rowKey="id"
        loading={isLoading}
        pagination={{ pageSize: 20, showTotal: (t) => `총 ${t}명` }}
      />

      {/* 등록/수정 Modal */}
      <Modal
        open={modalOpen}
        title={editing ? "고객 정보 수정" : "고객 등록"}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMut.isPending || updateMut.isPending}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="이름" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label="연락처"><Input placeholder="010-0000-0000" /></Form.Item>
          <Form.Item name="email" label="이메일"><Input type="email" /></Form.Item>
          <Form.Item name="address" label="주소"><Input /></Form.Item>
          <Form.Item name="grade" label="등급" initialValue="일반">
            <Select options={["일반", "단골", "VIP"].map((g) => ({ label: g, value: g }))} />
          </Form.Item>
          <Form.Item name="note" label="메모"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      {/* 구매 이력 Drawer */}
      <Drawer
        open={!!detailId}
        onClose={() => setDetailId(null)}
        title={detailCustomer ? `${detailCustomer.name} 고객 이력` : "구매 이력"}
        width={520}
      >
        {detailCustomer && (
          <>
            <Row gutter={16} style={{ marginBottom: 20 }}>
              <Col span={8}>
                <Statistic title="누적 구매" value={detailCustomer.total_purchase_amount} formatter={(v) => `${Number(v).toLocaleString()}원`} />
              </Col>
              <Col span={8}>
                <Statistic title="주문 횟수" value={detailCustomer.purchase_count} suffix="회" />
              </Col>
              <Col span={8}>
                <Statistic title="등급" value={detailCustomer.grade} valueStyle={{ color: GRADE_COLORS[detailCustomer.grade] }} />
              </Col>
            </Row>
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 20 }}>
              <Descriptions.Item label="연락처">{detailCustomer.phone}</Descriptions.Item>
              <Descriptions.Item label="이메일">{detailCustomer.email}</Descriptions.Item>
              <Descriptions.Item label="주소">{detailCustomer.address}</Descriptions.Item>
            </Descriptions>

            <div style={{ fontWeight: 600, marginBottom: 12 }}>주문 이력</div>
            {Array.isArray(customerOrders) && customerOrders.length > 0 ? (
              <Timeline
                items={customerOrders.map((o: {
                  id: number; ordered_at: string; status: string;
                  total_amount: number; items: { product_name: string; quantity: number }[]
                }) => ({
                  color: o.status === "완료" ? "green" : o.status === "취소" ? "red" : "blue",
                  children: (
                    <div>
                      <div style={{ fontWeight: 500 }}>
                        주문 #{o.id} &nbsp;
                        <Badge
                          color={o.status === "완료" ? "green" : o.status === "취소" ? "red" : "blue"}
                          text={o.status}
                        />
                      </div>
                      <div style={{ fontSize: 12, color: "#888" }}>{dayjs(o.ordered_at).format("YYYY-MM-DD")}</div>
                      <div style={{ fontSize: 12 }}>
                        {o.items.map((i: { product_name: string; quantity: number }) => `${i.product_name} ${i.quantity}`).join(", ")}
                      </div>
                      <div style={{ fontWeight: 600, color: "#52c41a" }}>{o.total_amount.toLocaleString()}원</div>
                    </div>
                  ),
                }))}
              />
            ) : (
              <div style={{ color: "#888" }}>주문 이력이 없습니다</div>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}

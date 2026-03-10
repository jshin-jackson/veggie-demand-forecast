import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table, Tag, Select, Space, Button, Drawer, Descriptions, message, Input } from "antd";
import { EyeOutlined } from "@ant-design/icons";
import { getOrders, updateOrderStatus, Order } from "../../api/orders";
import dayjs from "dayjs";

const STATUS_COLORS: Record<string, string> = {
  접수: "blue", 준비중: "orange", 배송중: "purple", 완료: "green", 취소: "default",
};
const STATUS_FLOW: Record<string, string | null> = {
  접수: "준비중", 준비중: "배송중", 배송중: "완료", 완료: null, 취소: null,
};

export default function OrdersTab() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["orders", statusFilter],
    queryFn: () => getOrders(statusFilter ? { status: statusFilter } : {}),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => updateOrderStatus(id, status),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["kpi"] });
      setSelected(updated as Order);
      message.success("주문 상태 변경 완료");
    },
  });

  const filtered = (data?.items ?? []).filter((o) =>
    !search || o.customer_name.includes(search) || String(o.id).includes(search)
  );

  const columns = [
    { title: "주문 #", dataIndex: "id", key: "id", width: 80 },
    { title: "고객명", dataIndex: "customer_name", key: "customer_name" },
    {
      title: "상태", dataIndex: "status", key: "status",
      render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag>,
      filters: ["접수", "준비중", "배송중", "완료", "취소"].map((s) => ({ text: s, value: s })),
    },
    { title: "금액", dataIndex: "total_amount", key: "total_amount", render: (v: number) => `${v.toLocaleString()}원`, sorter: (a: Order, b: Order) => a.total_amount - b.total_amount },
    { title: "주문일", dataIndex: "ordered_at", key: "ordered_at", render: (v: string) => dayjs(v).format("YYYY-MM-DD HH:mm") },
    {
      title: "작업", key: "actions",
      render: (_: unknown, r: Order) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setSelected(r)}>상세</Button>
          {STATUS_FLOW[r.status] && (
            <Button
              size="small" type="primary"
              onClick={() => statusMut.mutate({ id: r.id, status: STATUS_FLOW[r.status]! })}
              loading={statusMut.isPending}
            >
              {STATUS_FLOW[r.status]}으로
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Input.Search
          placeholder="고객명 또는 주문번호"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 220 }}
        />
        <Select
          placeholder="상태 필터"
          allowClear
          style={{ width: 120 }}
          options={["접수", "준비중", "배송중", "완료", "취소"].map((s) => ({ label: s, value: s }))}
          onChange={setStatusFilter}
        />
      </Space>

      <Table
        columns={columns}
        dataSource={filtered}
        rowKey="id"
        loading={isLoading}
        pagination={{ pageSize: 20, showTotal: (t) => `총 ${t}건` }}
      />

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={`주문 #${selected?.id} 상세`}
        width={480}
      >
        {selected && (
          <>
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="고객">{selected.customer_name}</Descriptions.Item>
              <Descriptions.Item label="상태">
                <Tag color={STATUS_COLORS[selected.status]}>{selected.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="배송 주소">{selected.delivery_address}</Descriptions.Item>
              <Descriptions.Item label="주문일">{dayjs(selected.ordered_at).format("YYYY-MM-DD HH:mm")}</Descriptions.Item>
              <Descriptions.Item label="총액">{selected.total_amount.toLocaleString()}원</Descriptions.Item>
            </Descriptions>

            <Table
              size="small"
              dataSource={selected.items}
              rowKey="id"
              pagination={false}
              columns={[
                { title: "상품", dataIndex: "product_name" },
                { title: "수량", render: (_: unknown, r: { quantity: number; unit: string }) => `${r.quantity} ${r.unit}` },
                { title: "단가", dataIndex: "unit_price", render: (v: number) => `${v.toLocaleString()}원` },
                { title: "소계", dataIndex: "subtotal", render: (v: number) => `${v.toLocaleString()}원` },
              ]}
            />

            {STATUS_FLOW[selected.status] && (
              <Button
                type="primary"
                style={{ marginTop: 16, width: "100%" }}
                onClick={() => statusMut.mutate({ id: selected.id, status: STATUS_FLOW[selected.status]! })}
                loading={statusMut.isPending}
              >
                {STATUS_FLOW[selected.status]}으로 변경
              </Button>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}

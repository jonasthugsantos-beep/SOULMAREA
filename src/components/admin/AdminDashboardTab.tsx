import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBRL, formatFirestoreDate, ORDER_STATUS_LABELS } from '../../lib/formatters';
import type { Order, Product } from '../../types';

export function AdminDashboardTab({
  orders,
  products,
}: {
  orders: Order[];
  products: Product[];
}) {
  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenue = validOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const pending = orders.filter((o) => o.status === 'pending').length;
    const paid = orders.filter(
      (o) => o.paymentStatus === 'paid' || o.status === 'paid'
    ).length;
    const shipped = orders.filter((o) => o.status === 'shipped').length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const lowStock = products.filter((p) => (p.stock || 0) <= 5);

    return {
      revenue,
      totalOrders: orders.length,
      pending,
      paid,
      shipped,
      delivered,
      totalProducts: products.length,
      lowStock,
    };
  }, [orders, products]);

  const chartData = useMemo(() => {
    const byDate = new Map<string, { date: string; faturamento: number; pedidos: number }>();
    orders.forEach((o) => {
      if (o.status === 'cancelled') return;
      const dateStr = formatFirestoreDate(o.createdAt);
      const curr = byDate.get(dateStr) || { date: dateStr, faturamento: 0, pedidos: 0 };
      curr.faturamento += o.total || 0;
      curr.pedidos += 1;
      byDate.set(dateStr, curr);
    });
    return Array.from(byDate.values()).slice(-10);
  }, [orders]);

  const topProducts = useMemo(
    () =>
      [...products]
        .filter((p) => (p.salesCount || 0) > 0)
        .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
        .slice(0, 5),
    [products]
  );

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-black/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Faturamento</p>
          <p className="text-2xl font-semibold tabular-nums mt-1">{formatBRL(stats.revenue)}</p>
        </div>
        <div className="bg-white border border-black/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">
            Pedidos Recebidos
          </p>
          <p className="text-2xl font-semibold tabular-nums mt-1">{stats.totalOrders}</p>
          <p className="text-xs text-[#5C6168] mt-1 tabular-nums">
            Pendentes: {stats.pending} · Pagos: {stats.paid}
          </p>
        </div>
        <div className="bg-white border border-black/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Logística</p>
          <p className="text-2xl font-semibold tabular-nums mt-1">
            {stats.shipped} enviados
          </p>
          <p className="text-xs text-[#5C6168] mt-1 tabular-nums">
            Entregues: {stats.delivered}
          </p>
        </div>
        <div className="bg-white border border-black/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Catálogo</p>
          <p className="text-2xl font-semibold tabular-nums mt-1">
            {stats.totalProducts} peças
          </p>
          <p className="text-xs text-[#D93879] mt-1 tabular-nums">
            Estoque baixo: {stats.lowStock.length}
          </p>
        </div>
      </div>

      {/* Sales Chart */}
      <div className="bg-white border border-black/10 p-6">
        <h3 className="font-display text-2xl mb-4">Vendas por Período</h3>
        {chartData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-[#5C6168] bg-[#FAF8F5] border border-dashed border-black/15">
            O gráfico será alimentado automaticamente conforme os primeiros pedidos forem registrados.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.08)" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [formatBRL(Number(value) || 0), 'Faturamento']}
                />
                <Bar dataKey="faturamento" fill="#009BA8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="bg-white border border-black/10 p-6">
          <h3 className="font-display text-2xl mb-4">Produtos Mais Vendidos</h3>
          {topProducts.length === 0 ? (
            <p className="text-sm text-[#5C6168]">Nenhuma venda contabilizada ainda.</p>
          ) : (
            <div className="divide-y divide-black/10">
              {topProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-[#5C6168]">{p.code}</p>
                  </div>
                  <span className="font-mono tabular-nums text-xs">
                    {p.salesCount} vendido(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white border border-black/10 p-6">
          <h3 className="font-display text-2xl mb-4">Alerta de Estoque Baixo</h3>
          {stats.lowStock.length === 0 ? (
            <p className="text-sm text-[#5C6168]">Todas as peças cadastradas estão com estoque acima de 5 unidades.</p>
          ) : (
            <div className="divide-y divide-black/10">
              {stats.lowStock.slice(0, 6).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-[#5C6168]">{p.code}</p>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-[#D93879] font-semibold">
                    {p.stock} un.
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white border border-black/10 p-6">
        <h3 className="font-display text-2xl mb-4">Últimos Pedidos</h3>
        {orders.length === 0 ? (
          <p className="text-sm text-[#5C6168]">Nenhum pedido registrado até o momento.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-black/10 text-[11px] uppercase tracking-wider text-[#5C6168]">
                  <th className="py-2.5 pr-4">Pedido</th>
                  <th className="py-2.5 pr-4">Cliente</th>
                  <th className="py-2.5 pr-4">Data</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {orders.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-mono text-xs">#{o.orderNumber}</td>
                    <td className="py-3 pr-4">{o.customerName}</td>
                    <td className="py-3 pr-4 text-xs text-[#5C6168]">
                      {formatFirestoreDate(o.createdAt)}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">
                      {formatBRL(o.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

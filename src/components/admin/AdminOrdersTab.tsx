import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  formatBRL,
  formatFirestoreDate,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../lib/formatters';
import { updateOrderAdmin } from '../../services/firestoreService';
import type { Order, OrderStatus, PaymentStatus } from '../../types';

export function AdminOrdersTab({
  orders,
  onReload,
}: {
  orders: Order[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [editStatus, setEditStatus] = useState<OrderStatus>('pending');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('pending');
  const [editTracking, setEditTracking] = useState('');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q) {
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  function openOrder(order: Order) {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditPaymentStatus(order.paymentStatus);
    setEditTracking(order.trackingCode || '');
    setEditNote('');
  }

  async function handleSaveOrder() {
    if (!selectedOrder) return;
    setSaving(true);
    try {
      await updateOrderAdmin(
        selectedOrder.id,
        {
          status: editStatus,
          paymentStatus: editPaymentStatus,
          trackingCode: editTracking,
          note: editNote || undefined,
        },
        selectedOrder
      );
      showToast(`Pedido #${selectedOrder.orderNumber} atualizado.`, 'success');
      await onReload();
      setSelectedOrder(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar pedido.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5C6168] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número, cliente ou e-mail..."
            className="w-full bg-white border border-black/15 pl-9 pr-3 py-2 text-sm focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-black/15 px-3 py-2 text-xs uppercase tracking-wider"
        >
          <option value="all">Todos os status</option>
          <option value="pending">Pendente</option>
          <option value="paid">Pago</option>
          <option value="preparing">Em separação</option>
          <option value="shipped">Enviado</option>
          <option value="delivered">Entregue</option>
          <option value="cancelled">Cancelado</option>
        </select>
      </div>

      <div className="bg-white border border-black/10 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-black/10 text-[11px] uppercase tracking-wider text-[#5C6168]">
              <th className="py-3 px-4">Pedido</th>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Data</th>
              <th className="py-3 px-4">Pagamento</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-[#FAF8F5]">
                <td className="py-3 px-4 font-mono text-xs font-medium">#{o.orderNumber}</td>
                <td className="py-3 px-4">
                  <p className="font-medium">{o.customerName}</p>
                  <p className="text-xs text-[#5C6168]">{o.customerWhatsapp}</p>
                </td>
                <td className="py-3 px-4 text-xs text-[#5C6168]">
                  {formatFirestoreDate(o.createdAt)}
                </td>
                <td className="py-3 px-4 text-xs">
                  {PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus}
                </td>
                <td className="py-3 px-4 text-xs">
                  {ORDER_STATUS_LABELS[o.status] || o.status}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatBRL(o.total)}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => openOrder(o)}
                    className="text-xs underline underline-offset-4 hover:text-[#009BA8]"
                  >
                    Gerenciar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div className="bg-white border border-black/15 p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between border-b border-black/10 pb-4">
            <div>
              <h3 className="font-display text-2xl">
                Pedido #{selectedOrder.orderNumber}
              </h3>
              <p className="text-xs text-[#5C6168]">
                {selectedOrder.customerName} · {selectedOrder.customerEmail} ·{' '}
                {selectedOrder.customerWhatsapp}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="text-xs underline"
            >
              Fechar
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#5C6168] mb-2">
                Endereço de Entrega
              </p>
              <p>
                {selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.number}
                {selectedOrder.shippingAddress.complement
                  ? ` — ${selectedOrder.shippingAddress.complement}`
                  : ''}
              </p>
              <p>
                {selectedOrder.shippingAddress.neighborhood} ·{' '}
                {selectedOrder.shippingAddress.city}/{selectedOrder.shippingAddress.state}
              </p>
              <p className="font-mono text-xs mt-1">
                CEP: {selectedOrder.shippingAddress.cep}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[#5C6168] mb-2">
                Itens ({selectedOrder.items.length})
              </p>
              <ul className="space-y-1.5">
                {selectedOrder.items.map((item, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.name} ({item.size} / {item.colorName})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-[#5C6168] mt-2">
                Meio: {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]} · Frete:{' '}
                {formatBRL(selectedOrder.shippingCost)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-black/10">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Status do Pedido
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                className="w-full border border-black/20 px-3 py-2 text-sm"
              >
                <option value="pending">Pendente</option>
                <option value="paid">Pago</option>
                <option value="preparing">Em separação</option>
                <option value="shipped">Enviado</option>
                <option value="delivered">Entregue</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Status do Pagamento
              </label>
              <select
                value={editPaymentStatus}
                onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full border border-black/20 px-3 py-2 text-sm"
              >
                <option value="pending">Aguardando pagamento</option>
                <option value="awaiting_confirmation">Aguardando confirmação</option>
                <option value="paid">Pago</option>
                <option value="failed">Falhou</option>
                <option value="refunded">Estornado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Código de Rastreio
              </label>
              <input
                type="text"
                value={editTracking}
                onChange={(e) => setEditTracking(e.target.value)}
                placeholder="Ex: BR123456789"
                className="w-full border border-black/20 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Observação no histórico
              </label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Opcional: nota interna ou de envio"
                className="w-full border border-black/20 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveOrder}
              className="px-6 py-2.5 bg-[#1F2328] text-white text-xs tracking-[0.2em] uppercase hover:bg-[#009BA8]"
            >
              {saving ? 'Salvando...' : 'Atualizar Pedido'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

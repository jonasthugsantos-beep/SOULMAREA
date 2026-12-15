import type { Order, StoreSettings } from '../types';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function generateId(prefix = 'sm'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function formatCep(cep: string): string {
  const digits = cep.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return digits;
}

export function sanitizeWhatsappNumber(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') ? digits : `55${digits}`;
}

export function buildWhatsAppOrderLink(
  whatsappNumber: string,
  order: Order
): string | null {
  const clean = sanitizeWhatsappNumber(whatsappNumber);
  if (!clean) return null;

  const lines: string[] = [
    `Olá SOUL MARÉA! Gostaria de acompanhar meu pedido #${order.orderNumber}.`,
    '',
    `Cliente: ${order.customerName}`,
    'Itens:',
    ...order.items.map(
      (item) =>
        `• ${item.quantity}x ${item.name} (${item.size} / ${item.colorName}) — ${formatBRL(item.unitPrice * item.quantity)}`
    ),
    '',
    `Subtotal: ${formatBRL(order.subtotal)}`,
  ];

  if (order.discount > 0) {
    lines.push(`Desconto: -${formatBRL(order.discount)}`);
  }
  lines.push(
    `Frete (${order.shippingMethod || 'A combinar'}): ${formatBRL(order.shippingCost)}`
  );
  lines.push(`Total do pedido: ${formatBRL(order.total)}`);

  return `https://wa.me/${clean}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppSupportLink(
  settings: StoreSettings | null,
  customMessage?: string
): string | null {
  const clean = sanitizeWhatsappNumber(settings?.whatsapp);
  if (!clean) return null;
  const msg =
    customMessage ||
    'Olá! Gostaria de atendimento da equipe SOUL MARÉA.';
  return `https://wa.me/${clean}?text=${encodeURIComponent(msg)}`;
}

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('pt-BR');
    }
  }
  return '—';
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  paid: 'Pago',
  preparing: 'Em separação',
  shipped: 'Enviado',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Aguardando pagamento',
  awaiting_confirmation: 'Aguardando confirmação',
  paid: 'Pagamento confirmado',
  failed: 'Falhou',
  refunded: 'Estornado',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  mercado_pago: 'Mercado Pago',
  infinite_pay: 'InfinitePay',
  pix: 'Pix',
  credit_card: 'Cartão de Crédito',
  whatsapp_assisted: 'Atendimento Assistido (WhatsApp)',
};

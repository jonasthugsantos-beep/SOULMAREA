import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppOrderLink,
  formatBRL,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/formatters';
import type { Order } from '../types';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const { settings } = useStore();

  const [order, setOrder] = useState<Order | null>(
    (location.state as { order?: Order } | null)?.order || null
  );
  const [paymentNotice, setPaymentNotice] = useState<string | null>(
    (location.state as { paymentNotice?: string | null } | null)?.paymentNotice || null
  );

  useEffect(() => {
    if (!order && orderNumber) {
      try {
        const raw = sessionStorage.getItem(`soul_marea_order_${orderNumber}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { order?: Order; paymentNotice?: string | null };
          if (parsed.order) setOrder(parsed.order);
          if (parsed.paymentNotice) setPaymentNotice(parsed.paymentNotice);
        }
      } catch {
        // ignore
      }
    }
  }, [order, orderNumber]);

  const whatsappOrderHref =
    order && settings.whatsapp ? buildWhatsAppOrderLink(settings.whatsapp, order) : null;

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-3xl mx-auto px-6 sm:px-10">
        <div className="bg-white border border-black/10 p-8 sm:p-12 space-y-8">
          <div className="text-center space-y-3 pb-8 border-b border-black/10">
            <CheckCircle2 className="w-10 h-10 text-[#009BA8] mx-auto stroke-[1.5]" />
            <p className="text-[11px] tracking-[0.26em] uppercase text-[#5C6168]">
              Pedido Registrado
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-normal">
              Pedido #{order?.orderNumber || orderNumber}
            </h1>
            <p className="text-sm text-[#5C6168] max-w-md mx-auto">
              Seu pedido foi registrado com segurança em nosso banco de dados.
            </p>
          </div>

          {paymentNotice && (
            <div className="bg-[#EFE6DD]/70 border border-black/10 p-4 text-xs text-[#1F2328] leading-relaxed">
              {paymentNotice}
            </div>
          )}

          {order ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C6168] mb-1">
                    Cliente
                  </p>
                  <p className="font-medium">{order.customerName}</p>
                  <p className="text-[#5C6168]">{order.customerEmail}</p>
                  <p className="text-[#5C6168]">{order.customerWhatsapp}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C6168] mb-1">
                    Status & Pagamento
                  </p>
                  <p>
                    Pedido: <strong>{ORDER_STATUS_LABELS[order.status] || order.status}</strong>
                  </p>
                  <p>
                    Pagamento:{' '}
                    <strong>
                      {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
                    </strong>
                  </p>
                  <p className="text-[#5C6168]">
                    Meio: {PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="border-t border-black/10 pt-6">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C6168] mb-3">
                  Itens do Pedido
                </p>
                <div className="space-y-3">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span>
                        {item.quantity}x {item.name} ({item.size} / {item.colorName})
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-black/10 mt-4 pt-4 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#5C6168]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatBRL(order.subtotal)}</span>
                  </div>
                  {order.discount > 0 && (
                    <div className="flex justify-between text-[#009BA8]">
                      <span>Desconto</span>
                      <span className="tabular-nums">-{formatBRL(order.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5C6168]">
                    <span>Frete ({order.shippingMethod || 'A combinar'})</span>
                    <span className="tabular-nums">{formatBRL(order.shippingCost)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-2 border-t border-black/10">
                    <span>Total</span>
                    <span className="tabular-nums">{formatBRL(order.total)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row gap-3">
                {whatsappOrderHref && (
                  <a
                    href={whatsappOrderHref}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-luxury flex-1 py-3.5 px-6 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase text-center inline-flex items-center justify-center gap-2 hover:bg-[#009BA8]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar Resumo no WhatsApp
                  </a>
                )}
                <Link
                  to="/catalogo"
                  className="btn-luxury flex-1 py-3.5 px-6 border border-[#1F2328] text-[11px] tracking-[0.2em] uppercase text-center hover:bg-[#1F2328] hover:text-white"
                >
                  Continuar Navegando
                </Link>
              </div>
              {whatsappOrderHref && (
                <p className="text-[11px] text-[#5C6168] text-center">
                  O envio do resumo pelo WhatsApp facilita o atendimento e não substitui a confirmação oficial de pagamento.
                </p>
              )}
            </>
          ) : (
            <div className="text-center py-6">
              <Link to="/meus-pedidos" className="underline text-sm">
                Consultar histórico na Minha Conta
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

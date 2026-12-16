import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, ExternalLink, Loader2, MessageCircle, RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppOrderLink,
  formatBRL,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/formatters';
import { verifyInfinitePayPayment } from '../services/apiService';
import type { Order } from '../types';

interface InstantOrderSnapshot {
  orderNumber: string;
  items: Array<{
    name: string;
    size: string;
    colorName: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  shippingCost: number;
  shippingMethod?: string;
  total: number;
}

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { settings } = useStore();

  const orderNsuParam = searchParams.get('order_nsu') || '';
  const transactionNsuParam = searchParams.get('transaction_nsu') || '';
  const slugParam = searchParams.get('slug') || '';
  const captureMethodParam = searchParams.get('capture_method') || '';
  const receiptUrlParam = searchParams.get('receipt_url') || '';

  const [order, setOrder] = useState<Order | null>(
    (location.state as { order?: Order } | null)?.order || null
  );
  const [instantOrder, setInstantOrder] = useState<InstantOrderSnapshot | null>(null);
  const [verifying, setVerifying] = useState<boolean>(Boolean(orderNsuParam));
  const [verificationState, setVerificationState] = useState<{
    paid: boolean;
    pending: boolean;
    captureMethod?: string;
    installments?: number;
    paidAmount?: number;
    error?: string;
  }>({
    paid: false,
    pending: Boolean(orderNsuParam),
  });

  useEffect(() => {
    if (!order && orderNumber) {
      try {
        const raw = sessionStorage.getItem(`soul_marea_order_${orderNumber}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { order?: Order };
          if (parsed.order) setOrder(parsed.order);
        }
      } catch {
        // ignore
      }
    }

    if (!order && orderNsuParam) {
      try {
        const rawNsu = sessionStorage.getItem(`soul_marea_order_nsu_${orderNsuParam}`);
        if (rawNsu) {
          const parsed = JSON.parse(rawNsu) as { order?: Order };
          if (parsed.order) setOrder(parsed.order);
        }
        const rawInstant = sessionStorage.getItem(`soul_marea_instant_order_${orderNsuParam}`);
        if (rawInstant) {
          setInstantOrder(JSON.parse(rawInstant) as InstantOrderSnapshot);
        }
      } catch {
        // ignore
      }
    }
  }, [order, orderNumber, orderNsuParam]);

  const runPaymentVerification = useCallback(async () => {
    if (!orderNsuParam) return;
    setVerifying(true);
    try {
      const res = await verifyInfinitePayPayment({
        order_nsu: orderNsuParam,
        transaction_nsu: transactionNsuParam || undefined,
        slug: slugParam || undefined,
      });

      setVerificationState({
        paid: res.paid,
        pending: Boolean(res.pending || !res.paid),
        captureMethod: res.captureMethod || captureMethodParam || undefined,
        installments: res.installments,
        paidAmount: res.paidAmount,
      });

      if (res.paid) {
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                paymentStatus: 'paid',
                status: prev.status === 'pending' ? 'paid' : prev.status,
              }
            : prev
        );
      }
    } catch (err) {
      setVerificationState((prev) => ({
        ...prev,
        pending: true,
        error:
          err instanceof Error
            ? err.message
            : 'Não foi possível consultar o status neste instante.',
      }));
    } finally {
      setVerifying(false);
    }
  }, [orderNsuParam, transactionNsuParam, slugParam, captureMethodParam]);

  useEffect(() => {
    if (orderNsuParam) {
      runPaymentVerification();
    }
  }, [orderNsuParam, runPaymentVerification]);

  const isPaid = verificationState.paid || order?.paymentStatus === 'paid';
  const safeReceiptUrl =
    receiptUrlParam && receiptUrlParam.startsWith('https://') ? receiptUrlParam : null;
  const resolvedCaptureMethod = verificationState.captureMethod || captureMethodParam;
  const captureMethodLabel =
    resolvedCaptureMethod === 'pix'
      ? 'Pix'
      : resolvedCaptureMethod === 'credit_card'
        ? `Cartão de Crédito${verificationState.installments && verificationState.installments > 1 ? ` (${verificationState.installments}x)` : ''}`
        : null;

  const whatsappOrderHref =
    order && settings.whatsapp ? buildWhatsAppOrderLink(settings.whatsapp, order) : null;

  const displayReference = order?.orderNumber || orderNumber || orderNsuParam || 'MARÉA';

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-3xl mx-auto px-6 sm:px-10">
        <div className="bg-white border border-black/10 p-8 sm:p-12 space-y-8">
          <div className="text-center space-y-3 pb-8 border-b border-black/10">
            {verifying ? (
              <Loader2 className="w-10 h-10 text-[#009BA8] mx-auto animate-spin stroke-[1.5]" />
            ) : isPaid ? (
              <CheckCircle2 className="w-10 h-10 text-[#009BA8] mx-auto stroke-[1.5]" />
            ) : (
              <Clock className="w-10 h-10 text-[#009BA8] mx-auto stroke-[1.5]" />
            )}

            <p className="text-[11px] tracking-[0.26em] uppercase text-[#5C6168]">
              {verifying
                ? 'Verificando InfinitePay'
                : isPaid
                  ? 'Pagamento Aprovado'
                  : 'Confirmação de Pedido'}
            </p>

            <h1 className="font-display text-4xl sm:text-5xl font-normal">
              {verifying
                ? 'Pagamento em processamento...'
                : isPaid
                  ? 'Obrigado pela compra!'
                  : 'Pagamento em processamento...'}
            </h1>

            <p className="text-sm text-[#5C6168] max-w-md mx-auto">
              {isPaid
                ? `Recebemos a confirmação do seu pagamento via InfinitePay${captureMethodLabel ? ` (${captureMethodLabel})` : ''}.`
                : 'Seu pedido está registrado. Assim que a InfinitePay concluir a compensação, a confirmação aparece aqui.'}
            </p>

            <p className="text-xs font-mono text-[#1F2328] pt-1">
              Referência: #{displayReference}
              {orderNsuParam && displayReference !== orderNsuParam ? ` · NSU ${orderNsuParam}` : ''}
            </p>
          </div>

          {orderNsuParam && !isPaid && !verifying && (
            <div className="bg-[#EFE6DD]/70 border border-black/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#1F2328]">
              <span>
                {verificationState.error ||
                  'Ainda aguardando confirmação final da operadora InfinitePay.'}
              </span>
              <button
                type="button"
                onClick={runPaymentVerification}
                className="btn-luxury inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#1F2328] text-white text-[10px] tracking-[0.18em] uppercase hover:bg-[#009BA8] shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Verificar Novamente
              </button>
            </div>
          )}

          {safeReceiptUrl && (
            <div className="flex justify-center">
              <a
                href={safeReceiptUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-black/20 text-xs uppercase tracking-[0.18em] hover:border-[#009BA8] hover:text-[#009BA8]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Visualizar Comprovante InfinitePay
              </a>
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
                    Pedido:{' '}
                    <strong>
                      {ORDER_STATUS_LABELS[isPaid ? 'paid' : order.status] || order.status}
                    </strong>
                  </p>
                  <p>
                    Pagamento:{' '}
                    <strong>
                      {PAYMENT_STATUS_LABELS[isPaid ? 'paid' : order.paymentStatus] ||
                        order.paymentStatus}
                    </strong>
                  </p>
                  <p className="text-[#5C6168]">
                    Meio: {PAYMENT_METHOD_LABELS[order.paymentMethod] || 'InfinitePay'}
                    {captureMethodLabel ? ` · ${captureMethodLabel}` : ''}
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
            </>
          ) : instantOrder ? (
            <div className="border-t border-black/10 pt-6 space-y-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#5C6168]">
                Resumo da Compra
              </p>
              <div className="space-y-2.5 text-sm">
                {instantOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.name} ({item.size} / {item.colorName})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatBRL(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                {instantOrder.shippingCost > 0 && (
                  <div className="flex justify-between text-[#5C6168]">
                    <span>Frete ({instantOrder.shippingMethod || 'Correios'})</span>
                    <span className="tabular-nums">{formatBRL(instantOrder.shippingCost)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-black/10">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(instantOrder.total)}</span>
                </div>
              </div>
              <div className="pt-4">
                <Link
                  to="/catalogo"
                  className="btn-luxury block w-full py-3.5 px-6 border border-[#1F2328] text-[11px] tracking-[0.2em] uppercase text-center hover:bg-[#1F2328] hover:text-white"
                >
                  Continuar Navegando
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 space-y-4">
              <Link
                to="/meus-pedidos"
                className="btn-luxury inline-block px-6 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase hover:bg-[#009BA8]"
              >
                Consultar Meus Pedidos
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

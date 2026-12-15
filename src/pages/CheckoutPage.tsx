import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { formatBRL, formatCep } from '../lib/formatters';
import {
  createPaymentCheckout,
  fetchServerHealth,
  lookupCep,
  quoteShipping,
} from '../services/apiService';
import { createOrderTransaction } from '../services/firestoreService';
import type { PaymentMethod, ServerIntegrationHealth, ShippingQuote } from '../types';

export function CheckoutPage() {
  const { user, privateInfo } = useAuth();
  const {
    settings,
    cart,
    cartSubtotal,
    appliedCoupon,
    discountAmount,
    clearCart,
    refreshStoreData,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || privateInfo?.email || '');
  const [customerWhatsapp, setCustomerWhatsapp] = useState(privateInfo?.whatsapp || '');
  const [customerCpf, setCustomerCpf] = useState(privateInfo?.cpf || '');

  const [cep, setCep] = useState(privateInfo?.cep || '');
  const [stateUf, setStateUf] = useState(privateInfo?.state || '');
  const [city, setCity] = useState(privateInfo?.city || '');
  const [neighborhood, setNeighborhood] = useState(privateInfo?.neighborhood || '');
  const [street, setStreet] = useState(privateInfo?.street || '');
  const [number, setNumber] = useState(privateInfo?.number || '');
  const [complement, setComplement] = useState(privateInfo?.complement || '');

  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<ShippingQuote | null>(null);
  const [shippingMessage, setShippingMessage] = useState<string | null>(null);
  const [cepLoading, setCepLoading] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [health, setHealth] = useState<ServerIntegrationHealth | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchServerHealth().then(setHealth);
  }, []);

  useEffect(() => {
    if (user?.displayName && !customerName) setCustomerName(user.displayName);
    if ((user?.email || privateInfo?.email) && !customerEmail) {
      setCustomerEmail(user?.email || privateInfo?.email || '');
    }
    if (privateInfo?.whatsapp && !customerWhatsapp) setCustomerWhatsapp(privateInfo.whatsapp);
    if (privateInfo?.cep && !cep) setCep(privateInfo.cep);
    if (privateInfo?.street && !street) setStreet(privateInfo.street);
    if (privateInfo?.city && !city) setCity(privateInfo.city);
    if (privateInfo?.state && !stateUf) setStateUf(privateInfo.state);
    if (privateInfo?.neighborhood && !neighborhood) setNeighborhood(privateInfo.neighborhood);
    if (privateInfo?.number && !number) setNumber(privateInfo.number);
  }, [user, privateInfo]);

  async function calculateCepAndShipping(rawInput: string) {
    const clean = rawInput.replace(/\D/g, '');
    if (clean.length !== 8) return;
    setCepLoading(true);
    setShippingMessage(null);
    try {
      const addr = await lookupCep(clean);
      if (addr.street) setStreet(addr.street);
      if (addr.neighborhood) setNeighborhood(addr.neighborhood);
      if (addr.city) setCity(addr.city);
      if (addr.state) setStateUf(addr.state);

      const totalQty = cart.reduce((acc, i) => acc + i.quantity, 0);
      const quoteRes = await quoteShipping({
        destinationCep: clean,
        originCep: settings.originCep,
        itemsCount: totalQty,
        subtotal: cartSubtotal,
        pacEnabled: settings.correiosPacEnabled,
        sedexEnabled: settings.correiosSedexEnabled,
      });
      setQuotes(quoteRes.quotes);
      if (quoteRes.quotes.length > 0) {
        setSelectedQuote(quoteRes.quotes[0]);
      } else if (quoteRes.message) {
        setShippingMessage(quoteRes.message);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao consultar CEP.', 'error');
    } finally {
      setCepLoading(false);
    }
  }

  async function handleCepBlur() {
    await calculateCepAndShipping(cep);
  }

  useEffect(() => {
    const clean = cep.replace(/\D/g, '');
    if (clean.length === 8 && quotes.length === 0 && !cepLoading) {
      calculateCepAndShipping(clean);
    }
  }, [cep]);

  const shippingCost = selectedQuote ? selectedQuote.price : 0;
  const finalTotal = Math.max(0, cartSubtotal - discountAmount + shippingCost);

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;

    if (!customerName.trim() || !customerEmail.trim() || !customerWhatsapp.trim()) {
      showToast('Preencha nome, e-mail e WhatsApp.', 'error');
      return;
    }
    if (!cep.trim() || !street.trim() || !number.trim() || !city.trim() || !stateUf.trim()) {
      showToast('Preencha o endereço completo de entrega.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrderTransaction({
        userId: user?.uid || null,
        customerName,
        customerEmail,
        customerWhatsapp,
        customerCpf: customerCpf || undefined,
        shippingAddress: {
          cep,
          state: stateUf,
          city,
          neighborhood,
          street,
          number,
          complement,
        },
        items: cart,
        discount: discountAmount,
        shippingCost,
        shippingMethod: selectedQuote
          ? `${selectedQuote.carrier} - ${selectedQuote.service}`
          : 'A combinar / Pendente de cotação',
        coupon: appliedCoupon,
        paymentMethod,
      });

      const paymentSession = await createPaymentCheckout({
        orderId: order.id,
        orderNumber: order.orderNumber,
        paymentMethod,
        customerEmail,
        customerName,
        items: order.items.map((i) => ({
          name: `${i.name} (${i.size} / ${i.colorName})`,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        shippingCost,
        discount: discountAmount,
      });

      try {
        sessionStorage.setItem(
          `soul_marea_order_${order.orderNumber}`,
          JSON.stringify({ order, paymentNotice: paymentSession.message || null })
        );
      } catch {
        // ignore sessionStorage limits
      }

      clearCart();
      await refreshStoreData();

      if (paymentSession.configured && paymentSession.checkoutUrl) {
        window.location.href = paymentSession.checkoutUrl;
        return;
      }

      navigate(`/pedido/${order.orderNumber}`, {
        state: { order, paymentNotice: paymentSession.message || null },
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível finalizar o pedido.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <div className="pt-32 pb-24 text-center px-6 bg-[#FAF8F5] min-h-screen">
        <h1 className="font-display text-4xl mb-3">Sua sacola está vazia</h1>
        <p className="text-sm text-[#5C6168] mb-6">
          Adicione peças à sua sacola antes de prosseguir para o checkout.
        </p>
        <Link
          to="/catalogo"
          className="btn-luxury inline-block px-7 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase hover:bg-[#009BA8]"
        >
          Explorar Catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        <div className="pb-8 border-b border-black/10 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
              Finalização Segura
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-normal">Checkout</h1>
          </div>
          <p className="text-xs text-[#5C6168] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            {user ? `Comprando como ${user.email}` : 'Compra rápida como visitante liberada'}
          </p>
        </div>

        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Customer & Shipping Form */}
          <div className="lg:col-span-7 space-y-10">
            <section className="space-y-5">
              <h2 className="font-display text-2xl border-b border-black/10 pb-3">
                01. Dados Pessoais
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerWhatsapp}
                    onChange={(e) => setCustomerWhatsapp(e.target.value)}
                    placeholder="(00) 00000-0000"
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    CPF (opcional / conforme nota fiscal)
                  </label>
                  <input
                    type="text"
                    value={customerCpf}
                    onChange={(e) => setCustomerCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-5">
              <h2 className="font-display text-2xl border-b border-black/10 pb-3">
                02. Endereço e Entrega
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    CEP *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={9}
                      value={cep}
                      onChange={(e) => {
                        const formatted = formatCep(e.target.value);
                        setCep(formatted);
                        if (formatted.replace(/\D/g, '').length === 8) {
                          calculateCepAndShipping(formatted);
                        }
                      }}
                      onBlur={handleCepBlur}
                      placeholder="00000-000"
                      className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1F2328]"
                    />
                    <button
                      type="button"
                      onClick={handleCepBlur}
                      className="btn-luxury px-4 border border-black/20 text-[10px] uppercase tracking-wider hover:bg-black/5"
                    >
                      {cepLoading ? '...' : 'Buscar'}
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Estado *
                  </label>
                  <input
                    type="text"
                    required
                    value={stateUf}
                    onChange={(e) => setStateUf(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Cidade *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Bairro *
                  </label>
                  <input
                    type="text"
                    required
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Rua / Avenida *
                  </label>
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Número *
                  </label>
                  <input
                    type="text"
                    required
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1.5">
                    Complemento
                  </label>
                  <input
                    type="text"
                    value={complement}
                    onChange={(e) => setComplement(e.target.value)}
                    placeholder="Apartamento, bloco, referência"
                    className="w-full bg-white border border-black/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1F2328]"
                  />
                </div>
              </div>

              {quotes.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs uppercase tracking-wider text-[#5C6168]">
                    Entrega pelos Correios — selecione PAC ou SEDEX
                  </p>
                  {quotes.map((q) => (
                    <label
                      key={q.id}
                      className={`flex items-center justify-between p-3.5 border cursor-pointer ${
                        selectedQuote?.id === q.id
                          ? 'border-[#1F2328] bg-white'
                          : 'border-black/15 bg-white/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 text-sm">
                        <input
                          type="radio"
                          name="shippingQuote"
                          checked={selectedQuote?.id === q.id}
                          onChange={() => setSelectedQuote(q)}
                          className="accent-[#1F2328]"
                        />
                        <span>
                          <strong>{q.carrier}</strong> — {q.service} ({q.estimatedDays} dias úteis)
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-medium">
                        {formatBRL(q.price)}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {shippingMessage && (
                <div className="flex items-start gap-2.5 text-xs text-[#5C6168] bg-[#EFE6DD]/60 p-3.5 border border-black/10">
                  <Truck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{shippingMessage}</span>
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl border-b border-black/10 pb-3">
                03. Forma de Pagamento
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'pix', label: 'Pix', configured: health?.mercadoPagoConfigured },
                  {
                    id: 'credit_card',
                    label: 'Cartão de Crédito',
                    configured: health?.mercadoPagoConfigured,
                  },
                  {
                    id: 'mercado_pago',
                    label: 'Mercado Pago',
                    configured: health?.mercadoPagoConfigured,
                  },
                  {
                    id: 'infinite_pay',
                    label: 'InfinitePay',
                    configured: health?.infinitePayConfigured,
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`p-4 border cursor-pointer flex items-center justify-between ${
                      paymentMethod === opt.id
                        ? 'border-[#1F2328] bg-white'
                        : 'border-black/15 bg-white/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === opt.id}
                        onChange={() => setPaymentMethod(opt.id as PaymentMethod)}
                        className="accent-[#1F2328]"
                      />
                      <span className="text-sm font-medium">{opt.label}</span>
                    </div>
                    <span className="text-[10px] tracking-wider uppercase text-[#5C6168]">
                      {opt.configured ? 'Ativo' : 'Aguardando credenciais'}
                    </span>
                  </label>
                ))}
              </div>

              {health && !health.mercadoPagoConfigured && !health.infinitePayConfigured && (
                <div className="flex items-start gap-2.5 text-xs text-[#5C6168] bg-[#EFE6DD]/70 p-4 border border-black/10">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D93879]" />
                  <span>
                    As credenciais dos gateways de pagamento ainda não foram definidas no servidor. Seu pedido será salvo no banco como <strong>Pendente</strong> (sem simulação de pagamento aprovado).
                  </span>
                </div>
              )}
            </section>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-5 bg-[#EFE6DD]/60 border border-black/10 p-6 sm:p-8 space-y-6 lg:sticky lg:top-28">
            <h2 className="font-display text-2xl">Resumo Final</h2>

            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {cart.map((item) => {
                const unit =
                  item.promoPrice != null && item.promoPrice < item.price
                    ? item.promoPrice
                    : item.price;
                return (
                  <div
                    key={`${item.productId}-${item.size}-${item.color.name}`}
                    className="flex gap-3 text-sm"
                  >
                    <div className="w-14 aspect-[3/4] bg-[#EFE6DD] shrink-0 overflow-hidden">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium line-clamp-1">{item.name}</p>
                      <p className="text-xs text-[#5C6168]">
                        {item.quantity}x · Tam {item.size} · {item.color.name}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs">
                      {formatBRL(unit * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 text-sm border-t border-black/10 pt-4">
              <div className="flex justify-between text-[#5C6168]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBRL(cartSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#009BA8]">
                  <span>Desconto ({appliedCoupon?.code})</span>
                  <span className="tabular-nums">-{formatBRL(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5C6168]">
                <span>Frete</span>
                <span className="tabular-nums">
                  {selectedQuote ? formatBRL(shippingCost) : 'A combinar'}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-lg pt-3 border-t border-black/10">
                <span>Total</span>
                <span className="tabular-nums">{formatBRL(finalTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-luxury w-full py-4 bg-[#1F2328] text-white text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-50"
            >
              {submitting ? 'Registrando Pedido...' : 'Confirmar Pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

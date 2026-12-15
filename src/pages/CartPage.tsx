import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBRL, formatCep } from '../lib/formatters';
import { lookupCep, quoteShipping } from '../services/apiService';
import type { ShippingQuote } from '../types';

export function CartPage() {
  const {
    settings,
    cart,
    cartSubtotal,
    appliedCoupon,
    discountAmount,
    updateCartQuantity,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    showToast,
  } = useStore();
  const navigate = useNavigate();
  const [couponInput, setCouponInput] = useState('');

  const [cepInput, setCepInput] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepCity, setCepCity] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<ShippingQuote | null>(null);

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      await applyCoupon(couponInput);
      setCouponInput('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cupom inválido.', 'error');
    }
  }

  async function calculateCorreios(rawCep: string) {
    const clean = rawCep.replace(/\D/g, '');
    if (clean.length !== 8) {
      showToast('Informe um CEP válido com 8 dígitos.', 'error');
      return;
    }
    setCepLoading(true);
    try {
      const addr = await lookupCep(clean);
      setCepCity(addr.city && addr.state ? `${addr.city}/${addr.state}` : `CEP ${formatCep(clean)}`);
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
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao calcular frete.', 'error');
    } finally {
      setCepLoading(false);
    }
  }

  const shippingCost = selectedQuote ? selectedQuote.price : 0;
  const totalWithShipping = Math.max(0, cartSubtotal - discountAmount + shippingCost);

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        <div className="pb-10 border-b border-black/10 mb-10">
          <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
            Resumo de Compras
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-normal">
            Sacola de Compras
          </h1>
        </div>

        {cart.length === 0 ? (
          <div className="py-20 text-center bg-[#EFE6DD]/40 border border-black/10 p-10 max-w-xl mx-auto rounded-3xl">
            <p className="font-display text-3xl mb-3">Sua sacola está vazia</p>
            <p className="text-sm text-[#5C6168] mb-6">
              Descubra nossas peças de moda praia com assinatura editorial.
            </p>
            <Link
              to="/catalogo"
              className="btn-luxury inline-block px-7 py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase hover:bg-[#009BA8]"
            >
              Ir para o Catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-8 divide-y divide-black/10 border-t border-b border-black/10">
              {cart.map((item) => {
                const unit =
                  item.promoPrice != null && item.promoPrice < item.price
                    ? item.promoPrice
                    : item.price;
                return (
                  <div
                    key={`${item.productId}-${item.size}-${item.color.name}`}
                    className="py-6 flex gap-5"
                  >
                    <Link
                      to={`/produto/${item.slug}`}
                      className="w-24 sm:w-28 aspect-[3/4] bg-[#EFE6DD] shrink-0 overflow-hidden rounded-xl"
                    >
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </Link>

                    <div className="flex-1 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[11px] tracking-[0.16em] uppercase text-[#5C6168]">
                            {item.code}
                          </p>
                          <Link
                            to={`/produto/${item.slug}`}
                            className="font-medium text-base hover:text-[#009BA8]"
                          >
                            {item.name}
                          </Link>
                          <p className="text-xs text-[#5C6168] mt-1">
                            Tamanho: {item.size} · Cor: {item.color.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.size, item.color.name)
                          }
                          aria-label="Remover produto"
                          className="text-[#5C6168] hover:text-[#D93879]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-4">
                        <div className="inline-flex items-center border border-black/20 rounded-full overflow-hidden bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.size,
                                item.color.name,
                                item.quantity - 1
                              )
                            }
                            className="w-9 h-9 flex items-center justify-center hover:bg-black/5"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-10 text-center text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.size,
                                item.color.name,
                                item.quantity + 1
                              )
                            }
                            className="w-9 h-9 flex items-center justify-center hover:bg-black/5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="font-medium tabular-nums">
                          {formatBRL(unit * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-4 bg-[#EFE6DD]/60 border border-black/10 rounded-3xl p-6 sm:p-8 space-y-5">
              <h2 className="font-display text-2xl">Resumo do Pedido</h2>

              {!appliedCoupon ? (
                <form onSubmit={handleCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Cupom promocional"
                    className="flex-1 bg-white border border-black/15 rounded-full px-4 py-2.5 text-xs uppercase tracking-wider focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-luxury px-5 py-2.5 border border-[#1F2328] text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white"
                  >
                    Aplicar
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between text-xs bg-white px-4 py-2.5 rounded-full border border-black/10">
                  <span>
                    Cupom <strong>{appliedCoupon.code}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    className="text-[#D93879] hover:underline"
                  >
                    Remover
                  </button>
                </div>
              )}

              {/* Correios Freight Estimator */}
              <div className="border-t border-black/10 pt-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#5C6168]">
                  <Truck className="w-3.5 h-3.5" />
                  <span>Frete pelos Correios</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={9}
                    value={cepInput}
                    onChange={(e) => {
                      const formatted = formatCep(e.target.value);
                      setCepInput(formatted);
                      if (formatted.replace(/\D/g, '').length === 8) {
                        calculateCorreios(formatted);
                      }
                    }}
                    placeholder="00000-000"
                    className="flex-1 bg-white border border-black/15 rounded-full px-4 py-2 text-xs font-mono focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={cepLoading}
                    onClick={() => calculateCorreios(cepInput)}
                    className="btn-luxury px-4 py-2 border border-[#1F2328] text-[10px] tracking-[0.18em] uppercase hover:bg-[#1F2328] hover:text-white"
                  >
                    {cepLoading ? '...' : 'Calcular'}
                  </button>
                </div>
                {cepCity && (
                  <p className="text-[11px] text-[#5C6168]">
                    Destino: <strong className="text-[#1F2328]">{cepCity}</strong>
                  </p>
                )}
                {quotes.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {quotes.map((q) => (
                      <label
                        key={q.id}
                        className={`flex items-center justify-between text-xs px-3 py-2 rounded-xl border cursor-pointer ${
                          selectedQuote?.id === q.id
                            ? 'bg-white border-[#1F2328]'
                            : 'bg-white/60 border-black/10'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="cartShipping"
                            checked={selectedQuote?.id === q.id}
                            onChange={() => setSelectedQuote(q)}
                            className="accent-[#1F2328]"
                          />
                          <span>
                            <strong>{q.carrier}</strong> {q.service} ({q.estimatedDays}d úteis)
                          </span>
                        </span>
                        <span className="font-mono tabular-nums font-medium">
                          {formatBRL(q.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 text-sm border-t border-black/10 pt-4">
                <div className="flex justify-between text-[#5C6168]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatBRL(cartSubtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#009BA8]">
                    <span>Desconto</span>
                    <span className="tabular-nums">-{formatBRL(discountAmount)}</span>
                  </div>
                )}
                {selectedQuote && (
                  <div className="flex justify-between text-[#5C6168]">
                    <span>
                      Frete ({selectedQuote.carrier} {selectedQuote.service})
                    </span>
                    <span className="tabular-nums">{formatBRL(shippingCost)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base pt-3 border-t border-black/10">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(totalWithShipping)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8]"
              >
                Continuar para Checkout
              </button>
              <Link
                to="/catalogo"
                className="block text-center text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
              >
                Continuar comprando
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Tag, Trash2, UserCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { formatBRL } from '../../lib/formatters';

export function CartDrawer() {
  const { user } = useAuth();
  const {
    cart,
    cartCount,
    cartSubtotal,
    appliedCoupon,
    discountAmount,
    isCartOpen,
    setIsCartOpen,
    setIsAuthPromptOpen,
    updateCartQuantity,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const estimatedTotal = Math.max(0, cartSubtotal - discountAmount);

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      await applyCoupon(couponInput);
      setCouponInput('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cupom inválido.', 'error');
    } finally {
      setCouponLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md h-full bg-[#FAF8F5] text-[#1F2328] flex flex-col z-10 border-l border-black/10"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                <h2 className="text-xs tracking-[0.22em] uppercase font-semibold">
                  Sua Sacola ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar sacola"
                onClick={() => setIsCartOpen(false)}
                className="p-2 -mr-2 rounded-full hover:bg-black/5 transition-colors"
              >
                <X className="w-5 h-5 stroke-[1.5]" />
              </button>
            </div>

            {/* Customer Recognition Strip */}
            <div className="px-6 py-2.5 bg-[#EFE6DD]/60 border-b border-black/10 flex items-center justify-between gap-2 text-xs">
              {user ? (
                <div className="flex items-center gap-2 text-[#1F2328] truncate">
                  <UserCheck className="w-3.5 h-3.5 text-[#009BA8] shrink-0" />
                  <span className="truncate">
                    Conectada: <strong>{user.displayName || user.email}</strong>
                  </span>
                </div>
              ) : (
                <>
                  <span className="text-[#5C6168]">Identifique-se com 6 dígitos</span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      setIsAuthPromptOpen(true);
                    }}
                    className="btn-luxury px-3 py-1 bg-[#1F2328] text-white text-[10px] tracking-[0.14em] uppercase hover:bg-[#009BA8]"
                  >
                    Entrar / Cadastrar
                  </button>
                </>
              )}
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 stroke-[1.25] text-[#5C6168] mb-4" />
                  <p className="font-display text-2xl mb-2">Sua sacola está vazia</p>
                  <p className="text-sm text-[#5C6168] mb-6 max-w-xs">
                    Explore nossas coleções de moda praia e escolha suas peças favoritas.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/catalogo');
                    }}
                    className="btn-luxury px-7 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase hover:bg-[#009BA8]"
                  >
                    Explorar Catálogo
                  </button>
                </div>
              ) : (
                cart.map((item) => {
                  const unit =
                    item.promoPrice != null && item.promoPrice < item.price
                      ? item.promoPrice
                      : item.price;
                  return (
                    <div
                      key={`${item.productId}-${item.size}-${item.color.name}`}
                      className="flex gap-4 pb-6 border-b border-black/10"
                    >
                      <Link
                        to={`/produto/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="w-20 aspect-[3/4] bg-[#EFE6DD] shrink-0 overflow-hidden"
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

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/produto/${item.slug}`}
                              onClick={() => setIsCartOpen(false)}
                              className="text-sm font-medium leading-snug hover:text-[#009BA8] line-clamp-2"
                            >
                              {item.name}
                            </Link>
                            <button
                              type="button"
                              aria-label="Remover item"
                              onClick={() =>
                                removeFromCart(item.productId, item.size, item.color.name)
                              }
                              className="text-[#5C6168] hover:text-[#D93879] p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2 mt-1.5 text-xs text-[#5C6168]">
                            <span>Tam: {item.size}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/20"
                                style={{ backgroundColor: item.color.hex }}
                              />
                              {item.color.name}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-black/15">
                            <button
                              type="button"
                              aria-label="Diminuir quantidade"
                              onClick={() =>
                                updateCartQuantity(
                                  item.productId,
                                  item.size,
                                  item.color.name,
                                  item.quantity - 1
                                )
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-black/5"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Aumentar quantidade"
                              onClick={() =>
                                updateCartQuantity(
                                  item.productId,
                                  item.size,
                                  item.color.name,
                                  item.quantity + 1
                                )
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-black/5"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-sm font-medium tabular-nums">
                            {formatBRL(unit * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Totals */}
            {cart.length > 0 && (
              <div className="px-6 py-6 bg-[#EFE6DD]/60 border-t border-black/10 space-y-4">
                {!appliedCoupon ? (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#5C6168] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Cupom de desconto"
                        className="w-full bg-white border border-black/15 pl-9 pr-3 py-2 text-xs uppercase tracking-wider focus:outline-none focus:border-[#1F2328]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={couponLoading}
                      className="btn-luxury px-4 py-2 border border-[#1F2328] text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white"
                    >
                      Aplicar
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between text-xs bg-white px-3 py-2 border border-black/10 rounded-full">
                    <span>
                      Cupom <strong>{appliedCoupon.code}</strong> aplicado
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

                <div className="space-y-1.5 text-sm">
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
                  <div className="flex justify-between font-semibold text-base pt-2 border-t border-black/10">
                    <span>Total estimado</span>
                    <span className="tabular-nums">{formatBRL(estimatedTotal)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8]"
                  >
                    Finalizar Compra
                  </button>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(false)}
                      className="text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
                    >
                      Continuar comprando
                    </button>
                    <Link
                      to="/carrinho"
                      onClick={() => setIsCartOpen(false)}
                      className="text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
                    >
                      Ver sacola completa
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronRight,
  Heart,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/storefront/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppSupportLink, formatBRL, formatCep } from '../lib/formatters';
import { createPaymentCheckout, lookupCep, quoteShipping } from '../services/apiService';
import type { ShippingQuote } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, settings, addToCart, showToast } = useStore();
  const { favoriteIds, toggleFavorite } = useAuth();

  const product = useMemo(
    () => products.find((p) => p.slug === slug) || products[0] || null,
    [products, slug]
  );

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const [cepInput, setCepInput] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepLocation, setCepLocation] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [shippingMsg, setShippingMsg] = useState<string | null>(null);
  const [buyingNow, setBuyingNow] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (product) {
      setActiveImageIdx(0);
      setSelectedSize(product.sizes[0] || 'U');
      setSelectedColorIdx(0);
      setQuantity(1);
    }
  }, [product?.id]);

  if (!product) {
    return (
      <div className="pt-32 pb-24 text-center">
        <p className="font-display text-3xl mb-4">Peça não encontrada</p>
        <Link to="/catalogo" className="underline text-sm">
          Voltar ao catálogo
        </Link>
      </div>
    );
  }

  const isFav = favoriteIds.includes(product.id);
  const activeColor = product.colors[selectedColorIdx] || {
    name: 'Padrão',
    hex: '#2EC4B6',
  };
  const currentImage = product.images[activeImageIdx] || product.images[0] || '';
  const hasPromo =
    product.promoPrice != null && product.promoPrice > 0 && product.promoPrice < product.price;
  const effectivePrice = hasPromo ? product.promoPrice! : product.price;
  const maxInstallments = settings.installmentMax || 6;
  const outOfStock = !product.isPreviewOnly && product.stock <= 0;

  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.categorySlug === product.categorySlug)
    .slice(0, 4);

  const complementaryProducts = (product.complementIds || [])
    .map((cid) => products.find((p) => p.id === cid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const whatsappProductHref = buildWhatsAppSupportLink(
    settings,
    `Olá MARÉA! Gostaria de mais informações sobre a peça ${product.name} (${product.code}).`
  );

  async function handleShare() {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} — MARÉA`,
          text: `Confira ${product.name} na MARÉA`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link do produto copiado.', 'success');
    } catch {
      showToast('Copie o link na barra de endereço.', 'neutral');
    }
  }

  async function runCepQuote(rawValue: string) {
    const clean = rawValue.replace(/\D/g, '');
    if (clean.length !== 8) {
      showToast('Informe um CEP válido com 8 dígitos.', 'error');
      return;
    }
    setCepLoading(true);
    setShippingMsg(null);
    try {
      const addr = await lookupCep(clean);
      setCepLocation(addr.city && addr.state ? `${addr.city}/${addr.state}` : `CEP ${formatCep(clean)}`);
      const quoteRes = await quoteShipping({
        destinationCep: clean,
        originCep: settings.originCep,
        itemsCount: quantity,
        subtotal: effectivePrice * quantity,
        pacEnabled: settings.correiosPacEnabled,
        sedexEnabled: settings.correiosSedexEnabled,
      });
      setQuotes(quoteRes.quotes);
      if (!quoteRes.configured && quoteRes.message) {
        setShippingMsg(quoteRes.message);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao consultar CEP.', 'error');
    } finally {
      setCepLoading(false);
    }
  }

  async function handleCheckCep(e: React.FormEvent) {
    e.preventDefault();
    await runCepQuote(cepInput);
  }

  async function handlePayNowSingleProduct() {
    if (!product || outOfStock || buyingNow) return;
    setBuyingNow(true);
    try {
      const shippingCost = quotes.length > 0 ? quotes[0].price : 0;
      const itemLabel = `${product.name} (${selectedSize || 'U'} / ${activeColor.name})`;
      const session = await createPaymentCheckout({
        items: [
          {
            name: itemLabel,
            quantity,
            unitPrice: effectivePrice,
          },
        ],
        shippingCost,
        redirectPath: '/obrigado',
      });

      try {
        sessionStorage.setItem(
          `soul_marea_instant_order_${session.orderNsu}`,
          JSON.stringify({
            orderNumber: session.orderNsu,
            items: [
              {
                name: product.name,
                size: selectedSize || 'U',
                colorName: activeColor.name,
                quantity,
                unitPrice: effectivePrice,
              },
            ],
            subtotal: effectivePrice * quantity,
            shippingCost,
            shippingMethod: quotes[0] ? `${quotes[0].carrier} - ${quotes[0].service}` : 'A combinar',
            total: effectivePrice * quantity + shippingCost,
          })
        );
      } catch {
        // ignore sessionStorage error
      }

      window.location.href = session.checkoutUrl;
    } catch (err) {
      showToast(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível gerar o link de pagamento. Tente novamente.',
        'error'
      );
      setBuyingNow(false);
    }
  }

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-[#5C6168] mb-8">
          <Link to="/" className="hover:text-[#1F2328]">
            Home
          </Link>
          <ChevronRight className="w-3 h-3" />
          <Link to={`/categoria/${product.categorySlug}`} className="hover:text-[#1F2328] capitalize">
            {product.categorySlug.replace(/-/g, ' ')}
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-[#1F2328] truncate">{product.name}</span>
        </nav>

        {/* Contiguous PDP Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
            {product.images.length > 1 && (
              <div className="flex sm:flex-col gap-3 overflow-x-auto sm:w-20 shrink-0">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-16 sm:w-full aspect-[3/4] bg-[#EFE6DD] overflow-hidden border transition-colors shrink-0 ${
                      idx === activeImageIdx ? 'border-[#1F2328]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} miniatura ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div
              onMouseEnter={() => setZoomActive(true)}
              onMouseLeave={() => setZoomActive(false)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                setZoomOrigin({ x, y });
              }}
              className="relative flex-1 aspect-[3/4] bg-[#EFE6DD] overflow-hidden cursor-zoom-in"
            >
              {currentImage && (
                <img
                  src={currentImage}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  style={{
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    transform: zoomActive ? 'scale(1.65)' : 'scale(1)',
                  }}
                  className="w-full h-full object-cover transition-transform duration-200 ease-out"
                />
              )}
            </div>
          </div>

          {/* Sticky Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div>
              <div className="flex items-center justify-between text-xs tracking-[0.2em] uppercase text-[#5C6168] mb-2">
                <span>Ref. {product.code}</span>
                <span>
                  {product.isPreviewOnly
                    ? 'Peça Editorial'
                    : product.stock > 0
                      ? `${product.stock} em estoque`
                      : 'Indisponível'}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-normal leading-tight">
                {product.name}
              </h1>

              <div className="mt-4 flex items-baseline gap-3 tabular-nums">
                {hasPromo ? (
                  <>
                    <span className="text-2xl font-semibold text-[#D93879]">
                      {formatBRL(product.promoPrice!)}
                    </span>
                    <span className="text-sm text-[#5C6168] line-through">
                      {formatBRL(product.price)}
                    </span>
                  </>
                ) : (
                  <span className="text-2xl font-medium">
                    {formatBRL(product.price)}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C6168] mt-1 tabular-nums">
                {product.installmentsText ||
                  `Em até ${maxInstallments}x de ${formatBRL(effectivePrice / maxInstallments)} sem juros`}
              </p>
            </div>

            {product.description && (
              <p className="text-sm text-[#5C6168] leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Color Selection */}
            {product.colors.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[#5C6168] mb-2.5">
                  Cor: <strong className="text-[#1F2328] font-medium">{activeColor.name}</strong>
                </p>
                <div className="flex items-center gap-3">
                  {product.colors.map((c, idx) => (
                    <button
                      key={`${c.name}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedColorIdx(idx);
                        if (typeof c.imageIndex === 'number' && product.images[c.imageIndex]) {
                          setActiveImageIdx(c.imageIndex);
                        }
                      }}
                      className={`w-7 h-7 rounded-full border transition-all ${
                        idx === selectedColorIdx
                          ? 'ring-2 ring-offset-2 ring-[#1F2328] border-transparent'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      aria-label={c.name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Size Selection */}
            {product.sizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#5C6168]">
                    Tamanho: <strong className="text-[#1F2328] font-medium">{selectedSize}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(!showSizeGuide)}
                    className="inline-flex items-center gap-1.5 text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Guia de medidas
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[48px] h-11 px-4 rounded-full text-xs tracking-wider border transition-colors ${
                        selectedSize === size
                          ? 'bg-[#1F2328] text-white border-[#1F2328]'
                          : 'border-black/20 hover:border-[#1F2328]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                {showSizeGuide && (
                  <div className="mt-3 p-4 rounded-2xl bg-[#EFE6DD]/60 border border-black/10 text-xs text-[#5C6168] leading-relaxed">
                    {product.sizeGuide ||
                      'Tabela de medidas cadastrável pelo administrador no painel da peça.'}
                  </div>
                )}
              </div>
            )}

            {/* Quantity + Primary Buy Action */}
            <div className="flex items-stretch gap-3 pt-2">
              <div className="inline-flex items-center border border-black/20 rounded-full overflow-hidden bg-white">
                <button
                  type="button"
                  aria-label="Diminuir"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-12 flex items-center justify-center hover:bg-black/5"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-mono tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar"
                  onClick={() =>
                    setQuantity((q) =>
                      product.isPreviewOnly ? q + 1 : Math.min(product.stock || 1, q + 1)
                    )
                  }
                  className="w-11 h-12 flex items-center justify-center hover:bg-black/5"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, selectedSize || 'U', activeColor, quantity)}
                className="btn-luxury flex-1 h-12 bg-[#1F2328] text-white text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-40"
              >
                {outOfStock ? 'Produto Esgotado' : 'Adicionar à Sacola'}
              </button>

              <button
                type="button"
                aria-label="Favoritar"
                onClick={() => toggleFavorite(product.id)}
                className="btn-luxury w-12 h-12 rounded-full border border-black/20 bg-white flex items-center justify-center hover:border-[#1F2328]"
              >
                <Heart
                  className={`w-4 h-4 ${isFav ? 'fill-[#D93879] text-[#D93879]' : ''}`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock || buyingNow}
              onClick={handlePayNowSingleProduct}
              className="btn-luxury w-full h-12 border border-[#1F2328] bg-white text-[#1F2328] text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8] hover:text-white hover:border-[#009BA8] disabled:opacity-45 inline-flex items-center justify-center gap-2"
            >
              {buyingNow ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4 stroke-[1.7]" />
              )}
              <span>{buyingNow ? 'Gerando Link de Pagamento...' : 'Pagar Agora via InfinitePay'}</span>
            </button>

            {/* Secondary Actions */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-[#5C6168]">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 hover:text-[#1F2328]"
              >
                <Share2 className="w-3.5 h-3.5" />
                Compartilhar peça
              </button>
              {whatsappProductHref && (
                <a
                  href={whatsappProductHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#009BA8]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Dúvidas pelo WhatsApp
                </a>
              )}
            </div>

            {/* CEP / Shipping Quote */}
            <div className="pt-5 border-t border-black/10 space-y-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#5C6168]">
                <Truck className="w-4 h-4 stroke-[1.5]" />
                <span>Calcular frete pelos Correios</span>
              </div>
              <form onSubmit={handleCheckCep} className="flex gap-2">
                <input
                  type="text"
                  value={cepInput}
                  onChange={(e) => {
                    const formatted = formatCep(e.target.value);
                    setCepInput(formatted);
                    if (formatted.replace(/\D/g, '').length === 8) {
                      runCepQuote(formatted);
                    }
                  }}
                  placeholder="00000-000"
                  maxLength={9}
                  className="w-44 bg-white border border-black/20 rounded-full px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1F2328]"
                />
                <button
                  type="submit"
                  disabled={cepLoading}
                  className="btn-luxury px-6 py-2.5 border border-[#1F2328] text-[11px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white"
                >
                  {cepLoading ? 'Consultando...' : 'Calcular'}
                </button>
              </form>

              {cepLocation && (
                <p className="text-xs text-[#1F2328]">
                  Destino identificado: <strong>{cepLocation}</strong>
                </p>
              )}

              {quotes.length > 0 && (
                <div className="space-y-2 pt-1">
                  {quotes.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between text-xs bg-white border border-black/10 px-3.5 py-2.5"
                    >
                      <span>
                        <strong>{q.carrier}</strong> · {q.service} ({q.estimatedDays} dias úteis)
                      </span>
                      <span className="font-mono tabular-nums font-medium">
                        {formatBRL(q.price)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {shippingMsg && (
                <p className="text-xs text-[#5C6168] bg-[#EFE6DD]/60 p-3 border border-black/10">
                  {shippingMsg}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Complementary Pieces */}
        {complementaryProducts.length > 0 && (
          <section className="mt-20 pt-14 border-t border-black/10">
            <h2 className="font-display text-3xl mb-8">Combine com</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {complementaryProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-20 pt-14 border-t border-black/10">
            <h2 className="font-display text-3xl mb-8">Você também pode gostar</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../../context/StoreContext';
import { formatBRL } from '../../lib/formatters';

export function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedSize(quickViewProduct.sizes[0] || 'M');
      setSelectedColorIdx(0);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const activeColor = quickViewProduct.colors[selectedColorIdx] || {
    name: 'Padrão',
    hex: '#2EC4B6',
    imageIndex: 0,
  };
  const imgIdx = activeColor.imageIndex ?? 0;
  const displayImage = quickViewProduct.images[imgIdx] || quickViewProduct.images[0] || '';
  const hasPromo =
    quickViewProduct.promoPrice != null &&
    quickViewProduct.promoPrice > 0 &&
    quickViewProduct.promoPrice < quickViewProduct.price;
  const outOfStock = !quickViewProduct.isPreviewOnly && quickViewProduct.stock <= 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.22 }}
          className="relative bg-[#FAF8F5] text-[#1F2328] max-w-3xl w-full grid grid-cols-1 md:grid-cols-2 rounded-3xl overflow-hidden z-10 border border-black/10 shadow-2xl"
        >
          <button
            type="button"
            aria-label="Fechar visualização rápida"
            onClick={() => setQuickViewProduct(null)}
            className="btn-luxury absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center hover:bg-white shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="aspect-[3/4] bg-[#EFE6DD]">
            {displayImage && (
              <img
                src={displayImage}
                alt={quickViewProduct.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#5C6168]">
                {quickViewProduct.code} · {quickViewProduct.categorySlug}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl leading-tight">
                {quickViewProduct.name}
              </h3>

              <div className="flex items-baseline gap-3 tabular-nums">
                {hasPromo ? (
                  <>
                    <span className="text-xl font-semibold text-[#D93879]">
                      {formatBRL(quickViewProduct.promoPrice!)}
                    </span>
                    <span className="text-sm text-[#5C6168] line-through">
                      {formatBRL(quickViewProduct.price)}
                    </span>
                  </>
                ) : (
                  <span className="text-xl font-medium">
                    {formatBRL(quickViewProduct.price)}
                  </span>
                )}
              </div>

              {quickViewProduct.description && (
                <p className="text-sm text-[#5C6168] leading-relaxed line-clamp-3">
                  {quickViewProduct.description}
                </p>
              )}

              {/* Colors */}
              {quickViewProduct.colors.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[#5C6168] mb-2">
                    Cor: <span className="text-[#1F2328]">{activeColor.name}</span>
                  </p>
                  <div className="flex items-center gap-2.5">
                    {quickViewProduct.colors.map((c, idx) => (
                      <button
                        key={`${c.name}-${idx}`}
                        type="button"
                        onClick={() => setSelectedColorIdx(idx)}
                        className={`w-6 h-6 rounded-full border transition-all ${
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

              {/* Sizes */}
              {quickViewProduct.sizes.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[#5C6168] mb-2">
                    Tamanho
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {quickViewProduct.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-[44px] h-10 px-3.5 rounded-full text-xs tracking-wider border transition-colors ${
                          selectedSize === size
                            ? 'bg-[#1F2328] text-white border-[#1F2328]'
                            : 'border-black/20 hover:border-[#1F2328]'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 space-y-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addToCart(quickViewProduct, selectedSize || 'U', activeColor, 1);
                  setQuickViewProduct(null);
                }}
                className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-40"
              >
                {outOfStock ? 'Indisponível no estoque' : 'Adicionar à Sacola'}
              </button>
              <Link
                to={`/produto/${quickViewProduct.slug}`}
                onClick={() => setQuickViewProduct(null)}
                className="block text-center text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
              >
                Ver detalhes completos da peça
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { formatBRL } from '../../lib/formatters';
import type { Product } from '../../types';

export function ProductCard({ product }: { product: Product }) {
  const { setQuickViewProduct, addToCart } = useStore();
  const { favoriteIds, toggleFavorite } = useAuth();
  const [hovered, setHovered] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>(() => product.sizes?.[0] || 'U');

  const isFav = favoriteIds.includes(product.id);
  const primaryImage = product.images[activeImageIdx] || product.images[0] || '';
  const hoverImage = product.images[1] || primaryImage;

  const activeColor = product.colors?.[selectedColorIdx] || {
    name: 'Padrão',
    hex: '#2EC4B6',
    imageIndex: 0,
  };

  const hasPromo =
    product.promoPrice != null && product.promoPrice > 0 && product.promoPrice < product.price;
  const outOfStock = !product.isPreviewOnly && product.stock <= 0;

  return (
    <article
      className="group flex flex-col justify-between"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div>
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#EFE6DD] mb-3.5 shadow-xs">
          <Link to={`/produto/${product.slug}`} className="block w-full h-full">
            {primaryImage ? (
              <>
                <img
                  src={primaryImage}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-[opacity,transform] duration-500 ease-out ${
                    hovered && hoverImage !== primaryImage
                      ? 'opacity-0 scale-[1.04]'
                      : 'opacity-100 group-hover:scale-[1.04]'
                  }`}
                />
                {hoverImage && hoverImage !== primaryImage && (
                  <img
                    src={hoverImage}
                    alt={`${product.name} — vista alternativa`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-500 ease-out ${
                      hovered ? 'opacity-100 scale-[1.04]' : 'opacity-0 scale-100'
                    }`}
                  />
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EFE6DD] to-[#FAF8F5] text-xs tracking-[0.2em] uppercase text-[#5C6168]">
                SOUL MARÉA
              </div>
            )}
          </Link>

          {/* Rounded Favorite Button */}
          <button
            type="button"
            aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            onClick={(e) => {
              e.preventDefault();
              toggleFavorite(product.id);
            }}
            className="btn-luxury absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center bg-white/90 text-[#1F2328] hover:bg-white shadow-sm"
          >
            <Heart
              className={`w-4 h-4 stroke-[1.5] transition-colors ${isFav ? 'fill-[#D93879] text-[#D93879]' : ''}`}
            />
          </button>

          {/* Discreet Rounded Quick View Bar on Hover */}
          <div className="absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hidden md:block">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setQuickViewProduct(product);
              }}
              className="btn-luxury w-full py-2 rounded-full bg-white/95 text-[#1F2328] text-[10px] tracking-[0.2em] uppercase font-medium flex items-center justify-center gap-1.5 hover:bg-[#1F2328] hover:text-white shadow-md"
            >
              <Eye className="w-3.5 h-3.5 stroke-[1.5]" />
              Visualização Rápida
            </button>
          </div>
        </div>

        {/* Unboxed Clean Editorial Metadata */}
        <div className="flex flex-col space-y-1.5 px-0.5">
          <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.16em] uppercase text-[#5C6168]">
            <span className="truncate">
              {product.isNew ? 'Novidade' : product.categorySlug.replace(/-/g, ' ')}
            </span>
            {outOfStock && <span className="text-[#D93879] shrink-0">Esgotado</span>}
          </div>

          <Link
            to={`/produto/${product.slug}`}
            className="text-sm sm:text-[15px] font-medium text-[#1F2328] hover:text-[#009BA8] transition-colors leading-snug line-clamp-2"
          >
            {product.name}
          </Link>

          <div className="flex items-baseline gap-2.5 tabular-nums text-sm">
            {hasPromo ? (
              <>
                <span className="font-semibold text-[#D93879]">
                  {formatBRL(product.promoPrice!)}
                </span>
                <span className="text-xs text-[#5C6168] line-through">
                  {formatBRL(product.price)}
                </span>
              </>
            ) : (
              <span className="font-medium text-[#1F2328]">{formatBRL(product.price)}</span>
            )}
          </div>

          {/* Color Swatches */}
          {product.colors && product.colors.length > 0 && (
            <div className="flex items-center gap-2 pt-0.5">
              {product.colors.map((c, idx) => (
                <button
                  key={`${c.name}-${idx}`}
                  type="button"
                  title={c.name}
                  aria-label={`Cor ${c.name}`}
                  onClick={() => {
                    setSelectedColorIdx(idx);
                    if (typeof c.imageIndex === 'number' && product.images[c.imageIndex]) {
                      setActiveImageIdx(c.imageIndex);
                    }
                  }}
                  className={`w-3.5 h-3.5 rounded-full border transition-transform hover:scale-125 ${
                    selectedColorIdx === idx
                      ? 'ring-1 ring-offset-2 ring-[#1F2328] border-transparent scale-110'
                      : 'border-black/20'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          )}

          {/* Compact Size Pills */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {product.sizes.slice(0, 5).map((size) => {
                const active = (selectedSize || product.sizes[0]) === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[28px] h-6 px-2 rounded-full text-[10px] tracking-wider uppercase border transition-colors ${
                      active
                        ? 'bg-[#1F2328] text-white border-[#1F2328]'
                        : 'bg-white/80 text-[#5C6168] border-black/15 hover:border-[#1F2328] hover:text-[#1F2328]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Direct Add to Cart Button */}
      <div className="pt-3 px-0.5">
        <button
          type="button"
          disabled={outOfStock}
          onClick={() =>
            addToCart(product, selectedSize || product.sizes?.[0] || 'U', activeColor, 1)
          }
          className="btn-luxury w-full py-2.5 px-3 bg-[#1F2328] text-white text-[10px] sm:text-[11px] tracking-[0.18em] uppercase font-medium flex items-center justify-center gap-2 hover:bg-[#009BA8] disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <ShoppingBag className="w-3.5 h-3.5 stroke-[1.7] shrink-0" />
          <span>{outOfStock ? 'Esgotado' : 'Adicionar ao Carrinho'}</span>
        </button>
      </div>
    </article>
  );
}

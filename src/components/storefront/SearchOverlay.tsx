import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../../context/StoreContext';
import { formatBRL } from '../../lib/formatters';

export function SearchOverlay() {
  const { isSearchOpen, setIsSearchOpen, products } = useStore();
  const [queryText, setQueryText] = useState('');
  const navigate = useNavigate();

  const matches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.categorySlug.toLowerCase().includes(q) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [products, queryText]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSearchOpen(false);
    navigate(`/pesquisa?q=${encodeURIComponent(queryText.trim())}`);
  }

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <div className="fixed inset-0 z-50">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSearchOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.22 }}
            className="relative bg-[#FAF8F5] text-[#1F2328] border-b border-black/10 z-10"
          >
            <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-8">
              <form onSubmit={handleSubmit} className="flex items-center gap-4 border-b border-[#1F2328]/30 pb-3">
                <Search className="w-5 h-5 stroke-[1.5] text-[#5C6168]" />
                <input
                  type="text"
                  autoFocus
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Buscar biquínis, maiôs, cores ou código da peça..."
                  className="flex-1 bg-transparent text-lg font-display tracking-wide focus:outline-none placeholder:text-[#5C6168]"
                />
                {queryText && (
                  <button
                    type="button"
                    onClick={() => setQueryText('')}
                    className="text-xs uppercase tracking-widest text-[#5C6168] hover:text-[#1F2328]"
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fechar pesquisa"
                  onClick={() => setIsSearchOpen(false)}
                  className="p-2 hover:opacity-70"
                >
                  <X className="w-5 h-5 stroke-[1.5]" />
                </button>
              </form>

              <div className="mt-6">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[11px] tracking-[0.22em] uppercase text-[#5C6168]">
                    {queryText ? `Resultados para "${queryText}"` : 'Destaques SOUL MARÉA'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      navigate(`/pesquisa?q=${encodeURIComponent(queryText.trim())}`);
                    }}
                    className="text-xs underline underline-offset-4 hover:text-[#009BA8]"
                  >
                    Ver página de pesquisa
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-5">
                  {matches.map((p) => (
                    <Link
                      key={p.id}
                      to={`/produto/${p.slug}`}
                      onClick={() => setIsSearchOpen(false)}
                      className="group block"
                    >
                      <div className="aspect-[3/4] bg-[#EFE6DD] overflow-hidden mb-2">
                        {p.images[0] && (
                          <img
                            src={p.images[0]}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        )}
                      </div>
                      <p className="text-xs font-medium line-clamp-1 group-hover:text-[#009BA8]">
                        {p.name}
                      </p>
                      <p className="text-xs text-[#5C6168] tabular-nums mt-0.5">
                        {formatBRL(p.promoPrice && p.promoPrice < p.price ? p.promoPrice : p.price)}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

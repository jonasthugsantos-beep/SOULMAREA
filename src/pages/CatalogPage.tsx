import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/storefront/ProductCard';
import { useStore } from '../context/StoreContext';
import { formatBRL } from '../lib/formatters';

type SortOption = 'recentes' | 'menor-preco' | 'maior-preco' | 'mais-vendidos';

export function CatalogPage() {
  const { slug } = useParams<{ slug?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, collections } = useStore();

  const initialSearch = searchParams.get('q') || '';
  const initialSort = (searchParams.get('ordem') as SortOption) || 'recentes';
  const onlyNovidades = searchParams.get('novidades') === 'true';
  const onlySale = searchParams.get('sale') === 'true';

  const isCategoryRoute = location.pathname.startsWith('/categoria/');
  const isCollectionRoute = location.pathname.startsWith('/colecao/');

  const [selectedCategory, setSelectedCategory] = useState<string>(
    isCategoryRoute && slug ? slug : ''
  );
  const [selectedCollection, setSelectedCollection] = useState<string>(
    isCollectionRoute && slug ? slug : ''
  );
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [maxPrice, setMaxPrice] = useState<number>(1500);
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedCategory(isCategoryRoute && slug ? slug : '');
    setSelectedCollection(isCollectionRoute && slug ? slug : '');
  }, [isCategoryRoute, isCollectionRoute, slug]);

  useEffect(() => {
    setSortBy((searchParams.get('ordem') as SortOption) || 'recentes');
  }, [searchParams]);

  const activeCategorySlug = isCategoryRoute && slug ? slug : selectedCategory;
  const activeCollectionSlug = isCollectionRoute && slug ? slug : selectedCollection;

  const activeCollection = collections.find((c) => c.slug === activeCollectionSlug);
  const activeCategory = categories.find((c) => c.slug === activeCategorySlug);
  const visibleCategories = useMemo(
    () => categories.filter((c) => c.active !== false),
    [categories]
  );

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.sizes.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [products]);

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) =>
      p.colors.forEach((c) => {
        if (!map.has(c.name)) map.set(c.name, c.hex);
      })
    );
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = initialSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isPublished) return false;
      if (activeCategorySlug && p.categorySlug !== activeCategorySlug) return false;
      if (activeCollection && !(p.collectionIds || []).includes(activeCollection.id)) return false;
      if (onlyNovidades && !p.isNew) return false;
      if (onlySale && !(p.promoPrice != null && p.promoPrice < p.price)) return false;
      if (selectedSize && !p.sizes.includes(selectedSize)) return false;
      if (selectedColor && !p.colors.some((c) => c.name === selectedColor)) return false;
      if (onlyAvailable && !p.isPreviewOnly && p.stock <= 0) return false;

      const effectivePrice =
        p.promoPrice != null && p.promoPrice < p.price ? p.promoPrice : p.price;
      if (effectivePrice > maxPrice) return false;

      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.categorySlug.toLowerCase().includes(q) ||
          p.colors.some((c) => c.name.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const priceA = a.promoPrice != null && a.promoPrice < a.price ? a.promoPrice : a.price;
      const priceB = b.promoPrice != null && b.promoPrice < b.price ? b.promoPrice : b.price;
      if (sortBy === 'menor-preco') return priceA - priceB;
      if (sortBy === 'maior-preco') return priceB - priceA;
      if (sortBy === 'mais-vendidos') return (b.salesCount || 0) - (a.salesCount || 0);
      return 0;
    });
  }, [
    products,
    initialSearch,
    activeCategorySlug,
    activeCollection,
    onlyNovidades,
    onlySale,
    selectedSize,
    selectedColor,
    onlyAvailable,
    maxPrice,
    sortBy,
  ]);

  function handleSelectCategory(catSlug: string) {
    if (isCategoryRoute) {
      navigate(catSlug ? `/categoria/${catSlug}` : '/catalogo');
    } else {
      setSelectedCategory(catSlug);
    }
    setMobileFiltersOpen(false);
  }

  function handleSelectCollection(colSlug: string) {
    if (isCollectionRoute) {
      navigate(colSlug ? `/colecao/${colSlug}` : '/catalogo');
    } else {
      setSelectedCollection(colSlug);
    }
    setMobileFiltersOpen(false);
  }

  function resetAllFilters() {
    setSelectedCategory('');
    setSelectedCollection('');
    setSelectedSize('');
    setSelectedColor('');
    setOnlyAvailable(false);
    setMaxPrice(1500);
    setSearchParams({});
    if (isCategoryRoute || isCollectionRoute) {
      navigate('/catalogo');
    }
  }

  const pageTitle = activeCollection
    ? activeCollection.name
    : activeCategory
      ? activeCategory.name
      : onlySale
        ? 'Sale'
        : onlyNovidades
          ? 'Novidades'
          : initialSearch
            ? `Busca: "${initialSearch}"`
            : 'Catálogo MARÉA';

  const headerDescription =
    activeCollection?.description || activeCategory?.description || '';

  const FilterPanel = (
    <div className="space-y-8 text-sm">
      <div>
        <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold mb-3">
          Categorias
        </h3>
        <ul className="space-y-2 text-[#5C6168]">
          <li>
            <button
              type="button"
              onClick={() => handleSelectCategory('')}
              className={`hover:text-[#1F2328] ${!activeCategorySlug ? 'text-[#1F2328] font-medium underline underline-offset-4' : ''}`}
            >
              Todas
            </button>
          </li>
          {visibleCategories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => handleSelectCategory(c.slug)}
                className={`hover:text-[#1F2328] ${activeCategorySlug === c.slug ? 'text-[#1F2328] font-medium underline underline-offset-4' : ''}`}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {collections.length > 0 && (
        <div>
          <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold mb-3">
            Coleções
          </h3>
          <ul className="space-y-2 text-[#5C6168]">
            <li>
              <button
                type="button"
                onClick={() => handleSelectCollection('')}
                className={`hover:text-[#1F2328] ${!activeCollectionSlug ? 'text-[#1F2328] font-medium underline underline-offset-4' : ''}`}
              >
                Todas
              </button>
            </li>
            {collections.map((col) => (
              <li key={col.id}>
                <button
                  type="button"
                  onClick={() => handleSelectCollection(col.slug)}
                  className={`hover:text-[#1F2328] ${activeCollectionSlug === col.slug ? 'text-[#1F2328] font-medium underline underline-offset-4' : ''}`}
                >
                  {col.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {availableSizes.length > 0 && (
        <div>
          <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold mb-3">
            Tamanho
          </h3>
          <div className="flex flex-wrap gap-2">
            {availableSizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSelectedSize(selectedSize === s ? '' : s)}
                className={`min-w-[40px] h-9 px-3 rounded-full text-xs border transition-colors ${
                  selectedSize === s
                    ? 'bg-[#1F2328] text-white border-[#1F2328]'
                    : 'border-black/15 hover:border-[#1F2328]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {availableColors.length > 0 && (
        <div>
          <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold mb-3">
            Cores
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {availableColors.map((c) => (
              <button
                key={c.name}
                type="button"
                title={c.name}
                onClick={() => setSelectedColor(selectedColor === c.name ? '' : c.name)}
                className={`w-6 h-6 rounded-full border ${
                  selectedColor === c.name
                    ? 'ring-2 ring-offset-2 ring-[#1F2328] border-transparent'
                    : 'border-black/20'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold">
            Preço máximo
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5C6168]">
            {formatBRL(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={100}
          max={1500}
          step={50}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#009BA8]"
        />
      </div>

      <label className="flex items-center gap-2.5 text-xs uppercase tracking-wider cursor-pointer">
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => setOnlyAvailable(e.target.checked)}
          className="accent-[#1F2328] w-4 h-4"
        />
        Somente com estoque
      </label>

      <button
        type="button"
        onClick={resetAllFilters}
        className="text-xs underline underline-offset-4 text-[#5C6168] hover:text-[#1F2328]"
      >
        Limpar filtros
      </button>
    </div>
  );

  return (
    <div className="pt-24 md:pt-28 pb-20 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10">
        {/* Editorial Header */}
        <div className="pb-10 border-b border-black/10 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-start gap-4">
            {activeCategory?.imageUrl && !activeCollection && (
              <img
                src={activeCategory.imageUrl}
                alt={activeCategory.name}
                decoding="async"
                referrerPolicy="no-referrer"
                className="hidden sm:block w-16 h-20 rounded-2xl object-cover bg-[#EFE6DD] shrink-0"
              />
            )}
            <div>
              <p className="text-[11px] tracking-[0.25em] uppercase text-[#009BA8] mb-2">
                Moda Praia Feminina
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-normal">{pageTitle}</h1>
              {headerDescription && (
                <p className="text-sm text-[#5C6168] max-w-xl mt-3 leading-relaxed">
                  {headerDescription}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-4">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="btn-luxury lg:hidden inline-flex items-center gap-2 px-5 py-2.5 border border-black/20 text-xs tracking-[0.18em] uppercase"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filtros
            </button>

            <div className="flex items-center gap-3">
              <span className="text-xs text-[#5C6168] tabular-nums">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'peça' : 'peças'}
              </span>
              <select
                aria-label="Ordenar produtos"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent border border-black/20 rounded-full px-4 py-2 text-xs uppercase tracking-wider focus:outline-none focus:border-[#1F2328]"
              >
                <option value="recentes">Mais recentes</option>
                <option value="menor-preco">Menor preço</option>
                <option value="maior-preco">Maior preço</option>
                <option value="mais-vendidos">Mais vendidos</option>
              </select>
            </div>
          </div>
        </div>

        {/* Mobile/Tablet Quick Category Strip */}
        <div className="lg:hidden flex items-center gap-5 overflow-x-auto pb-4 mb-6 border-b border-black/10 text-[11px] uppercase tracking-[0.18em] whitespace-nowrap">
          <button
            type="button"
            onClick={() => handleSelectCategory('')}
            className={`pb-1 transition-colors ${
              !activeCategorySlug
                ? 'text-[#1F2328] font-semibold border-b border-[#1F2328]'
                : 'text-[#5C6168]'
            }`}
          >
            Todas
          </button>
          {visibleCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleSelectCategory(c.slug)}
              className={`pb-1 transition-colors ${
                activeCategorySlug === c.slug
                  ? 'text-[#1F2328] font-semibold border-b border-[#1F2328]'
                  : 'text-[#5C6168]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Desktop Sidebar Filters */}
          <aside className="hidden lg:block lg:col-span-3 pr-6 border-r border-black/10">
            {FilterPanel}
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {filteredProducts.length === 0 ? (
              <div className="py-20 text-center bg-[#EFE6DD]/40 rounded-3xl border border-black/10 p-8">
                <p className="font-display text-2xl mb-2">Nenhuma peça encontrada</p>
                <p className="text-sm text-[#5C6168] mb-6">
                  Tente ajustar ou limpar os filtros aplicados para visualizar mais produtos.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="btn-luxury px-7 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase hover:bg-[#009BA8]"
                >
                  Limpar Filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 sm:gap-x-8">
                {filteredProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileFiltersOpen(false)}
            className="fixed inset-0 bg-black/45"
          />
          <div className="relative w-80 max-w-[85%] h-full bg-[#FAF8F5] p-6 overflow-y-auto z-10">
            <div className="flex items-center justify-between pb-4 border-b border-black/10 mb-6">
              <span className="text-xs tracking-[0.22em] uppercase font-semibold">
                Filtros
              </span>
              <button
                type="button"
                aria-label="Fechar filtros"
                onClick={() => setMobileFiltersOpen(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}

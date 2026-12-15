import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/storefront/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export function FavoritesPage() {
  const { products } = useStore();
  const { favoriteIds } = useAuth();

  const favoriteProducts = products.filter((p) => favoriteIds.includes(p.id));

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        <div className="pb-10 border-b border-black/10 mb-12">
          <p className="text-[11px] tracking-[0.26em] uppercase text-[#D93879] mb-2">
            Wishlist
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-normal">
            Meus Favoritos
          </h1>
        </div>

        {favoriteProducts.length === 0 ? (
          <div className="py-20 text-center bg-[#EFE6DD]/40 border border-black/10 max-w-xl mx-auto p-8">
            <Heart className="w-8 h-8 stroke-[1.25] text-[#5C6168] mx-auto mb-4" />
            <p className="font-display text-2xl mb-2">Nenhuma peça favoritada</p>
            <p className="text-sm text-[#5C6168] mb-6">
              Salve seus biquínis, maiôs e saídas de praia preferidos para acessá-los facilmente depois.
            </p>
            <Link
              to="/catalogo"
              className="btn-luxury inline-block px-7 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase hover:bg-[#009BA8]"
            >
              Explorar Catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 sm:gap-8">
            {favoriteProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function CollectionsPage() {
  const { collections } = useStore();

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10">
        <div className="pb-12 border-b border-black/10 mb-14">
          <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
            Edições Autorais
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-normal">
            Coleções SOUL MARÉA
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          {collections.map((col, idx) => (
            <Link
              key={col.id}
              to={`/colecao/${col.slug}`}
              className="group block"
            >
              <div className="aspect-[4/5] rounded-3xl bg-[#EFE6DD] overflow-hidden mb-5">
                {col.coverImage && (
                  <img
                    src={col.coverImage}
                    alt={col.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                  />
                )}
              </div>
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#D93879] mb-1">
                0{idx + 1}. Coleção
              </p>
              <h2 className="font-display text-3xl mb-2 group-hover:text-[#009BA8] transition-colors">
                {col.name}
              </h2>
              {col.description && (
                <p className="text-sm text-[#5C6168] leading-relaxed mb-4 max-w-lg">
                  {col.description}
                </p>
              )}
              <span className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F2328] text-[10px] tracking-[0.2em] uppercase group-hover:bg-[#1F2328] group-hover:text-white">
                Explorar coleção <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

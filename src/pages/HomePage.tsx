import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '../components/storefront/ProductCard';
import { OfficialInstagramIcon } from '../components/storefront/FloatingSocialButtons';
import { useStore } from '../context/StoreContext';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { DEFAULT_HERO_BANNER, DEFAULT_STYLE_CARDS } from '../lib/editorialDefaults';
import { fetchInstagramFeed } from '../services/apiService';

export function HomePage() {
  const { banners, collections, products, campaigns, settings } = useStore();
  const rootRef = useRevealOnScroll(
    `${collections.length}-${campaigns.length}-${products.length}-${styleCardsLengthKey(settings.styleCards)}`
  );

  const [igFeed, setIgFeed] = useState<
    Array<{ id: string; imageUrl: string; caption?: string; permalink: string }>
  >([]);

  const heroBanner = useMemo(() => {
    const found = banners.find((b) => b.position === 'hero' && b.active);
    return found || DEFAULT_HERO_BANNER;
  }, [banners]);

  const styleCards = useMemo(() => {
    const raw =
      settings.styleCards && settings.styleCards.length > 0
        ? settings.styleCards
        : DEFAULT_STYLE_CARDS;
    return raw
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [settings.styleCards]);

  const newArrivals = useMemo(() => {
    const newOnes = products.filter((p) => p.isNew && p.isPublished);
    return (newOnes.length > 0 ? newOnes : products).slice(0, 6);
  }, [products]);

  const bestSellers = useMemo(() => {
    return products
      .filter((p) => !p.isPreviewOnly && p.isPublished && (p.salesCount || 0) > 0)
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 4);
  }, [products]);

  useEffect(() => {
    let active = true;
    fetchInstagramFeed().then((res) => {
      if (!active) return;
      if (res.configured && res.items.length > 0) {
        setIgFeed(
          res.items.slice(0, 4).map((item) => ({
            id: item.id,
            imageUrl: item.media_type === 'VIDEO' ? item.thumbnail_url || item.media_url : item.media_url,
            caption: item.caption,
            permalink: item.permalink,
          }))
        );
      } else {
        setIgFeed(settings.instagramGallery || []);
      }
    });
    return () => {
      active = false;
    };
  }, [settings.instagramGallery]);

  return (
    <div ref={rootRef} className="bg-[#FAF8F5] text-[#1F2328]">
      {/* 1. Hero Principal Cinematográfico (PatBO / Animale Editorial Style) */}
      <section className="relative h-[88svh] sm:h-[92vh] min-h-[540px] max-h-[960px] w-full overflow-hidden bg-[#1F2328]">
        {heroBanner.videoUrl ? (
          <video
            src={heroBanner.videoUrl}
            autoPlay
            muted
            loop
            playsInline
            poster={heroBanner.desktopImage}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <picture>
            {heroBanner.mobileImage && (
              <source media="(max-width: 767px)" srcSet={heroBanner.mobileImage} />
            )}
            <img
              src={heroBanner.desktopImage || DEFAULT_HERO_BANNER.desktopImage}
              alt={heroBanner.title}
              fetchPriority="high"
              decoding="sync"
              referrerPolicy="no-referrer"
              className="hero-ken-burns absolute inset-0 w-full h-full object-cover object-center"
            />
          </picture>
        )}

        {/* Measured Luxury Editorial Scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/35" />

        <div className="relative z-10 h-full max-w-[1440px] mx-auto px-5 sm:px-10 pb-14 sm:pb-20 flex flex-col justify-end text-white">
          <div className="max-w-2xl space-y-4">
            <p className="hero-reveal text-[11px] tracking-[0.34em] uppercase text-[#F8BBD0]">
              {settings.brandName || 'MARÉA'} · Resortwear Editorial
            </p>
            <h1 className="hero-reveal hero-reveal-delay-1 font-display text-4xl sm:text-6xl lg:text-7xl font-normal leading-[1.03] text-balance">
              {heroBanner.title}
            </h1>
            {heroBanner.subtitle && (
              <p className="hero-reveal hero-reveal-delay-2 text-sm sm:text-base text-white/90 max-w-lg leading-relaxed">
                {heroBanner.subtitle}
              </p>
            )}
            <div className="hero-reveal hero-reveal-delay-3 pt-3 flex flex-wrap items-center gap-3">
              <Link
                to={heroBanner.ctaLink || '/colecoes'}
                className="group btn-luxury inline-flex items-center gap-3 px-7 sm:px-8 py-3.5 bg-white text-[#1F2328] text-[11px] tracking-[0.24em] uppercase font-semibold hover:bg-[#2EC4B6] hover:text-white shadow-lg"
              >
                <span>{heroBanner.ctaText || 'DESCOBRIR COLEÇÃO'}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/catalogo?novidades=true"
                className="group btn-luxury inline-flex items-center gap-2.5 px-6 sm:px-7 py-3.5 border border-white/65 bg-black/25 text-white text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-white hover:text-[#1F2328]"
              >
                <span>Novidades</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PatBO / Animale Signature Category Editorial Strip */}
      {styleCards.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-5 sm:px-10 pt-14 pb-10 md:pt-20 md:pb-12">
          <div className="editorial-reveal flex flex-wrap items-end justify-between gap-4 mb-7 sm:mb-8">
            <div>
              <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-1.5">
                {settings.styleSectionSubtitle || 'Navegue por Estilo'}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-normal">
                {settings.styleSectionTitle || 'Silhuetas de Verão'}
              </h2>
            </div>
            <Link
              to="/catalogo"
              className="group btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F2328]/30 text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white hover:border-[#1F2328]"
            >
              <span>Ver Tudo</span>
              <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>

          <div
            className={`editorial-reveal grid grid-cols-2 gap-3 sm:gap-5 ${
              styleCards.length === 5 ? 'md:grid-cols-5' : 'md:grid-cols-4 sm:gap-6'
            }`}
          >
            {styleCards.map((card, idx) => (
              <Link
                key={card.id}
                to={card.link || '/catalogo'}
                className={`group relative rounded-2xl overflow-hidden bg-[#EFE6DD] block ${
                  styleCards.length === 5 && idx === 4
                    ? 'col-span-2 aspect-[16/10] md:col-span-1 md:aspect-[3/4]'
                    : 'aspect-[3/4]'
                }`}
              >
                {card.imageUrl && (
                  <img
                    src={card.imageUrl}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-700 ease-out"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                <div className="absolute inset-x-3.5 bottom-3.5 sm:inset-x-4 sm:bottom-4 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    {card.subtitle && (
                      <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-white/85 truncate">
                        {card.subtitle}
                      </p>
                    )}
                    <p className="font-display text-xl sm:text-2xl lg:text-[26px] leading-tight truncate">
                      {card.title}
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white/90 text-[#1F2328] flex items-center justify-center shrink-0 group-hover:bg-[#2EC4B6] group-hover:text-white transition-colors duration-300">
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3. Seção Editorial de Coleções (Asymmetric Editorial Layouts) */}
      {collections.length > 0 && (
        <section className="section-defer max-w-[1440px] mx-auto px-5 sm:px-10 py-14 md:py-24">
          <div className="editorial-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-black/10 mb-14">
            <div>
              <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
                Edições Autorais
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-normal">
                Coleções Maréa
              </h2>
            </div>
            <Link
              to="/colecoes"
              className="group btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F2328]/30 text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white hover:border-[#1F2328] whitespace-nowrap self-start sm:self-auto"
            >
              <span>Todas as Coleções</span>
              <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="space-y-16 md:space-y-24">
            {collections.slice(0, 3).map((col, idx) => {
              const reversed = idx % 2 === 1;
              return (
                <div
                  key={col.id}
                  className="editorial-reveal grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center"
                >
                  <div
                    className={`lg:col-span-7 overflow-hidden rounded-3xl bg-[#EFE6DD] ${
                      reversed ? 'lg:order-2' : ''
                    }`}
                  >
                    <Link
                      to={`/colecao/${col.slug}`}
                      className="group block aspect-[4/5] sm:aspect-[16/11] lg:aspect-[4/3] overflow-hidden"
                    >
                      {col.coverImage && (
                        <img
                          src={col.coverImage}
                          alt={col.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700 ease-out"
                        />
                      )}
                    </Link>
                  </div>

                  <div
                    className={`lg:col-span-5 space-y-5 ${
                      reversed ? 'lg:order-1 lg:pr-8' : 'lg:pl-6'
                    }`}
                  >
                    <p className="text-[11px] tracking-[0.24em] uppercase text-[#D93879]">
                      0{idx + 1}. Coleção
                    </p>
                    <h3 className="font-display text-3xl sm:text-5xl font-normal leading-tight">
                      {col.name}
                    </h3>
                    {col.subtitle && (
                      <p className="text-sm uppercase tracking-[0.14em] text-[#5C6168]">
                        {col.subtitle}
                      </p>
                    )}
                    {col.description && (
                      <p className="text-base text-[#5C6168] leading-relaxed max-w-md">
                        {col.description}
                      </p>
                    )}
                    <div className="pt-2">
                      <Link
                        to={`/colecao/${col.slug}`}
                        className="group btn-luxury inline-flex items-center gap-3 px-7 py-3.5 border border-[#1F2328] text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#1F2328] hover:text-white"
                      >
                        <span>Explorar Coleção</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Vitrine de Novidades */}
      <section className="section-defer bg-[#F5F0EA] py-16 md:py-24 border-y border-black/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10">
          <div className="editorial-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
            <div>
              <p className="text-[11px] tracking-[0.26em] uppercase text-[#E85D3F] mb-2">
                Lançamentos
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-normal">
                Novidades
              </h2>
            </div>
            <Link
              to="/catalogo?novidades=true"
              className="group btn-luxury inline-flex items-center gap-2.5 px-6 py-2.5 bg-[#1F2328] text-white text-[10px] tracking-[0.22em] uppercase hover:bg-[#009BA8] self-start sm:self-auto"
            >
              <span>Ver Catálogo Completo</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="editorial-reveal grid grid-cols-2 md:grid-cols-3 gap-x-3.5 gap-y-10 sm:gap-x-8 sm:gap-y-12">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Campanhas Editoriais em Tela Ampla */}
      {campaigns.map((camp) => (
        <section
          key={camp.id}
          className="section-defer editorial-reveal relative w-full min-h-[64vh] sm:min-h-[70vh] flex items-end overflow-hidden bg-[#1F2328]"
        >
          <img
            src={camp.imageUrl}
            alt={camp.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 sm:px-10 py-16 md:py-24 text-white">
            <div className="max-w-xl space-y-4">
              {camp.subtitle && (
                <p className="text-[11px] tracking-[0.28em] uppercase text-[#F8BBD0]">
                  {camp.subtitle}
                </p>
              )}
              <h2 className="font-display text-4xl sm:text-6xl font-normal text-balance">
                {camp.title}
              </h2>
              {camp.description && (
                <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                  {camp.description}
                </p>
              )}
              <div className="pt-2">
                <Link
                  to={camp.ctaLink || '/catalogo'}
                  className="group btn-luxury inline-flex items-center gap-3 px-8 py-3.5 bg-white text-[#1F2328] text-[11px] tracking-[0.22em] uppercase font-semibold hover:bg-[#D93879] hover:text-white shadow-lg"
                >
                  <span>{camp.ctaText || 'Descobrir'}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      ))}

      {/* 6. Mais Vendidos (Estritamente baseado em pedidos reais registrados no banco) */}
      <section className="section-defer max-w-[1440px] mx-auto px-5 sm:px-10 py-16 md:py-24">
        <div className="editorial-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-black/10 mb-10 sm:mb-12">
          <div>
            <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
              Preferidas das Clientes
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-normal">
              Mais Vendidos
            </h2>
          </div>
          <Link
            to="/catalogo?ordem=mais-vendidos"
            className="group btn-luxury inline-flex items-center gap-2 px-5 py-2.5 border border-[#1F2328]/30 text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white hover:border-[#1F2328] self-start sm:self-auto"
          >
            <span>Ordenar por Mais Vendidos</span>
            <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>

        {bestSellers.length > 0 ? (
          <div className="editorial-reveal grid grid-cols-2 lg:grid-cols-4 gap-x-3.5 gap-y-10 sm:gap-x-8">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="editorial-reveal rounded-3xl bg-[#EFE6DD]/50 border border-black/10 p-8 sm:p-10 text-center max-w-2xl mx-auto">
            <p className="font-display text-2xl mb-2">Ranking em tempo real</p>
            <p className="text-sm text-[#5C6168] leading-relaxed">
              Esta seção é calculada automaticamente a partir dos pedidos confirmados no banco de dados. Assim que as primeiras vendas forem registradas, as peças mais vendidas aparecerão aqui.
            </p>
          </div>
        )}
      </section>

      {/* 7. Follow Soul Maréa (@soul_marea) */}
      <section className="section-defer bg-[#FAF8F5] pb-16 md:pb-28">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10">
          <div className="editorial-reveal flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
            <div>
              <p className="text-[11px] tracking-[0.26em] uppercase text-[#D93879] mb-2">
                @soul_marea
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-normal">
                FOLLOW MARÉA
              </h2>
            </div>
            <a
              href={settings.instagramUrl || 'https://www.instagram.com/soul_marea/'}
              target="_blank"
              rel="noreferrer"
              className="btn-luxury inline-flex items-center gap-2.5 px-7 py-3.5 text-white text-[11px] tracking-[0.22em] uppercase font-medium shadow-md self-start sm:self-auto"
              style={{
                background:
                  'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
              }}
            >
              <OfficialInstagramIcon className="w-4 h-4" />
              <span>Seguir no Instagram</span>
            </a>
          </div>

          <div className="editorial-reveal grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {igFeed.map((item) => (
              <a
                key={item.id}
                href={item.permalink || 'https://www.instagram.com/soul_marea/'}
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-square overflow-hidden rounded-2xl bg-[#EFE6DD]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.caption || 'MARÉA Instagram'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between gap-2 p-4 text-white">
                  <p className="text-xs line-clamp-2">{item.caption || '@soul_marea'}</p>
                  <OfficialInstagramIcon className="w-4 h-4 shrink-0" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function styleCardsLengthKey(cards?: Array<{ id: string }>) {
  return cards ? cards.length : 0;
}

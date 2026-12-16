import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, Shield, ShoppingBag, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_NAV_ITEMS } from '../../lib/editorialDefaults';
import { buildWhatsAppSupportLink } from '../../lib/formatters';

export function Header() {
  const { settings, collections, cartCount, setIsCartOpen, setIsSearchOpen } = useStore();
  const { user, isAdmin, favoriteIds } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [noticeIdx, setNoticeIdx] = useState(0);

  const isHome = location.pathname === '/';
  const maxInstallments = settings.installmentMax || 6;

  const notices = [
    `PARCELAMENTO EM ATÉ ${maxInstallments}X SEM JUROS`,
    'EDITIONS VERÃO MARÉA · NOVIDADES NO AR',
    'ATENDIMENTO PERSONALIZADO VIA INSTAGRAM & WHATSAPP',
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNoticeIdx((prev) => (prev + 1) % 3);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMegaMenuOpen(false);
  }, [location.pathname, location.search]);

  const transparentMode = isHome && !scrolled && !megaMenuOpen;
  const navItems = settings.navItems && settings.navItems.length > 0 ? settings.navItems : DEFAULT_NAV_ITEMS;
  const whatsappHref = buildWhatsAppSupportLink(settings);

  return (
    <>
      <header
        onMouseLeave={() => setMegaMenuOpen(false)}
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
          transparentMode
            ? 'bg-gradient-to-b from-black/55 via-black/25 to-transparent text-white border-b border-white/10'
            : 'bg-[#FAF8F5]/95 backdrop-blur-md text-[#1F2328] border-b border-black/10'
        }`}
      >
        {/* Ultra-slim PatBO/Animale Editorial Announcement Strip */}
        <div className="h-7 bg-[#1F2328] text-[#EFE6DD] flex items-center justify-center px-4 text-[9px] sm:text-[10px] tracking-[0.24em] uppercase overflow-hidden">
          <span key={noticeIdx} className="truncate transition-opacity duration-500">
            {notices[noticeIdx]}
          </span>
        </div>

        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-6">
          {/* Mobile menu trigger */}
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              aria-label="Abrir menu"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 rounded-full hover:bg-black/10 transition-colors"
            >
              <Menu className="w-5 h-5 stroke-[1.5]" />
            </button>
          </div>

          {/* Zone 1: Brand Logo + Wordmark */}
          <Link
            to="/"
            className="font-display text-lg sm:text-2xl tracking-[0.22em] sm:tracking-[0.26em] font-medium uppercase whitespace-nowrap shrink-0 flex items-center gap-2.5 sm:gap-3"
          >
            {settings.logoUrl && (
              <img
                src={settings.logoUrl}
                alt={`Logotipo ${settings.brandName || 'MARÉA'}`}
                referrerPolicy="no-referrer"
                className={`h-8 sm:h-9 w-auto object-contain shrink-0 transition-[filter] duration-300 ${
                  transparentMode
                    ? 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] brightness-105'
                    : 'drop-shadow-[0_1px_2px_rgba(31,35,40,0.45)] contrast-115 brightness-95'
                }`}
              />
            )}
            <span>{settings.brandName || 'MARÉA'}</span>
          </Link>

          {/* Zone 2: Desktop Editorial Navigation */}
          <nav className="hidden lg:flex items-center justify-center gap-4 xl:gap-6 text-[10px] xl:text-[11px] tracking-[0.14em] xl:tracking-[0.18em] font-medium uppercase">
            {navItems.map((item) => {
              const isCollectionsTrigger = item.path.includes('/colecoes');
              return (
                <div
                  key={`${item.label}-${item.path}`}
                  onMouseEnter={() => {
                    if (isCollectionsTrigger) setMegaMenuOpen(true);
                    else setMegaMenuOpen(false);
                  }}
                  className="relative py-2 group"
                >
                  <Link
                    to={item.path}
                    className={`whitespace-nowrap shrink-0 transition-opacity hover:opacity-75 relative pb-1 ${
                      item.highlight
                        ? transparentMode
                          ? 'text-[#F8BBD0]'
                          : 'text-[#D93879]'
                        : ''
                    }`}
                  >
                    {item.label}
                    <span className="absolute left-0 right-0 bottom-0 h-[1px] bg-current scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
                  </Link>
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Store Actions */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <button
              type="button"
              aria-label="Pesquisar"
              onClick={() => setIsSearchOpen(true)}
              className="p-2 rounded-full hover:bg-current/10 transition-colors"
            >
              <Search className="w-[18px] h-[18px] stroke-[1.5]" />
            </button>

            <Link
              to="/favoritos"
              aria-label="Favoritos"
              className="relative p-2 rounded-full hover:bg-current/10 transition-colors hidden sm:inline-flex"
            >
              <Heart className="w-[18px] h-[18px] stroke-[1.5]" />
              {favoriteIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 text-[9px] font-mono tabular-nums font-semibold">
                  {favoriteIds.length}
                </span>
              )}
            </Link>

            <Link
              to="/minha-conta"
              aria-label="Minha Conta"
              className="p-2 rounded-full hover:bg-current/10 transition-colors hidden sm:inline-flex items-center gap-1"
            >
              <User className="w-[18px] h-[18px] stroke-[1.5]" />
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                aria-label="Painel Administrativo"
                title="Painel Administrativo"
                className="btn-luxury hidden md:inline-flex items-center gap-1.5 text-[10px] tracking-[0.18em] uppercase px-3.5 py-1.5 border border-current/30 hover:border-current whitespace-nowrap shrink-0"
              >
                <Shield className="w-3 h-3" />
                Admin
              </Link>
            )}

            <button
              type="button"
              aria-label="Abrir sacola"
              onClick={() => setIsCartOpen(true)}
              className="relative px-2.5 py-1.5 rounded-full hover:bg-current/10 transition-colors flex items-center gap-1.5"
            >
              <ShoppingBag className="w-[18px] h-[18px] stroke-[1.5]" />
              <span className="text-[11px] font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Desktop Mega Menu for Collections */}
        <AnimatePresence>
          {megaMenuOpen && collections.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="hidden lg:block bg-[#FAF8F5] text-[#1F2328] border-t border-black/10 border-b border-black/10 shadow-xl"
            >
              <div className="max-w-[1440px] mx-auto px-8 py-8 grid grid-cols-12 gap-8">
                <div className="col-span-3 flex flex-col justify-between border-r border-black/10 pr-6">
                  <div>
                    <p className="text-[11px] tracking-[0.22em] uppercase text-[#5C6168] mb-4">
                      Coleções Maréa
                    </p>
                    <ul className="space-y-3">
                      {collections.map((col) => (
                        <li key={col.id}>
                          <Link
                            to={`/colecao/${col.slug}`}
                            className="text-sm hover:text-[#009BA8] transition-colors block"
                          >
                            {col.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    to="/colecoes"
                    className="btn-luxury inline-flex items-center justify-center px-5 py-2.5 border border-[#1F2328] text-[10px] tracking-[0.2em] uppercase hover:bg-[#1F2328] hover:text-white mt-6 w-fit"
                  >
                    Ver todas as coleções
                  </Link>
                </div>

                <div className="col-span-9 grid grid-cols-3 gap-6">
                  {collections.slice(0, 3).map((col) => (
                    <Link
                      key={col.id}
                      to={`/colecao/${col.slug}`}
                      className="group block"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#EFE6DD] rounded-2xl mb-3">
                        {col.coverImage && (
                          <img
                            src={col.coverImage}
                            alt={col.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          />
                        )}
                      </div>
                      <p className="font-display text-lg">{col.name}</p>
                      {col.subtitle && (
                        <p className="text-xs text-[#5C6168] line-clamp-1">{col.subtitle}</p>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/45"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-[86%] max-w-sm h-full bg-[#FAF8F5] text-[#1F2328] flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="h-16 px-6 flex items-center justify-between border-b border-black/10">
                  <div className="flex items-center gap-2.5">
                    {settings.logoUrl && (
                      <img
                        src={settings.logoUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-7 w-auto object-contain drop-shadow-[0_1px_2px_rgba(31,35,40,0.45)] contrast-115 brightness-95"
                      />
                    )}
                    <span className="font-display text-lg tracking-[0.22em] uppercase">
                      {settings.brandName || 'MARÉA'}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Fechar menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 -mr-2 rounded-full hover:bg-black/5"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 space-y-1">
                  {navItems.map((item) => (
                    <button
                      key={`${item.label}-${item.path}`}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate(item.path);
                      }}
                      className={`w-full text-left py-3.5 border-b border-black/5 text-xs tracking-[0.22em] uppercase flex items-center justify-between ${
                        item.highlight ? 'text-[#D93879] font-semibold' : ''
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <div className="px-6 py-4 space-y-3 border-t border-black/10">
                  <Link
                    to="/minha-conta"
                    className="flex items-center gap-3 py-2 text-sm text-[#1F2328]"
                  >
                    <User className="w-4 h-4 stroke-[1.5]" />
                    <span>{user ? 'Minha Conta' : 'Entrar / Minha Conta'}</span>
                  </Link>
                  <Link
                    to="/favoritos"
                    className="flex items-center gap-3 py-2 text-sm text-[#1F2328]"
                  >
                    <Heart className="w-4 h-4 stroke-[1.5]" />
                    <span>Favoritos ({favoriteIds.length})</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="flex items-center gap-3 py-2 text-sm text-[#009BA8] font-medium"
                    >
                      <Shield className="w-4 h-4 stroke-[1.5]" />
                      <span>Painel Administrativo</span>
                    </Link>
                  )}
                </div>
              </div>

              <div className="p-6 bg-[#EFE6DD]/60 border-t border-black/10 space-y-3">
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-luxury block w-full text-center py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase"
                  >
                    Atendimento WhatsApp
                  </a>
                )}
                <a
                  href={settings.instagramUrl || 'https://www.instagram.com/soul_marea/'}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center text-xs text-[#5C6168] hover:text-[#1F2328]"
                >
                  @soul_marea
                </a>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

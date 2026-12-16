import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CartDrawer } from './components/storefront/CartDrawer';
import { CustomerAuthModal } from './components/storefront/CustomerAuthModal';
import { FloatingSocialButtons } from './components/storefront/FloatingSocialButtons';
import { Footer } from './components/storefront/Footer';
import { Header } from './components/storefront/Header';
import { QuickViewModal } from './components/storefront/QuickViewModal';
import { SearchOverlay } from './components/storefront/SearchOverlay';
import { ToastBanner } from './components/storefront/ToastBanner';
import { VirtualAssistant } from './components/storefront/VirtualAssistant';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { HomePage } from './pages/HomePage';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
    throw lastError;
  });
}

const AccountPage = lazyWithRetry(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AdminPage = lazyWithRetry(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const CartPage = lazyWithRetry(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })));
const CatalogPage = lazyWithRetry(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const CheckoutPage = lazyWithRetry(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const CollectionsPage = lazyWithRetry(() => import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })));
const EditorialInfoPage = lazyWithRetry(() => import('./pages/EditorialInfoPage').then((m) => ({ default: m.EditorialInfoPage })));
const FavoritesPage = lazyWithRetry(() => import('./pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const OrderConfirmationPage = lazyWithRetry(() => import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })));
const ProductDetailPage = lazyWithRetry(() => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));

function RouteFallback() {
  return (
    <div className="min-h-[60vh] bg-[#FAF8F5] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[#009BA8]/25 border-t-[#009BA8] animate-spin" />
    </div>
  );
}

function ScrollToTopAndSeo() {
  const { pathname } = useLocation();
  const { settings } = useStore();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const brand = settings.brandName || 'MARÉA';
    const routeTitles: Record<string, string> = {
      '/': `${brand} — Moda Praia Editorial & Resortwear`,
      '/catalogo': `Catálogo Completo — ${brand}`,
      '/colecoes': `Coleções — ${brand}`,
      '/favoritos': `Favoritos — ${brand}`,
      '/carrinho': `Sacola — ${brand}`,
      '/checkout': `Checkout — ${brand}`,
      '/obrigado': `Confirmação de Pagamento — ${brand}`,
      '/minha-conta': `Minha Conta — ${brand}`,
      '/meus-pedidos': `Histórico de Pedidos — ${brand}`,
      '/institucional': `Institucional — ${brand}`,
      '/contato': `Atendimento — ${brand}`,
      '/politica-de-privacidade': `Política de Privacidade — ${brand}`,
      '/trocas-e-devolucoes': `Trocas e Devoluções — ${brand}`,
      '/entrega': `Informações de Entrega — ${brand}`,
      '/admin': `Administração — ${brand}`,
    };
    document.title = routeTitles[pathname] || `${brand} — Moda Praia Editorial`;
  }, [pathname, settings.brandName]);

  // Preload catalog & product pages in idle time for instantaneous navigation
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const preload = () => {
      import('./pages/CatalogPage');
      import('./pages/CollectionsPage');
      import('./pages/ProductDetailPage');
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(preload);
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}

function StorefrontShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1F2328]">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
      <SearchOverlay />
      <QuickViewModal />
      <CustomerAuthModal />
      <VirtualAssistant />
      <FloatingSocialButtons />
    </div>
  );
}

function AppRoutes() {
  return (
    <>
      <ScrollToTopAndSeo />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/*" element={<AdminPage />} />
          <Route
            path="/"
            element={
              <StorefrontShell>
                <HomePage />
              </StorefrontShell>
            }
          />
          <Route
            path="/catalogo"
            element={
              <StorefrontShell>
                <CatalogPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/categoria/:slug"
            element={
              <StorefrontShell>
                <CatalogPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/colecoes"
            element={
              <StorefrontShell>
                <CollectionsPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/colecao/:slug"
            element={
              <StorefrontShell>
                <CatalogPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/produto/:slug"
            element={
              <StorefrontShell>
                <ProductDetailPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/pesquisa"
            element={
              <StorefrontShell>
                <CatalogPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/favoritos"
            element={
              <StorefrontShell>
                <FavoritesPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/carrinho"
            element={
              <StorefrontShell>
                <CartPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/checkout"
            element={
              <StorefrontShell>
                <CheckoutPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/pedido/:orderNumber"
            element={
              <StorefrontShell>
                <OrderConfirmationPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/obrigado"
            element={
              <StorefrontShell>
                <OrderConfirmationPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/minha-conta"
            element={
              <StorefrontShell>
                <AccountPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/meus-pedidos"
            element={
              <StorefrontShell>
                <AccountPage />
              </StorefrontShell>
            }
          />
          <Route
            path="/institucional"
            element={
              <StorefrontShell>
                <EditorialInfoPage type="institucional" />
              </StorefrontShell>
            }
          />
          <Route
            path="/contato"
            element={
              <StorefrontShell>
                <EditorialInfoPage type="contato" />
              </StorefrontShell>
            }
          />
          <Route
            path="/politica-de-privacidade"
            element={
              <StorefrontShell>
                <EditorialInfoPage type="privacidade" />
              </StorefrontShell>
            }
          />
          <Route
            path="/trocas-e-devolucoes"
            element={
              <StorefrontShell>
                <EditorialInfoPage type="trocas" />
              </StorefrontShell>
            }
          />
          <Route
            path="/entrega"
            element={
              <StorefrontShell>
                <EditorialInfoPage type="entrega" />
              </StorefrontShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ToastBanner />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <StoreProvider>
            <AppRoutes />
          </StoreProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

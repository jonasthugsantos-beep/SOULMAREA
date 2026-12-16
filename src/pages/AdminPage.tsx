import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Eye,
  EyeOff,
  Layout,
  LogOut,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { AdminCmsTab } from '../components/admin/AdminCmsTab';
import { AdminDashboardTab } from '../components/admin/AdminDashboardTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import {
  fetchAllOrdersAdmin,
  fetchCouponsAdmin,
  fetchCustomersAdmin,
  fetchIntegrationSettings,
  fetchPublicBanners,
  fetchPublicCampaigns,
  fetchPublicCategories,
  fetchPublicCollections,
  fetchPublicProducts,
  seedInitialEditorialDataOnce,
  syncMareaCategoriesAdmin,
} from '../services/firestoreService';
import type {
  Banner,
  Campaign,
  Category,
  Collection,
  Coupon,
  CustomerRecord,
  IntegrationSettings,
  Order,
  Product,
} from '../types';

type AdminTab = 'dashboard' | 'products' | 'orders' | 'cms' | 'settings';

export function AdminPage() {
  const { user, authReady, isAdmin, signInAdmin, signInWithGoogle, logout } = useAuth();
  const { settings, showToast, refreshStoreData } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(false);

  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [integrationSettings, setIntegrationSettings] = useState<IntegrationSettings | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [
        prods,
        ords,
        cats,
        cols,
        bans,
        camps,
        cups,
        custs,
        ints,
      ] = await Promise.all([
        fetchPublicProducts(true),
        fetchAllOrdersAdmin(),
        fetchPublicCategories(true),
        fetchPublicCollections(true),
        fetchPublicBanners(true),
        fetchPublicCampaigns(true),
        fetchCouponsAdmin(),
        fetchCustomersAdmin(),
        fetchIntegrationSettings(),
      ]);
      setProducts(prods);
      setOrders(ords);
      setCategories(cats);
      setCollections(cols);
      setBanners(bans);
      setCampaigns(camps);
      setCoupons(cups);
      setCustomers(custs);
      setIntegrationSettings(ints);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    async function initAndLoad() {
      if (!authReady || !isAdmin) return;
      const autoSeedKey = 'soul_marea_auto_seeded_session';
      if (!sessionStorage.getItem(autoSeedKey)) {
        sessionStorage.setItem(autoSeedKey, '1');
        try {
          const seededNow = await seedInitialEditorialDataOnce();
          if (seededNow && active) {
            showToast('Banco de dados e catálogo inicial configurados automaticamente.', 'success');
            await refreshStoreData();
          }
        } catch (err) {
          console.error('Auto-seed error:', err);
        }
      }

      const catSyncKey = 'marea_categories_synced_v2';
      if (!sessionStorage.getItem(catSyncKey)) {
        sessionStorage.setItem(catSyncKey, '1');
        try {
          const currentCats = await fetchPublicCategories(true);
          const requiredSlugs = [
            'biquinis',
            'maios',
            'cangas-e-toalhas',
            'bolsas-de-croche',
            'bones-e-chapeus',
          ];
          const hasLegacy = currentCats.some((c) =>
            ['cat-tops', 'cat-calcinhas', 'cat-conjuntos', 'cat-saidas', 'cat-acessorios'].includes(c.id)
          );
          const missingRequired = requiredSlugs.some(
            (slug) => !currentCats.some((c) => c.slug === slug)
          );
          if (hasLegacy || missingRequired) {
            const changed = await syncMareaCategoriesAdmin();
            if (changed && active) {
              showToast('Categorias atualizadas: Biquínis, Maiôs, Cangas & Toalhas, Bolsas de Crochê e Bonés & Chapéus.', 'success');
              await refreshStoreData();
            }
          }
        } catch (err) {
          console.error('Auto category sync error:', err);
        }
      }

      if (active) {
        await loadAdminData();
      }
    }
    initAndLoad();
    return () => {
      active = false;
    };
  }, [authReady, isAdmin, loadAdminData, refreshStoreData, showToast]);

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await signInAdmin(adminEmail, adminPassword);
      showToast('Acesso administrativo liberado.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao entrar no painel.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleSeedStore() {
    try {
      const ran = await seedInitialEditorialDataOnce();
      if (ran) {
        showToast('Estrutura editorial inicial gravada no Firestore.', 'success');
      } else {
        showToast('A loja já foi inicializada anteriormente.', 'neutral');
      }
      await Promise.all([loadAdminData(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao inicializar.', 'error');
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-[#5C6168]">
        Verificando autenticação administrativa...
      </div>
    );
  }

  if (!user) {
    const needsProviderHint = authError?.includes('Sign-in method');
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 p-8 sm:p-10 space-y-6 shadow-sm">
          <div className="text-center space-y-2">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={`Logotipo ${settings.brandName || 'MARÉA'}`}
                referrerPolicy="no-referrer"
                className="h-11 w-auto mx-auto object-contain drop-shadow-[0_1px_2px_rgba(31,35,40,0.45)] contrast-115 brightness-95"
              />
            ) : (
              <Shield className="w-8 h-8 stroke-[1.4] mx-auto text-[#009BA8]" />
            )}
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#5C6168]">
              {settings.brandName || 'MARÉA'}
            </p>
            <h1 className="font-display text-3xl">Painel Administrativo</h1>
            <p className="text-xs text-[#5C6168]">
              Entre com seu e-mail e senha de administrador para gerenciar a loja.
            </p>
          </div>

          {authError && (
            <div className="bg-[#D93879]/10 border border-[#D93879]/30 text-[#D93879] rounded-2xl p-3.5 text-xs leading-relaxed space-y-2">
              <p>{authError}</p>
              {needsProviderHint && (
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block underline font-medium"
                >
                  Abrir Console Firebase (Ativar E-mail/senha)
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1.5">
                E-mail *
              </label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@x.com"
                className="w-full bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-3 text-sm focus:outline-none focus:border-[#009BA8]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1.5">
                Senha *
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-3 pr-11 text-sm focus:outline-none focus:border-[#009BA8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Mostrar ou ocultar senha"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#5C6168] hover:text-[#1F2328]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="btn-luxury w-full py-3.5 bg-[#1F2328] text-white text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-50"
            >
              {authSubmitting ? 'Entrando...' : 'Entrar no Painel'}
            </button>
          </form>

          <div className="pt-2 border-t border-black/10 space-y-3 text-center">
            <button
              type="button"
              onClick={() => signInWithGoogle().catch((e) => setAuthError(e instanceof Error ? e.message : 'Erro'))}
              className="btn-luxury w-full py-2.5 border border-black/20 text-[11px] tracking-[0.18em] uppercase hover:border-[#1F2328]"
            >
              Entrar com Google
            </button>
            <Link to="/" className="block text-xs underline text-[#5C6168]">
              Voltar à loja pública
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-black/10 p-8 text-center space-y-4">
          <h1 className="font-display text-3xl text-[#D93879]">Acesso Restrito</h1>
          <p className="text-sm text-[#5C6168]">
            A conta <strong>{user.email}</strong> não possui permissão administrativa nesta loja.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => logout()}
              className="btn-luxury px-5 py-2.5 border border-black/20 text-xs uppercase tracking-wider"
            >
              Trocar Conta
            </button>
            <Link
              to="/"
              className="btn-luxury px-5 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider"
            >
              Ir para Loja
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2328]">
      {/* Top Bar */}
      <header className="bg-white border-b border-black/10 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" className="font-display text-xl tracking-[0.22em] uppercase inline-flex items-center gap-2.5">
              {settings.logoUrl && (
                <img
                  src={settings.logoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-8 w-auto object-contain drop-shadow-[0_1px_2px_rgba(31,35,40,0.45)] contrast-115 brightness-95"
                />
              )}
              <span>{settings.brandName || 'MARÉA'}</span>
            </Link>
            <span className="text-xs text-[#5C6168] hidden sm:inline">
              · Painel Administrativo
            </span>
          </div>

          <div className="flex items-center gap-4">
            {!settings.seeded && (
              <button
                type="button"
                onClick={handleSeedStore}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#009BA8] text-white text-[11px] uppercase tracking-wider hover:bg-[#1F2328] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Inicializar Dados Editoriais
              </button>
            )}
            <Link to="/" className="text-xs underline underline-offset-4 hidden sm:inline">
              Ver Loja
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 text-xs text-[#5C6168] hover:text-[#1F2328]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Sidebar / Mobile Scrollable Tabs */}
        <aside className="lg:col-span-2 flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'products', label: 'Produtos', icon: ShoppingBag },
            { id: 'orders', label: 'Pedidos', icon: Package },
            { id: 'cms', label: 'Home & Coleções', icon: Layout },
            { id: 'settings', label: 'Configurações', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`btn-luxury shrink-0 lg:w-full flex items-center gap-2.5 sm:gap-3 px-4 py-2.5 sm:py-3 text-xs uppercase tracking-[0.14em] text-left transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1F2328] text-white'
                    : 'bg-white/70 lg:bg-transparent text-[#5C6168] hover:bg-black/5 hover:text-[#1F2328]'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[1.6] shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Panel */}
        <main className="lg:col-span-10">
          {loading && (
            <p className="text-xs text-[#5C6168] mb-4">Sincronizando dados com Firestore...</p>
          )}

          {activeTab === 'dashboard' && (
            <AdminDashboardTab orders={orders} products={products} />
          )}
          {activeTab === 'products' && (
            <AdminProductsTab
              products={products}
              categories={categories}
              collections={collections}
              onReload={loadAdminData}
            />
          )}
          {activeTab === 'orders' && (
            <AdminOrdersTab orders={orders} onReload={loadAdminData} />
          )}
          {activeTab === 'cms' && (
            <AdminCmsTab
              banners={banners}
              campaigns={campaigns}
              collections={collections}
              categories={categories}
              onReload={loadAdminData}
            />
          )}
          {activeTab === 'settings' && (
            <AdminSettingsTab
              coupons={coupons}
              customers={customers}
              orders={orders}
              integrationSettings={integrationSettings}
              onReload={loadAdminData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

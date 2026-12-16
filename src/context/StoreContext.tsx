import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../lib/firebase';
import {
  DEFAULT_CAMPAIGNS,
  DEFAULT_CATEGORIES,
  DEFAULT_COLLECTIONS,
  DEFAULT_HERO_BANNER,
  DEFAULT_NAV_ITEMS,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_STYLE_CARDS,
  PREVIEW_SHOWCASE_PRODUCTS,
} from '../lib/editorialDefaults';
import {
  fetchPublicBanners,
  fetchPublicCampaigns,
  fetchPublicCategories,
  fetchPublicCollections,
  fetchPublicProducts,
  fetchStoreSettings,
  validateCouponByCode,
} from '../services/firestoreService';
import type {
  Banner,
  Campaign,
  CartItem,
  Category,
  Collection,
  Coupon,
  Product,
  ProductColor,
  StoreSettings,
} from '../types';

const CART_STORAGE_KEY = 'soul_marea_cart_v1';
const STORE_CACHE_KEY = 'soul_marea_store_cache_v2';

interface CachedStoreSnapshot {
  settings?: StoreSettings;
  categories?: Category[];
  collections?: Collection[];
  products?: Product[];
  hasFirestoreProducts?: boolean;
  banners?: Banner[];
  campaigns?: Campaign[];
}

function readStoreCache(): CachedStoreSnapshot {
  try {
    const raw = localStorage.getItem(STORE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CachedStoreSnapshot) : {};
  } catch {
    return {};
  }
}

function writeStoreCache(snapshot: CachedStoreSnapshot) {
  try {
    localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

function readInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface ToastMessage {
  id: number;
  text: string;
  tone?: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  loading: boolean;
  hasFirestoreProducts: boolean;
  settings: StoreSettings;
  categories: Category[];
  collections: Collection[];
  products: Product[];
  banners: Banner[];
  campaigns: Campaign[];
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  appliedCoupon: Coupon | null;
  discountAmount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  isAuthPromptOpen: boolean;
  setIsAuthPromptOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  addToCart: (
    product: Product,
    size: string,
    color: ProductColor,
    quantity?: number
  ) => void;
  removeFromCart: (productId: string, size: string, colorName: string) => void;
  updateCartQuantity: (
    productId: string,
    size: string,
    colorName: string,
    quantity: number
  ) => void;
  clearCart: () => void;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => void;
  refreshStoreData: () => Promise<void>;
  showToast: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
  toast: ToastMessage | null;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const LEGACY_CATEGORY_PATHS = new Set([
  '/categoria/acessorios',
  '/categoria/conjuntos',
  '/categoria/saidas-de-praia',
]);

function mergeStoreSettings(dbSettings: StoreSettings | null): StoreSettings {
  if (!dbSettings) return DEFAULT_STORE_SETTINGS;
  const rawBrand = (dbSettings.brandName || '').trim();
  const upperBrand = rawBrand.toUpperCase();
  const normalizedBrandName =
    !rawBrand || upperBrand === 'SOUL MAREA' || upperBrand === 'SOUL MARÉA'
      ? DEFAULT_STORE_SETTINGS.brandName
      : rawBrand;
  const hasLegacyNav =
    !Array.isArray(dbSettings.navItems) ||
    dbSettings.navItems.length === 0 ||
    dbSettings.navItems.some((item) => LEGACY_CATEGORY_PATHS.has(item.path));
  const hasLegacyStyleCards =
    !Array.isArray(dbSettings.styleCards) ||
    dbSettings.styleCards.length === 0 ||
    dbSettings.styleCards.some((card) => LEGACY_CATEGORY_PATHS.has(card.link));
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...dbSettings,
    brandName: normalizedBrandName,
    logoUrl: dbSettings.logoUrl || DEFAULT_STORE_SETTINGS.logoUrl,
    navItems: hasLegacyNav ? DEFAULT_NAV_ITEMS : dbSettings.navItems,
    paymentMethods: DEFAULT_STORE_SETTINGS.paymentMethods,
    styleSectionSubtitle:
      dbSettings.styleSectionSubtitle !== undefined
        ? dbSettings.styleSectionSubtitle
        : DEFAULT_STORE_SETTINGS.styleSectionSubtitle,
    styleSectionTitle:
      dbSettings.styleSectionTitle !== undefined
        ? dbSettings.styleSectionTitle
        : DEFAULT_STORE_SETTINGS.styleSectionTitle,
    styleCards: hasLegacyStyleCards ? DEFAULT_STYLE_CARDS : dbSettings.styleCards,
    originCep: dbSettings.originCep || DEFAULT_STORE_SETTINGS.originCep,
    correiosPacEnabled:
      dbSettings.correiosPacEnabled !== undefined
        ? dbSettings.correiosPacEnabled
        : DEFAULT_STORE_SETTINGS.correiosPacEnabled,
    correiosSedexEnabled:
      dbSettings.correiosSedexEnabled !== undefined
        ? dbSettings.correiosSedexEnabled
        : DEFAULT_STORE_SETTINGS.correiosSedexEnabled,
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initialCache = useMemo(() => readStoreCache(), []);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(() =>
    mergeStoreSettings(initialCache.settings || null)
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    initialCache.categories && initialCache.categories.length > 0
      ? initialCache.categories
      : DEFAULT_CATEGORIES
  );
  const [collections, setCollections] = useState<Collection[]>(() =>
    initialCache.collections && initialCache.collections.length > 0
      ? initialCache.collections
      : DEFAULT_COLLECTIONS
  );
  const [products, setProducts] = useState<Product[]>(() =>
    initialCache.products && initialCache.products.length > 0
      ? initialCache.products
      : PREVIEW_SHOWCASE_PRODUCTS
  );
  const [hasFirestoreProducts, setHasFirestoreProducts] = useState<boolean>(
    Boolean(initialCache.hasFirestoreProducts)
  );
  const [banners, setBanners] = useState<Banner[]>(() =>
    initialCache.banners && initialCache.banners.length > 0
      ? initialCache.banners
      : [DEFAULT_HERO_BANNER]
  );
  const [campaigns, setCampaigns] = useState<Campaign[]>(() =>
    initialCache.campaigns && initialCache.campaigns.length > 0
      ? initialCache.campaigns
      : DEFAULT_CAMPAIGNS
  );

  const [cart, setCart] = useState<CartItem[]>(() => readInitialCart());
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthPromptOpen, setIsAuthPromptOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  const refreshStoreData = useCallback(async () => {
    setLoading(true);
    try {
      const [dbSettings, dbCategories, dbCollections, dbProducts, dbBanners, dbCampaigns] =
        await Promise.all([
          fetchStoreSettings().catch(() => null),
          fetchPublicCategories(false).catch(() => []),
          fetchPublicCollections(false).catch(() => []),
          fetchPublicProducts(false).catch(() => []),
          fetchPublicBanners(false).catch(() => []),
          fetchPublicCampaigns(false).catch(() => []),
        ]);

      const nextSettings = mergeStoreSettings(dbSettings);
      const dbHasLegacyUnmigratedCats =
        dbCategories.length > 0 &&
        dbCategories.some((c) => c.id === 'cat-conjuntos' || c.id === 'cat-acessorios') &&
        !dbCategories.some((c) => c.slug === 'cangas-e-toalhas');
      const nextCategories =
        dbCategories.length > 0 && !dbHasLegacyUnmigratedCats
          ? dbCategories
          : DEFAULT_CATEGORIES;
      const nextCollections = dbCollections.length > 0 ? dbCollections : DEFAULT_COLLECTIONS;
      const nextHasProducts = dbProducts.length > 0;
      const nextProducts = nextHasProducts ? dbProducts : PREVIEW_SHOWCASE_PRODUCTS;
      const nextBanners = dbBanners.length > 0 ? dbBanners : [DEFAULT_HERO_BANNER];
      const nextCampaigns = dbCampaigns.length > 0 ? dbCampaigns : DEFAULT_CAMPAIGNS;

      setSettings(nextSettings);
      setCategories(nextCategories);
      setCollections(nextCollections);
      setProducts(nextProducts);
      setHasFirestoreProducts(nextHasProducts);
      setBanners(nextBanners);
      setCampaigns(nextCampaigns);

      writeStoreCache({
        settings: nextSettings,
        categories: nextCategories,
        collections: nextCollections,
        products: nextProducts,
        hasFirestoreProducts: nextHasProducts,
        banners: nextBanners,
        campaigns: nextCampaigns,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStoreData();
  }, [refreshStoreData]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const addToCart = useCallback(
    (product: Product, size: string, color: ProductColor, quantity = 1) => {
      const effectiveStock = product.stock > 0 ? product.stock : 0;
      if (effectiveStock <= 0) {
        showToast('Produto indisponível no momento.', 'error');
        return;
      }

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.productId === product.id &&
            i.size === size &&
            i.color.name === color.name
        );
        const imgIndex = color.imageIndex ?? 0;
        const chosenImage = product.images[imgIndex] || product.images[0] || '';

        if (idx >= 0) {
          const nextQty = Math.min(product.stock, prev[idx].quantity + quantity);
          const updated = [...prev];
          updated[idx] = { ...updated[idx], quantity: nextQty, maxStock: product.stock };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            code: product.code,
            name: product.name,
            image: chosenImage,
            price: product.price,
            promoPrice: product.promoPrice,
            size,
            color,
            quantity: Math.min(product.stock, quantity),
            maxStock: product.stock,
          },
        ];
      });

      const loggedUser = auth.currentUser;
      if (loggedUser) {
        setIsCartOpen(true);
        const firstName = (loggedUser.displayName || loggedUser.email || '').split(' ')[0];
        showToast(`Peça adicionada à sua sacola, ${firstName}.`, 'success');
      } else {
        setIsAuthPromptOpen(true);
        showToast('Peça adicionada! Entre ou cadastre-se com 6 dígitos.', 'neutral');
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    (productId: string, size: string, colorName: string) => {
      setCart((prev) =>
        prev.filter(
          (i) =>
            !(
              i.productId === productId &&
              i.size === size &&
              i.color.name === colorName
            )
        )
      );
    },
    []
  );

  const updateCartQuantity = useCallback(
    (productId: string, size: string, colorName: string, quantity: number) => {
      if (quantity <= 0) {
        removeFromCart(productId, size, colorName);
        return;
      }
      setCart((prev) =>
        prev.map((item) => {
          if (
            item.productId === productId &&
            item.size === size &&
            item.color.name === colorName
          ) {
            return { ...item, quantity: Math.min(item.maxStock || 20, quantity) };
          }
          return item;
        })
      );
    },
    [removeFromCart]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const unit =
          item.promoPrice != null && item.promoPrice < item.price
            ? item.promoPrice
            : item.price;
        return sum + unit * item.quantity;
      }, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (cartSubtotal < appliedCoupon.minOrder) return 0;
    if (appliedCoupon.type === 'percentage') {
      return Number(((cartSubtotal * appliedCoupon.value) / 100).toFixed(2));
    }
    return Math.min(cartSubtotal, appliedCoupon.value);
  }, [appliedCoupon, cartSubtotal]);

  const applyCoupon = useCallback(
    async (code: string) => {
      const coupon = await validateCouponByCode(code, cartSubtotal);
      setAppliedCoupon(coupon);
      showToast(`Cupom ${coupon.code} aplicado.`, 'success');
    },
    [cartSubtotal, showToast]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        loading,
        hasFirestoreProducts,
        settings,
        categories,
        collections,
        products,
        banners,
        campaigns,
        cart,
        cartCount,
        cartSubtotal,
        appliedCoupon,
        discountAmount,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        isAuthPromptOpen,
        setIsAuthPromptOpen,
        quickViewProduct,
        setQuickViewProduct,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        applyCoupon,
        removeCoupon,
        refreshStoreData,
        showToast,
        toast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider');
  return ctx;
}

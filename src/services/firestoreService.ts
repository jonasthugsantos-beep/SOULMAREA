import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_BANNERS_DATA,
} from './seedHelpers';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateId } from '../lib/formatters';
import type {
  Banner,
  Campaign,
  CartItem,
  Category,
  Collection,
  Coupon,
  CustomerRecord,
  IntegrationSettings,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ShippingAddress,
  StoreSettings,
} from '../types';

// ---------------------------------------------------------------------------
// Public Storefront Queries (Bounded & Rule-Compliant)
// ---------------------------------------------------------------------------
export async function fetchPublicProducts(includeAllForAdmin = false): Promise<Product[]> {
  const path = 'products';
  try {
    const q = includeAllForAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
      : query(collection(db, path), where('isPublished', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('isPublished', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    const match = snap.docs.find((d) => (d.data() as Product).slug === slug);
    if (!match) return null;
    return { ...(match.data() as Product), id: match.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicCategories(includeAllForAdmin = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = includeAllForAdmin
      ? query(collection(db, path), orderBy('order', 'asc'), limit(50))
      : query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...(d.data() as Category), id: d.id }));
    return list.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicCollections(includeAllForAdmin = false): Promise<Collection[]> {
  const path = 'collections';
  try {
    const q = includeAllForAdmin
      ? query(collection(db, path), orderBy('order', 'asc'), limit(50))
      : query(collection(db, path), where('isPublished', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...(d.data() as Collection), id: d.id }));
    return list.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicBanners(includeAllForAdmin = false): Promise<Banner[]> {
  const path = 'banners';
  try {
    const q = includeAllForAdmin
      ? query(collection(db, path), orderBy('order', 'asc'), limit(30))
      : query(collection(db, path), where('active', '==', true), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...(d.data() as Banner), id: d.id }));
    return list.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicCampaigns(includeAllForAdmin = false): Promise<Campaign[]> {
  const path = 'campaigns';
  try {
    const q = includeAllForAdmin
      ? query(collection(db, path), orderBy('order', 'asc'), limit(30))
      : query(collection(db, path), where('active', '==', true), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...(d.data() as Campaign), id: d.id }));
    return list.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const path = 'settings/store';
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) return null;
    return snap.data() as StoreSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchIntegrationSettings(): Promise<IntegrationSettings | null> {
  const path = 'settings/integrations';
  try {
    const snap = await getDoc(doc(db, 'settings', 'integrations'));
    if (!snap.exists()) return null;
    return snap.data() as IntegrationSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------------------------------------------------------------------
// Coupons & Newsletter
// ---------------------------------------------------------------------------
export async function validateCouponByCode(code: string, subtotal: number): Promise<Coupon> {
  const path = 'coupons';
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    throw new Error('Informe um código de cupom.');
  }
  try {
    const q = query(
      collection(db, path),
      where('active', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const matchedDoc = snap.docs.find(
      (d) => ((d.data() as Coupon).code || '').toUpperCase() === normalized
    );
    if (!matchedDoc) {
      throw new Error('Cupom inválido ou expirado.');
    }
    const coupon = { ...(matchedDoc.data() as Coupon), id: matchedDoc.id };
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      throw new Error('Este cupom já expirou.');
    }
    if (subtotal < coupon.minOrder) {
      throw new Error(`Cupom válido para pedidos a partir de R$ ${coupon.minOrder.toFixed(2)}.`);
    }
    return coupon;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function subscribeNewsletter(email: string, name?: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Informe um e-mail válido.');
  }
  const id = generateId('sub');
  const path = `newsletter/${id}`;
  try {
    await setDoc(doc(db, 'newsletter', id), {
      id,
      email: cleanEmail,
      ...(name ? { name: name.trim().slice(0, 120) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Orders & Atomic Stock-Constrained Checkout Transaction
// ---------------------------------------------------------------------------
export async function createOrderTransaction(params: {
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;
  customerCpf?: string;
  shippingAddress: ShippingAddress;
  items: CartItem[];
  discount: number;
  shippingCost: number;
  shippingMethod: string;
  coupon?: Coupon | null;
  paymentMethod: PaymentMethod;
}): Promise<Order> {
  const orderId = generateId('ord');
  const orderNumber = `SM${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
  const path = `orders/${orderId}`;

  if (params.items.some((item) => item.isPreviewOnly)) {
    throw new Error(
      'Estes itens são da vitrine de apresentação inicial. Acesse /admin e clique em "Inicializar Catálogo Editorial" ou cadastre produtos com estoque real para realizar pedidos.'
    );
  }

  try {
    await runTransaction(db, async (tx) => {
      // 1. Read all product docs first inside transaction (Firestore transaction rule: all reads before writes)
      const productRefs = params.items.map((item) => doc(db, 'products', item.productId));
      const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

      let computedSubtotal = 0;
      const orderItems = [];

      for (let i = 0; i < params.items.length; i++) {
        const cartItem = params.items[i];
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error(`Produto "${cartItem.name}" não encontrado no catálogo.`);
        }
        const productData = snap.data() as Product;
        if (!productData.isPublished) {
          throw new Error(`Produto "${productData.name}" não está disponível para venda.`);
        }
        if (productData.stock < cartItem.quantity) {
          throw new Error(
            `Estoque insuficiente para "${productData.name}". Disponível: ${productData.stock} un.`
          );
        }

        const unitPrice =
          productData.promoPrice != null && productData.promoPrice < productData.price
            ? productData.promoPrice
            : productData.price;
        computedSubtotal += unitPrice * cartItem.quantity;

        orderItems.push({
          productId: productData.id,
          code: productData.code,
          name: productData.name,
          size: cartItem.size,
          colorName: cartItem.color.name,
          colorHex: cartItem.color.hex,
          quantity: cartItem.quantity,
          unitPrice,
          image: cartItem.image || productData.images[0] || '',
        });
      }

      const safeDiscount = Math.min(computedSubtotal, Math.max(0, params.discount));
      const safeShipping = Math.max(0, params.shippingCost);
      const total = Math.max(0, Number((computedSubtotal - safeDiscount + safeShipping).toFixed(2)));

      // 2. Write atomic inventory + product stock decrements
      for (let i = 0; i < params.items.length; i++) {
        const cartItem = params.items[i];
        const snap = productSnaps[i];
        const productData = snap.data() as Product;
        const nextStock = productData.stock - cartItem.quantity;
        const nextSales = (productData.salesCount || 0) + cartItem.quantity;

        tx.set(doc(db, 'inventory', productData.id), {
          productId: productData.id,
          stock: nextStock,
          lastOrderId: orderId,
          updatedAt: serverTimestamp(),
        });

        tx.update(doc(db, 'products', productData.id), {
          stock: nextStock,
          salesCount: nextSales,
          updatedAt: serverTimestamp(),
        });
      }

      // 3. Increment coupon usage if applied
      if (params.coupon?.id) {
        tx.update(doc(db, 'coupons', params.coupon.id), {
          usageCount: (params.coupon.usageCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Create the order document
      const orderPayload = {
        id: orderId,
        orderNumber,
        userId: params.userId || null,
        customerName: params.customerName.trim().slice(0, 140),
        customerEmail: params.customerEmail.trim().toLowerCase().slice(0, 200),
        customerWhatsapp: params.customerWhatsapp.trim().slice(0, 30),
        ...(params.customerCpf ? { customerCpf: params.customerCpf.trim().slice(0, 20) } : {}),
        shippingAddress: {
          cep: params.shippingAddress.cep.slice(0, 12),
          state: params.shippingAddress.state.slice(0, 40),
          city: params.shippingAddress.city.slice(0, 100),
          neighborhood: params.shippingAddress.neighborhood.slice(0, 100),
          street: params.shippingAddress.street.slice(0, 160),
          number: params.shippingAddress.number.slice(0, 30),
          complement: (params.shippingAddress.complement || '').slice(0, 100),
        },
        items: orderItems,
        subtotal: Number(computedSubtotal.toFixed(2)),
        discount: Number(safeDiscount.toFixed(2)),
        shippingCost: Number(safeShipping.toFixed(2)),
        shippingMethod: params.shippingMethod.slice(0, 100),
        total,
        couponCode: params.coupon?.code || null,
        paymentMethod: params.paymentMethod,
        paymentStatus: 'pending' as PaymentStatus,
        status: 'pending' as OrderStatus,
        trackingCode: '',
        statusHistory: [
          {
            status: 'pending',
            note: 'Pedido registrado na loja MARÉA.',
            timestamp: new Date().toISOString(),
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(doc(db, 'orders', orderId), orderPayload);
    });

    const nowIso = new Date().toISOString();
    return {
      id: orderId,
      orderNumber,
      userId: params.userId || null,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      customerWhatsapp: params.customerWhatsapp,
      customerCpf: params.customerCpf,
      shippingAddress: params.shippingAddress,
      items: params.items.map((c) => ({
        productId: c.productId,
        code: c.code,
        name: c.name,
        size: c.size,
        colorName: c.color.name,
        colorHex: c.color.hex,
        quantity: c.quantity,
        unitPrice: c.promoPrice != null && c.promoPrice < c.price ? c.promoPrice : c.price,
        image: c.image,
      })),
      subtotal: params.items.reduce(
        (acc, c) => acc + (c.promoPrice != null && c.promoPrice < c.price ? c.promoPrice : c.price) * c.quantity,
        0
      ),
      discount: params.discount,
      shippingCost: params.shippingCost,
      shippingMethod: params.shippingMethod,
      total:
        params.items.reduce(
          (acc, c) => acc + (c.promoPrice != null && c.promoPrice < c.price ? c.promoPrice : c.price) * c.quantity,
          0
        ) -
        params.discount +
        params.shippingCost,
      couponCode: params.coupon?.code || null,
      paymentMethod: params.paymentMethod,
      paymentStatus: 'pending',
      status: 'pending',
      statusHistory: [
        { status: 'pending', note: 'Pedido registrado na loja MARÉA.', timestamp: nowIso },
      ],
    };
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes('Missing or insufficient permissions') &&
      !error.message.includes('PERMISSION_DENIED')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
    return list.sort((a, b) => {
      const timeA =
        a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
          ? Number((a.createdAt as { seconds: number }).seconds)
          : 0;
      const timeB =
        b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
          ? Number((b.createdAt as { seconds: number }).seconds)
          : 0;
      return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations (Guarded by Firestore isAdmin() rules)
// ---------------------------------------------------------------------------
export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    trackingCode?: string;
    note?: string;
  },
  existingOrder: Order
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const nextHistory = [...(existingOrder.statusHistory || [])];
    if (updates.status && updates.status !== existingOrder.status) {
      nextHistory.push({
        status: updates.status,
        note: updates.note || `Status atualizado para ${updates.status}.`,
        timestamp: new Date().toISOString(),
      });
    } else if (updates.paymentStatus && updates.paymentStatus !== existingOrder.paymentStatus) {
      nextHistory.push({
        status: existingOrder.status,
        note: updates.note || `Pagamento atualizado para ${updates.paymentStatus}.`,
        timestamp: new Date().toISOString(),
      });
    }

    await updateDoc(doc(db, 'orders', orderId), {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.paymentStatus ? { paymentStatus: updates.paymentStatus } : {}),
      ...(updates.trackingCode !== undefined ? { trackingCode: updates.trackingCode } : {}),
      statusHistory: nextHistory.slice(-30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveProductAdmin(product: Omit<Product, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `products/${product.id}`;
  const safeStock = Math.max(0, Math.floor(Number(product.stock) || 0));
  try {
    if (isNewDoc) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'products', product.id), {
        ...product,
        stock: safeStock,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inventory', product.id), {
        productId: product.id,
        stock: safeStock,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      const batch = writeBatch(db);
      batch.update(doc(db, 'products', product.id), {
        slug: product.slug,
        code: product.code,
        name: product.name,
        description: product.description || '',
        price: product.price,
        promoPrice: product.promoPrice ?? null,
        installmentsText: product.installmentsText || '',
        categoryId: product.categoryId || '',
        categorySlug: product.categorySlug,
        collectionIds: product.collectionIds || [],
        sizes: product.sizes,
        colors: product.colors,
        images: product.images,
        stock: safeStock,
        isNew: product.isNew,
        isFeatured: product.isFeatured,
        isPublished: product.isPublished,
        salesCount: product.salesCount || 0,
        sizeGuide: product.sizeGuide || '',
        complementIds: product.complementIds || [],
        seoTitle: product.seoTitle || '',
        seoDescription: product.seoDescription || '',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inventory', product.id), {
        productId: product.id,
        stock: safeStock,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateProductStockAdmin(productId: string, stock: number): Promise<void> {
  const path = `products/${productId}`;
  const safeStock = Math.max(0, Math.min(1000000, Math.floor(Number(stock) || 0)));
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'products', productId), {
      stock: safeStock,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'inventory', productId), {
      productId,
      stock: safeStock,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCollectionAdmin(col: Omit<Collection, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `collections/${col.id}`;
  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'collections', col.id), {
        ...col,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'collections', col.id), {
        name: col.name,
        slug: col.slug,
        subtitle: col.subtitle || '',
        description: col.description || '',
        coverImage: col.coverImage || '',
        isFeatured: col.isFeatured,
        isPublished: col.isPublished,
        order: col.order,
        seoTitle: col.seoTitle || '',
        seoDescription: col.seoDescription || '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCollectionAdmin(collectionId: string): Promise<void> {
  const path = `collections/${collectionId}`;
  try {
    await deleteDoc(doc(db, 'collections', collectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCategoryAdmin(cat: Omit<Category, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `categories/${cat.id}`;
  const cleanSlug = (cat.slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)+/g, '') || cat.id.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const payload = {
    id: cat.id,
    name: cat.name.trim().slice(0, 80),
    slug: cleanSlug.slice(0, 100),
    description: (cat.description || '').trim().slice(0, 500),
    imageUrl: (cat.imageUrl || '').trim().slice(0, 600),
    order: Math.max(0, Math.min(9999, Math.round(Number(cat.order) || 0))),
    active: Boolean(cat.active),
    showInMenu: Boolean(cat.showInMenu),
    seoTitle: (cat.seoTitle || '').trim().slice(0, 120),
    seoDescription: (cat.seoDescription || '').trim().slice(0, 300),
  };

  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'categories', cat.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', cat.id), {
        name: payload.name,
        slug: payload.slug,
        description: payload.description,
        imageUrl: payload.imageUrl,
        order: payload.order,
        active: payload.active,
        showInMenu: payload.showInMenu,
        seoTitle: payload.seoTitle,
        seoDescription: payload.seoDescription,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategoryAdmin(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const LEGACY_CATEGORY_IDS = [
  'cat-tops',
  'cat-calcinhas',
  'cat-conjuntos',
  'cat-saidas',
  'cat-acessorios',
];

const LEGACY_CATEGORY_SLUG_MAP: Record<string, { id: string; slug: string }> = {
  tops: { id: 'cat-biquinis', slug: 'biquinis' },
  calcinhas: { id: 'cat-biquinis', slug: 'biquinis' },
  conjuntos: { id: 'cat-biquinis', slug: 'biquinis' },
  'saidas-de-praia': { id: 'cat-cangas-toalhas', slug: 'cangas-e-toalhas' },
  acessorios: { id: 'cat-bolsas-croche', slug: 'bolsas-de-croche' },
};

export async function syncMareaCategoriesAdmin(options?: {
  forceUpdateNavigation?: boolean;
}): Promise<boolean> {
  const path = 'categories';
  try {
    const data = DEFAULT_BANNERS_DATA();
    const [existingCatsSnap, existingProductsSnap, storeSnap] = await Promise.all([
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'products')),
      getDoc(doc(db, 'settings', 'store')),
    ]);

    const existingCatsMap = new Map<string, Category>();
    existingCatsSnap.docs.forEach((d) => {
      existingCatsMap.set(d.id, { ...(d.data() as Category), id: d.id });
    });

    const batch = writeBatch(db);
    let hasChanges = false;

    // 1. Upsert the 5 canonical categories preserving existing createdAt on updates
    for (const cat of data.categories) {
      const existingCat = existingCatsMap.get(cat.id);
      if (existingCat) {
        const needsUpdate =
          existingCat.name !== cat.name ||
          existingCat.slug !== cat.slug ||
          existingCat.order !== cat.order ||
          existingCat.active !== cat.active ||
          existingCat.showInMenu !== cat.showInMenu ||
          !existingCat.description;
        if (needsUpdate || options?.forceUpdateNavigation) {
          batch.update(doc(db, 'categories', cat.id), {
            name: cat.name,
            slug: cat.slug,
            description: existingCat.description || cat.description || '',
            imageUrl: existingCat.imageUrl || cat.imageUrl || '',
            order: cat.order,
            active: true,
            showInMenu: true,
            updatedAt: serverTimestamp(),
          });
          hasChanges = true;
        }
      } else {
        batch.set(doc(db, 'categories', cat.id), {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description || '',
          imageUrl: cat.imageUrl || '',
          order: cat.order,
          active: true,
          showInMenu: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }
    }

    // 2. Remove legacy default placeholder categories
    for (const legacyId of LEGACY_CATEGORY_IDS) {
      if (existingCatsMap.has(legacyId)) {
        batch.delete(doc(db, 'categories', legacyId));
        hasChanges = true;
      }
    }

    // 3. Remap any existing products using removed legacy slugs
    for (const prodDoc of existingProductsSnap.docs) {
      const prod = prodDoc.data() as Product;
      const mapped = LEGACY_CATEGORY_SLUG_MAP[prod.categorySlug];
      if (mapped) {
        batch.update(doc(db, 'products', prodDoc.id), {
          categoryId: mapped.id,
          categorySlug: mapped.slug,
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }
    }

    // 4. Refresh store navItems & styleCards if they still reference removed categories
    if (storeSnap.exists()) {
      const storeData = storeSnap.data() as StoreSettings;
      const legacyPaths = ['/categoria/acessorios', '/categoria/conjuntos', '/categoria/saidas-de-praia'];
      const navHasLegacy =
        !Array.isArray(storeData.navItems) ||
        storeData.navItems.length === 0 ||
        storeData.navItems.some((item) => legacyPaths.includes(item.path)) ||
        !storeData.navItems.some((item) => item.path === '/categoria/cangas-e-toalhas');
      const cardsHaveLegacy =
        !Array.isArray(storeData.styleCards) ||
        storeData.styleCards.length === 0 ||
        storeData.styleCards.some((card) => legacyPaths.includes(card.link)) ||
        !storeData.styleCards.some((card) => card.link === '/categoria/cangas-e-toalhas');

      if (options?.forceUpdateNavigation || navHasLegacy || cardsHaveLegacy) {
        batch.update(doc(db, 'settings', 'store'), {
          ...(options?.forceUpdateNavigation || navHasLegacy
            ? { navItems: data.storeSettings.navItems }
            : {}),
          ...(options?.forceUpdateNavigation || cardsHaveLegacy
            ? { styleCards: data.storeSettings.styleCards }
            : {}),
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }
    }

    if (hasChanges) {
      await batch.commit();
    }
    return hasChanges;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedDefaultCategoriesAdmin(): Promise<void> {
  await syncMareaCategoriesAdmin({ forceUpdateNavigation: true });
}

export async function saveBannerAdmin(banner: Omit<Banner, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `banners/${banner.id}`;
  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'banners', banner.id), {
        ...banner,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'banners', banner.id), {
        title: banner.title,
        subtitle: banner.subtitle || '',
        ctaText: banner.ctaText || '',
        ctaLink: banner.ctaLink || '',
        desktopImage: banner.desktopImage || '',
        mobileImage: banner.mobileImage || '',
        videoUrl: banner.videoUrl || '',
        position: banner.position,
        active: banner.active,
        order: banner.order,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteBannerAdmin(bannerId: string): Promise<void> {
  const path = `banners/${bannerId}`;
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCampaignAdmin(campaign: Omit<Campaign, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `campaigns/${campaign.id}`;
  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'campaigns', campaign.id), {
        ...campaign,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'campaigns', campaign.id), {
        title: campaign.title,
        subtitle: campaign.subtitle || '',
        description: campaign.description || '',
        imageUrl: campaign.imageUrl,
        ctaText: campaign.ctaText || '',
        ctaLink: campaign.ctaLink || '',
        active: campaign.active,
        order: campaign.order,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCampaignAdmin(campaignId: string): Promise<void> {
  const path = `campaigns/${campaignId}`;
  try {
    await deleteDoc(doc(db, 'campaigns', campaignId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStoreSettingsAdmin(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  const cleanPayload: Record<string, unknown> = {
    brandName: (settings.brandName || 'MARÉA').trim().slice(0, 80),
    logoUrl: (settings.logoUrl || '').trim().slice(0, 600),
    whatsapp: (settings.whatsapp || '').trim().slice(0, 30),
    instagramUrl: (settings.instagramUrl || '').trim().slice(0, 300),
    email: (settings.email || '').trim().slice(0, 200),
    address: (settings.address || '').trim().slice(0, 300),
    supportHours: (settings.supportHours || '').trim().slice(0, 140),
    institutionalText: (settings.institutionalText || '').slice(0, 6000),
    privacyPolicy: (settings.privacyPolicy || '').slice(0, 8000),
    returnsPolicy: (settings.returnsPolicy || '').slice(0, 8000),
    shippingInfo: (settings.shippingInfo || '').slice(0, 4000),
    installmentMax: Math.max(1, Math.min(12, Math.round(Number(settings.installmentMax) || 6))),
    seeded: Boolean(settings.seeded),
    updatedAt: serverTimestamp(),
  };

  if (Array.isArray(settings.navItems)) {
    cleanPayload.navItems = settings.navItems.slice(0, 12).map((item) => ({
      label: String(item.label || '').slice(0, 60),
      path: String(item.path || '/').slice(0, 200),
      highlight: Boolean(item.highlight),
    }));
  }
  if (Array.isArray(settings.instagramGallery)) {
    cleanPayload.instagramGallery = settings.instagramGallery.slice(0, 18).map((item) => ({
      id: String(item.id || generateId('ig')),
      imageUrl: String(item.imageUrl || '').slice(0, 600),
      caption: String(item.caption || '').slice(0, 200),
      permalink: String(item.permalink || 'https://www.instagram.com/soul_marea/').slice(0, 300),
      mediaType: item.mediaType || 'IMAGE',
    }));
  }
  if (settings.styleSectionSubtitle !== undefined) {
    cleanPayload.styleSectionSubtitle = String(settings.styleSectionSubtitle || '').slice(0, 120);
  }
  if (settings.styleSectionTitle !== undefined) {
    cleanPayload.styleSectionTitle = String(settings.styleSectionTitle || '').slice(0, 140);
  }
  if (Array.isArray(settings.styleCards)) {
    cleanPayload.styleCards = settings.styleCards.slice(0, 12).map((card, idx) => ({
      id: String(card.id || `style-${idx + 1}`),
      title: String(card.title || '').slice(0, 80),
      subtitle: String(card.subtitle || '').slice(0, 120),
      link: String(card.link || '/catalogo').slice(0, 300),
      imageUrl: String(card.imageUrl || '').slice(0, 600),
      order: Math.max(0, Math.round(Number(card.order ?? idx + 1) || 0)),
      active: card.active !== false,
    }));
  }
  if (Array.isArray(settings.paymentMethods)) {
    cleanPayload.paymentMethods = settings.paymentMethods.slice(0, 10).map((m) => String(m));
  }
  if (settings.originCep !== undefined) {
    cleanPayload.originCep = String(settings.originCep || '01001-000').trim().slice(0, 12);
  }
  if (settings.correiosPacEnabled !== undefined) {
    cleanPayload.correiosPacEnabled = Boolean(settings.correiosPacEnabled);
  }
  if (settings.correiosSedexEnabled !== undefined) {
    cleanPayload.correiosSedexEnabled = Boolean(settings.correiosSedexEnabled);
  }

  try {
    await setDoc(doc(db, 'settings', 'store'), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveIntegrationSettingsAdmin(settings: IntegrationSettings): Promise<void> {
  const path = 'settings/integrations';
  try {
    await setDoc(doc(db, 'settings', 'integrations'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCouponsAdmin(): Promise<Coupon[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Coupon), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCouponAdmin(coupon: Omit<Coupon, 'createdAt' | 'updatedAt'>, isNewDoc: boolean): Promise<void> {
  const path = `coupons/${coupon.id}`;
  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'coupons', coupon.id), {
        ...coupon,
        code: coupon.code.toUpperCase(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'coupons', coupon.id), {
        code: coupon.code.toUpperCase(),
        type: coupon.type,
        value: coupon.value,
        minOrder: coupon.minOrder,
        active: coupon.active,
        expiresAt: coupon.expiresAt || null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCouponAdmin(couponId: string): Promise<void> {
  const path = `coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomersAdmin(): Promise<CustomerRecord[]> {
  const path = 'customers';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ ...(d.data() as CustomerRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizeProductForSeed(p: Product) {
  return {
    id: p.id,
    slug: p.slug,
    code: p.code,
    name: p.name,
    description: p.description || '',
    price: p.price,
    promoPrice: p.promoPrice ?? null,
    installmentsText: p.installmentsText || '',
    categoryId: p.categoryId || '',
    categorySlug: p.categorySlug,
    collectionIds: p.collectionIds || [],
    sizes: p.sizes,
    colors: p.colors,
    images: p.images,
    stock: Math.max(1, Math.round(p.stock || 20)),
    isNew: Boolean(p.isNew),
    isFeatured: Boolean(p.isFeatured),
    isPublished: true,
    salesCount: Math.max(0, Math.round(p.salesCount || 0)),
    sizeGuide: p.sizeGuide || '',
    complementIds: p.complementIds || [],
    seoTitle: p.seoTitle || '',
    seoDescription: p.seoDescription || '',
  };
}

export async function seedInitialEditorialDataOnce(): Promise<boolean> {
  const storeRef = doc(db, 'settings', 'store');
  try {
    const [storeSnap, existingProductsSnap] = await Promise.all([
      getDoc(storeRef),
      getDocs(query(collection(db, 'products'), limit(1))),
    ]);

    const alreadySeededStore =
      storeSnap.exists() && Boolean((storeSnap.data() as StoreSettings).seeded);
    const hasProducts = !existingProductsSnap.empty;

    if (alreadySeededStore && hasProducts) {
      return false;
    }

    const data = DEFAULT_BANNERS_DATA();
    const batch = writeBatch(db);

    if (!alreadySeededStore) {
      batch.set(storeRef, {
        ...data.storeSettings,
        seeded: true,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'settings', 'integrations'), {
        originCep: data.storeSettings.originCep || '01001-000',
        correiosPacEnabled: true,
        correiosSedexEnabled: true,
        infinitePayEnabled: true,
        instagramEmbedMode: 'gallery',
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'banners', data.heroBanner.id), {
        ...data.heroBanner,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const cat of data.categories) {
        batch.set(doc(db, 'categories', cat.id), {
          ...cat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const col of data.collections) {
        batch.set(doc(db, 'collections', col.id), {
          ...col,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const camp of data.campaigns) {
        batch.set(doc(db, 'campaigns', camp.id), {
          ...camp,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (!hasProducts) {
      for (const prod of data.products) {
        const cleanProd = sanitizeProductForSeed(prod);
        batch.set(doc(db, 'products', cleanProd.id), {
          ...cleanProd,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'inventory', cleanProd.id), {
          productId: cleanProd.id,
          stock: cleanProd.stock,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/store');
  }
}

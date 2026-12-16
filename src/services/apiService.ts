import {
  calculateCorreiosQuotes,
  isValidBrazilianCep,
} from '../lib/correiosCalculator';
import { auth } from '../lib/firebase';
import type { ServerIntegrationHealth, ShippingQuote } from '../types';

export async function fetchServerHealth(): Promise<ServerIntegrationHealth | null> {
  try {
    const resp = await fetch('/api/health');
    if (!resp.ok) return null;
    const data = (await resp.json()) as { integrations?: ServerIntegrationHealth };
    return data.integrations || null;
  } catch {
    return null;
  }
}

export async function compressImageFileToDataUrl(
  file: Blob,
  maxDimension = 960,
  quality = 0.84
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxDimension) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxDimension) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível.');
    ctx.drawImage(img, 0, 0, w, h);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 260000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadMediaFile(
  file: File | Blob,
  options?: { filename?: string; allowInlineFallback?: boolean }
): Promise<{
  url: string;
  storage: string;
  notice?: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Autenticação administrativa necessária para enviar imagens.');
  }
  const token = await user.getIdToken();
  const resolvedName =
    options?.filename || (file instanceof File ? file.name : 'soul-marea-modelo.jpg');
  const resolvedType = file.type || 'image/jpeg';

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  try {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        filename: resolvedName,
        contentType: resolvedType,
        base64Data,
      }),
    });

    const data = (await resp.json()) as {
      url?: string;
      storage?: string;
      notice?: string;
      error?: string;
    };
    if (resp.ok && data.url) {
      return { url: data.url, storage: data.storage || 'server', notice: data.notice };
    }
    if (!options?.allowInlineFallback) {
      throw new Error(data.error || 'Falha no upload da imagem.');
    }
  } catch (err) {
    if (!options?.allowInlineFallback) {
      throw err instanceof Error ? err : new Error('Falha no upload da imagem.');
    }
  }

  // Fallback for Vercel without BLOB_READ_WRITE_TOKEN: store optimized JPEG directly in product doc
  const compactDataUrl = await compressImageFileToDataUrl(file, 900, 0.84);
  return {
    url: compactDataUrl,
    storage: 'inline-optimized',
    notice: 'Imagem otimizada salva diretamente no catálogo.',
  };
}

export async function lookupCep(cep: string): Promise<{
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}> {
  const clean = cep.replace(/\D/g, '');
  if (!isValidBrazilianCep(clean)) {
    throw new Error('CEP inválido. Informe 8 dígitos válidos.');
  }

  try {
    const resp = await fetch(`/api/cep/${encodeURIComponent(clean)}`);
    if (resp.ok) {
      const data = (await resp.json()) as {
        cep?: string;
        street?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
      };
      return {
        cep: data.cep || clean,
        street: data.street || '',
        neighborhood: data.neighborhood || '',
        city: data.city || '',
        state: data.state || '',
      };
    }
    if (resp.status === 404) {
      throw new Error('CEP não encontrado.');
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'CEP não encontrado.') {
      throw err;
    }
  }

  // Client fallback via ViaCEP / BrasilAPI if backend is momentarily unreachable
  try {
    const viaResp = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (viaResp.ok) {
      const data = (await viaResp.json()) as {
        erro?: boolean;
        cep?: string;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        throw new Error('CEP não encontrado.');
      }
      return {
        cep: data.cep || clean,
        street: data.logradouro || '',
        neighborhood: data.bairro || '',
        city: data.localidade || '',
        state: data.uf || '',
      };
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'CEP não encontrado.') {
      throw err;
    }
  }

  try {
    const brResp = await fetch(`https://brasilapi.com.br/api/cep/v2/${clean}`);
    if (brResp.ok) {
      const data = (await brResp.json()) as {
        cep?: string;
        street?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
      };
      return {
        cep: data.cep || clean,
        street: data.street || '',
        neighborhood: data.neighborhood || '',
        city: data.city || '',
        state: data.state || '',
      };
    }
  } catch {
    // ignore and return empty-city fallback so Correios quote still computes by CEP zone
  }

  return {
    cep: clean,
    street: '',
    neighborhood: '',
    city: '',
    state: '',
  };
}

export async function quoteShipping(params: {
  destinationCep: string;
  originCep?: string;
  itemsCount: number;
  subtotal: number;
  pacEnabled?: boolean;
  sedexEnabled?: boolean;
}): Promise<{
  configured: boolean;
  quotes: ShippingQuote[];
  message?: string;
}> {
  const cleanDest = params.destinationCep.replace(/\D/g, '');
  if (!isValidBrazilianCep(cleanDest)) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  try {
    const resp = await fetch('/api/shipping/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        configured?: boolean;
        quotes?: ShippingQuote[];
        message?: string;
      };
      if (Array.isArray(data.quotes) && data.quotes.length > 0) {
        return {
          configured: true,
          quotes: data.quotes,
          message: data.message,
        };
      }
    }
  } catch {
    // transparent fallback to deterministic local Correios calculation
  }

  const localQuotes = calculateCorreiosQuotes(params);
  return {
    configured: true,
    quotes: localQuotes,
  };
}

export async function createPaymentCheckout(payload: {
  orderId?: string;
  orderNumber?: string;
  customerEmail?: string;
  customerName?: string;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
  shippingCost?: number;
  discount?: number;
  redirectPath?: string;
}): Promise<{
  configured: boolean;
  provider: string;
  orderNsu: string;
  checkoutUrl: string;
}> {
  const resp = await fetch('/api/payments/create-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    configured?: boolean;
    provider?: string;
    orderNsu?: string;
    url?: string;
    checkoutUrl?: string;
    error?: string;
  };

  const finalUrl = data.checkoutUrl || data.url;
  if (!resp.ok || !finalUrl) {
    throw new Error(
      data.error || 'Não foi possível gerar o link de pagamento. Tente novamente.'
    );
  }

  return {
    configured: Boolean(data.configured),
    provider: data.provider || 'infinite_pay',
    orderNsu: data.orderNsu || '',
    checkoutUrl: finalUrl,
  };
}

export async function verifyInfinitePayPayment(params: {
  order_nsu: string;
  transaction_nsu?: string;
  slug?: string;
}): Promise<{
  verified: boolean;
  paid: boolean;
  pending?: boolean;
  status: string;
  amount?: number;
  paidAmount?: number;
  installments?: number;
  captureMethod?: string;
  message?: string;
}> {
  const resp = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    verified?: boolean;
    paid?: boolean;
    pending?: boolean;
    status?: string;
    amount?: number;
    paidAmount?: number;
    installments?: number;
    captureMethod?: string;
    message?: string;
    error?: string;
  };

  if (!resp.ok && !data.pending) {
    throw new Error(data.error || 'Não foi possível verificar o status do pagamento.');
  }

  return {
    verified: Boolean(data.verified),
    paid: Boolean(data.paid),
    pending: data.pending,
    status: data.status || (data.paid ? 'paid' : 'pending'),
    amount: data.amount,
    paidAmount: data.paidAmount,
    installments: data.installments,
    captureMethod: data.captureMethod,
    message: data.message,
  };
}

export async function fetchInstagramFeed(): Promise<{
  configured: boolean;
  items: Array<{
    id: string;
    caption?: string;
    media_type: string;
    media_url: string;
    permalink: string;
    thumbnail_url?: string;
  }>;
}> {
  try {
    const resp = await fetch('/api/instagram/feed');
    if (!resp.ok) return { configured: false, items: [] };
    return (await resp.json()) as {
      configured: boolean;
      items: Array<{
        id: string;
        caption?: string;
        media_type: string;
        media_url: string;
        permalink: string;
        thumbnail_url?: string;
      }>;
    };
  } catch {
    return { configured: false, items: [] };
  }
}

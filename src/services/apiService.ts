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

export async function uploadMediaFile(file: File): Promise<{
  url: string;
  storage: string;
  notice?: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Autenticação administrativa necessária para enviar imagens.');
  }
  const token = await user.getIdToken();

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });

  const resp = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
      base64Data,
    }),
  });

  const data = (await resp.json()) as {
    url?: string;
    storage?: string;
    notice?: string;
    error?: string;
  };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'Falha no upload da imagem.');
  }
  return { url: data.url, storage: data.storage || 'server', notice: data.notice };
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
  orderId: string;
  orderNumber: string;
  paymentMethod: string;
  customerEmail: string;
  customerName: string;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
  shippingCost: number;
  discount: number;
}): Promise<{
  configured: boolean;
  provider: string;
  checkoutUrl?: string;
  preferenceId?: string;
  message?: string;
}> {
  try {
    const resp = await fetch('/api/payments/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await resp.json()) as {
      configured?: boolean;
      provider?: string;
      checkoutUrl?: string;
      preferenceId?: string;
      message?: string;
      error?: string;
    };
    if (!resp.ok) {
      throw new Error(data.error || 'Erro ao iniciar pagamento.');
    }
    return {
      configured: Boolean(data.configured),
      provider: data.provider || payload.paymentMethod,
      checkoutUrl: data.checkoutUrl,
      preferenceId: data.preferenceId,
      message: data.message,
    };
  } catch {
    return {
      configured: false,
      provider: payload.paymentMethod,
      message:
        'Pedido salvo no sistema! Aguardando confirmação ou configuração de gateway de pagamento online.',
    };
  }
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

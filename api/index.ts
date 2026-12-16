import crypto from 'node:crypto';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ORIGIN_CEP = '01001-000';
const DEFAULT_INFINITEPAY_HANDLE = 'aline-almeida-wpi';

interface VercelRequest extends IncomingMessage {
  url?: string;
  method?: string;
  body?: unknown;
}

interface CorreiosQuote {
  id: string;
  carrier: string;
  service: string;
  price: number;
  estimatedDays: number;
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function sendText(res: ServerResponse, statusCode: number, contentType: string, body: string) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', contentType);
  res.end(body);
}

async function readRequestBody(req: VercelRequest): Promise<{ parsed: Record<string, unknown>; raw: string }> {
  try {
    if (req.body !== undefined && req.body !== null) {
      if (typeof req.body === 'string') {
        try {
          const parsed = JSON.parse(req.body) as Record<string, unknown>;
          return { parsed: parsed && typeof parsed === 'object' ? parsed : {}, raw: req.body };
        } catch {
          return { parsed: {}, raw: req.body };
        }
      }
      if (Buffer.isBuffer(req.body)) {
        const raw = req.body.toString('utf-8');
        try {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          return { parsed: parsed && typeof parsed === 'object' ? parsed : {}, raw };
        } catch {
          return { parsed: {}, raw };
        }
      }
      if (typeof req.body === 'object') {
        const obj = req.body as Record<string, unknown>;
        return { parsed: obj, raw: JSON.stringify(obj) };
      }
    }
  } catch {
    // fallback to raw stream reading below
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 10 * 1024 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  if (!raw.trim()) {
    return { parsed: {}, raw: '' };
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return { parsed: parsed && typeof parsed === 'object' ? parsed : {}, raw };
  } catch {
    return { parsed: {}, raw };
  }
}

function isValidBrazilianCep(cep: string): boolean {
  const digits = (cep || '').replace(/\D/g, '');
  if (digits.length !== 8) return false;
  if (/^(\d)\1{7}$/.test(digits)) return false;
  return true;
}

function getCorreiosZone(cep: string): number {
  const d = cep.replace(/\D/g, '').padStart(8, '0');
  const p1 = Number(d[0]);
  const p2 = Number(d.slice(0, 2));
  if (p1 === 0) return 0;
  if (p1 === 1) return 1;
  if (p2 >= 20 && p2 <= 28) return 2;
  if (p2 >= 29 && p2 <= 39) return 3;
  if (p1 === 8 || p1 === 9) return 4;
  if (p1 === 7) return 5;
  if (p1 === 4 || p1 === 5) return 6;
  return 7;
}

const DISTANCE_MATRIX: number[][] = [
  [0, 1, 2, 2, 3, 3, 4, 5],
  [1, 0, 2, 2, 3, 3, 4, 5],
  [2, 2, 0, 1, 3, 3, 4, 5],
  [2, 2, 1, 0, 3, 2, 3, 4],
  [3, 3, 3, 3, 0, 3, 5, 6],
  [3, 3, 3, 2, 3, 0, 3, 4],
  [4, 4, 4, 3, 5, 3, 0, 3],
  [5, 5, 5, 4, 6, 4, 3, 0],
];

function calculateCorreiosQuotes(params: {
  destinationCep: string;
  originCep?: string;
  itemsCount?: number;
  subtotal?: number;
  pacEnabled?: boolean;
  sedexEnabled?: boolean;
}): CorreiosQuote[] {
  const dest = (params.destinationCep || '').replace(/\D/g, '');
  const orig = (params.originCep || DEFAULT_ORIGIN_CEP).replace(/\D/g, '');
  if (!isValidBrazilianCep(dest)) return [];

  const origValid = isValidBrazilianCep(orig) ? orig : DEFAULT_ORIGIN_CEP.replace(/\D/g, '');
  const zOrig = getCorreiosZone(origValid);
  const zDest = getCorreiosZone(dest);
  const distanceTier = DISTANCE_MATRIX[zOrig]?.[zDest] ?? 3;
  const samePrefix = dest.slice(0, 3) === origValid.slice(0, 3);
  const qty = Math.max(1, Math.min(30, Math.round(params.itemsCount || 1)));
  const extraKgSteps = Math.max(0, Math.ceil((qty * 0.25 - 0.3) / 0.5));
  const declaredValue = Math.max(0, Number(params.subtotal || 0));
  const adValorem = declaredValue > 50 ? Number(((declaredValue - 50) * 0.01).toFixed(2)) : 0;

  const pacBaseByTier = [19.9, 22.5, 25.9, 29.9, 34.9, 41.9, 48.9];
  const sedexBaseByTier = [24.9, 29.9, 36.9, 44.9, 54.9, 66.9, 79.9];
  const pacDaysByTier = [4, 5, 6, 8, 9, 11, 14];
  const sedexDaysByTier = [1, 2, 3, 4, 5, 6, 7];

  const pacPrice = Number(
    (
      (samePrefix ? 16.9 : pacBaseByTier[distanceTier]) +
      extraKgSteps * (2.5 + distanceTier * 0.8) +
      adValorem
    ).toFixed(2)
  );
  const sedexPrice = Number(
    (
      (samePrefix ? 21.9 : sedexBaseByTier[distanceTier]) +
      extraKgSteps * (4.0 + distanceTier * 1.4) +
      adValorem * 1.15
    ).toFixed(2)
  );

  const quotes: CorreiosQuote[] = [];
  if (params.pacEnabled !== false) {
    quotes.push({
      id: 'correios-pac',
      carrier: 'Correios',
      service: 'PAC',
      price: pacPrice,
      estimatedDays: samePrefix ? 3 : pacDaysByTier[distanceTier],
    });
  }
  if (params.sedexEnabled !== false) {
    quotes.push({
      id: 'correios-sedex',
      carrier: 'Correios',
      service: 'SEDEX',
      price: sedexPrice,
      estimatedDays: samePrefix ? 1 : sedexDaysByTier[distanceTier],
    });
  }
  return quotes;
}

function loadFirebaseConfig(): { apiKey?: string } | null {
  try {
    const candidates = [
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      path.resolve(currentDir, '../firebase-applet-config.json'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf-8')) as { apiKey?: string };
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(authHeader: string | string[] | undefined): Promise<{
  valid: boolean;
  email?: string;
  emailVerified?: boolean;
}> {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) {
    return { valid: false };
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return { valid: false };
  }
  const fbConfig = loadFirebaseConfig();
  if (!fbConfig?.apiKey) {
    return { valid: false };
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return { valid: false };
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return { valid: false };
    return {
      valid: true,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return { valid: false };
  }
}

function buildInfinitePayItemsInCentavos(
  rawItems: Array<{ name?: string; description?: string; quantity: number; unitPrice?: number; price?: number }>,
  shippingCost = 0,
  discount = 0
): Array<{ quantity: number; price: number; description: string }> | null {
  const parsedItems: Array<{ description: string; quantity: number; unitCents: number }> = [];

  for (const item of rawItems) {
    const desc = String(item.description || item.name || '').trim().slice(0, 120);
    const qty = Math.round(Number(item.quantity));
    const rawPrice = item.unitPrice !== undefined ? Number(item.unitPrice) : Number(item.price);
    const unitCents =
      item.unitPrice !== undefined ? Math.round(rawPrice * 100) : Math.round(rawPrice);

    if (!desc || !Number.isFinite(qty) || qty < 1 || qty > 100 || !Number.isFinite(unitCents) || unitCents <= 0) {
      return null;
    }
    parsedItems.push({ description: desc, quantity: qty, unitCents });
  }

  if (parsedItems.length === 0) return null;

  const grossProductsCents = parsedItems.reduce(
    (sum, it) => sum + it.unitCents * it.quantity,
    0
  );
  const discountCents = Math.max(0, Math.round(Number(discount || 0) * 100));
  const safeDiscountCents = Math.min(
    discountCents,
    Math.max(0, grossProductsCents - parsedItems.reduce((sum, it) => sum + it.quantity, 0))
  );

  const ipItems: Array<{ quantity: number; price: number; description: string }> = [];

  if (safeDiscountCents === 0) {
    for (const it of parsedItems) {
      ipItems.push({
        quantity: it.quantity,
        price: it.unitCents,
        description: it.description,
      });
    }
  } else {
    const targetProductsCents = grossProductsCents - safeDiscountCents;
    const ratio = targetProductsCents / grossProductsCents;
    let allocatedCents = 0;

    for (let idx = 0; idx < parsedItems.length; idx++) {
      const it = parsedItems[idx];
      const isLast = idx === parsedItems.length - 1;
      const lineTargetCents = isLast
        ? Math.max(it.quantity, targetProductsCents - allocatedCents)
        : Math.max(it.quantity, Math.round(it.unitCents * it.quantity * ratio));
      allocatedCents += lineTargetCents;

      const baseUnit = Math.max(1, Math.floor(lineTargetCents / it.quantity));
      const remainder = lineTargetCents - baseUnit * it.quantity;

      if (remainder === 0 || it.quantity === 1) {
        ipItems.push({
          quantity: it.quantity,
          price: it.quantity === 1 ? lineTargetCents : baseUnit,
          description: it.description,
        });
      } else {
        ipItems.push({
          quantity: it.quantity - 1,
          price: baseUnit,
          description: it.description,
        });
        ipItems.push({
          quantity: 1,
          price: baseUnit + remainder,
          description: it.description,
        });
      }
    }
  }

  const shippingCents = Math.max(0, Math.round(Number(shippingCost || 0) * 100));
  if (shippingCents > 0) {
    ipItems.push({
      quantity: 1,
      price: shippingCents,
      description: 'Frete Correios',
    });
  }

  return ipItems;
}

function getBaseUrl(req: VercelRequest): string {
  const rawProto = req.headers['x-forwarded-proto'];
  const proto = (Array.isArray(rawProto) ? rawProto[0] : rawProto || 'https').split(',')[0].trim();
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
  const host = (Array.isArray(rawHost) ? rawHost[0] : rawHost || '').split(',')[0].trim();
  if (host) {
    return `${proto}://${host}`.replace(/\/$/, '');
  }
  return (process.env.APP_URL || '').replace(/\/$/, '');
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const rewrittenPath = parsedUrl.searchParams.get('__path');
    const rawPathname = rewrittenPath || parsedUrl.pathname;
    const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, '') : rawPathname;
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (method === 'GET' && pathname === '/api/health') {
      const infiniteHandle = (process.env.INFINITEPAY_HANDLE || DEFAULT_INFINITEPAY_HANDLE).trim();
      const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();
      sendJson(res, 200, {
        ok: true,
        integrations: {
          vercelBlobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
          infinitePayHandleConfigured: Boolean(infiniteHandle),
          infinitePayConfigured: Boolean(infiniteHandle && infiniteApiKey),
          correiosConfigured: true,
          instagramApiConfigured: Boolean(
            process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID
          ),
        },
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/upload') {
      const auth = await verifyFirebaseIdToken(req.headers.authorization);
      const emailLower = (auth.email || '').toLowerCase();
      const isAllowedAdmin =
        auth.valid &&
        (emailLower === 'admin@x.com' ||
          (emailLower === 'jonasthugsantos@gmail.com' && auth.emailVerified));

      if (!isAllowedAdmin) {
        sendJson(res, 403, {
          error: 'Acesso administrativo autenticado necessário para enviar mídias.',
        });
        return;
      }

      const { parsed } = await readRequestBody(req);
      const { filename, contentType, base64Data } = parsed as {
        filename?: string;
        contentType?: string;
        base64Data?: string;
      };

      const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
      if (!contentType || !allowedTypes.has(contentType)) {
        sendJson(res, 400, {
          error: 'Formato de imagem não permitido. Use JPG, PNG, WEBP ou AVIF.',
        });
        return;
      }
      if (!base64Data || typeof base64Data !== 'string') {
        sendJson(res, 400, { error: 'Arquivo de imagem inválido.' });
        return;
      }

      const cleanedBase64 = base64Data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
      const buffer = Buffer.from(cleanedBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
        sendJson(res, 400, { error: 'Imagem deve ter entre 1 byte e 6 MB.' });
        return;
      }

      const extMap: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/avif': 'avif',
      };
      const safeExt = extMap[contentType] || 'jpg';
      const baseName = (filename || 'marea')
        .toLowerCase()
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 48);
      const uniqueName = `${baseName || 'look'}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${safeExt}`;

      const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
      if (!blobToken) {
        sendJson(res, 400, {
          error:
            'Configure BLOB_READ_WRITE_TOKEN nas variáveis da Vercel para enviar arquivos do dispositivo, ou cole o link HTTPS da imagem.',
        });
        return;
      }

      try {
        const { put } = await import('@vercel/blob');
        const blob = await put(`marea/${uniqueName}`, buffer, {
          access: 'public',
          token: blobToken,
          contentType,
        });
        sendJson(res, 200, { url: blob.url, storage: 'vercel-blob' });
        return;
      } catch (err) {
        console.error('Vercel Blob upload error:', err);
        sendJson(res, 502, { error: 'Falha ao enviar imagem para Vercel Blob.' });
        return;
      }
    }

    if (method === 'GET' && pathname.startsWith('/api/cep/')) {
      const rawCep = decodeURIComponent(pathname.slice('/api/cep/'.length)).replace(/\D/g, '');
      if (!isValidBrazilianCep(rawCep)) {
        sendJson(res, 400, { error: 'CEP inválido. Informe 8 dígitos numéricos.' });
        return;
      }

      try {
        const resp = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`);
        if (resp.ok) {
          const data = (await resp.json()) as {
            erro?: boolean;
            cep?: string;
            logradouro?: string;
            bairro?: string;
            localidade?: string;
            uf?: string;
          };
          if (data.erro) {
            sendJson(res, 404, { error: 'CEP não encontrado.' });
            return;
          }
          sendJson(res, 200, {
            cep: data.cep || rawCep,
            street: data.logradouro || '',
            neighborhood: data.bairro || '',
            city: data.localidade || '',
            state: data.uf || '',
          });
          return;
        }
      } catch {
        // fallback to BrasilAPI
      }

      try {
        const brResp = await fetch(`https://brasilapi.com.br/api/cep/v2/${rawCep}`);
        if (brResp.ok) {
          const brData = (await brResp.json()) as {
            cep?: string;
            street?: string;
            neighborhood?: string;
            city?: string;
            state?: string;
          };
          sendJson(res, 200, {
            cep: brData.cep || rawCep,
            street: brData.street || '',
            neighborhood: brData.neighborhood || '',
            city: brData.city || '',
            state: brData.state || '',
          });
          return;
        }
        if (brResp.status === 404) {
          sendJson(res, 404, { error: 'CEP não encontrado.' });
          return;
        }
      } catch {
        // handled below
      }

      sendJson(res, 502, { error: 'Erro de conexão ao consultar CEP.' });
      return;
    }

    if (method === 'POST' && pathname === '/api/shipping/quote') {
      const { parsed } = await readRequestBody(req);
      const {
        destinationCep,
        originCep,
        itemsCount,
        subtotal,
        pacEnabled,
        sedexEnabled,
      } = parsed as {
        destinationCep?: string;
        originCep?: string;
        itemsCount?: number;
        subtotal?: number;
        pacEnabled?: boolean;
        sedexEnabled?: boolean;
      };

      const dest = String(destinationCep || '').replace(/\D/g, '');
      if (!isValidBrazilianCep(dest)) {
        sendJson(res, 400, { error: 'CEP de destino inválido. Informe 8 dígitos válidos.' });
        return;
      }

      const orig = String(originCep || process.env.STORE_ORIGIN_CEP || DEFAULT_ORIGIN_CEP).replace(
        /\D/g,
        ''
      );
      const quotes = calculateCorreiosQuotes({
        destinationCep: dest,
        originCep: orig,
        itemsCount,
        subtotal,
        pacEnabled,
        sedexEnabled,
      });
      sendJson(res, 200, { configured: true, quotes });
      return;
    }

    if (method === 'POST' && pathname === '/api/payments/create-checkout') {
      const { parsed } = await readRequestBody(req);
      const {
        orderNumber,
        items,
        shippingCost,
        discount,
        redirectPath,
      } = parsed as {
        orderNumber?: string;
        items?: Array<{
          name?: string;
          description?: string;
          quantity: number;
          unitPrice?: number;
          price?: number;
        }>;
        shippingCost?: number;
        discount?: number;
        redirectPath?: string;
      };

      if (!Array.isArray(items) || items.length === 0) {
        sendJson(res, 400, {
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }

      const ipItems = buildInfinitePayItemsInCentavos(items, shippingCost, discount);
      if (!ipItems) {
        sendJson(res, 400, {
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }

      const infiniteHandle = (process.env.INFINITEPAY_HANDLE || DEFAULT_INFINITEPAY_HANDLE).trim();
      const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();

      if (!infiniteHandle || !infiniteApiKey) {
        console.error('InfinitePay server credentials missing: INFINITEPAY_API_KEY not set.');
        sendJson(res, 503, {
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }

      const appUrl = getBaseUrl(req);
      const orderNsu = `pedido-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
      const safeRedirectPath =
        redirectPath && redirectPath.startsWith('/')
          ? redirectPath
          : orderNumber
            ? `/pedido/${encodeURIComponent(String(orderNumber))}`
            : '/obrigado';
      const redirectUrl = `${appUrl}${safeRedirectPath}`;

      try {
        const resp = await fetch('https://api.checkout.infinitepay.io/links', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': infiniteApiKey,
          },
          body: JSON.stringify({
            handle: infiniteHandle,
            order_nsu: orderNsu,
            redirect_url: redirectUrl,
            items: ipItems,
          }),
        });

        if (!resp.ok) {
          const errBody = await resp.text().catch(() => '');
          console.error(`InfinitePay /links error (${resp.status}):`, errBody.slice(0, 300));
          sendJson(res, 502, {
            error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
          });
          return;
        }

        const data = (await resp.json()) as { url?: string; checkout_url?: string };
        const checkoutUrl = data.url || data.checkout_url;

        if (!checkoutUrl || !checkoutUrl.startsWith('https://')) {
          console.error('InfinitePay /links invalid URL returned.');
          sendJson(res, 502, {
            error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
          });
          return;
        }

        sendJson(res, 200, {
          configured: true,
          provider: 'infinite_pay',
          orderNsu,
          url: checkoutUrl,
          checkoutUrl,
        });
        return;
      } catch (err) {
        console.error('InfinitePay checkout request failed:', err);
        sendJson(res, 502, {
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }
    }

    if (method === 'POST' && pathname === '/api/payments/verify') {
      const { parsed } = await readRequestBody(req);
      const { order_nsu, transaction_nsu, slug } = parsed as {
        order_nsu?: string;
        transaction_nsu?: string;
        slug?: string;
      };

      const cleanOrderNsu = String(order_nsu || '').trim().slice(0, 160);
      const cleanTransactionNsu = String(transaction_nsu || '').trim().slice(0, 160);
      const cleanSlug = String(slug || '').trim().slice(0, 160);

      if (!cleanOrderNsu) {
        sendJson(res, 400, { error: 'Parâmetro order_nsu ausente para verificação.' });
        return;
      }

      if (!cleanTransactionNsu || !cleanSlug) {
        sendJson(res, 200, {
          verified: false,
          paid: false,
          pending: true,
          status: 'pending',
          message: 'Pagamento em processamento...',
        });
        return;
      }

      const infiniteHandle = (process.env.INFINITEPAY_HANDLE || DEFAULT_INFINITEPAY_HANDLE).trim();
      const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();

      if (!infiniteHandle || !infiniteApiKey) {
        sendJson(res, 503, {
          verified: false,
          paid: false,
          error: 'Verificação automática indisponível no momento.',
        });
        return;
      }

      try {
        const resp = await fetch('https://api.checkout.infinitepay.io/payment_check', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': infiniteApiKey,
          },
          body: JSON.stringify({
            handle: infiniteHandle,
            order_nsu: cleanOrderNsu,
            transaction_nsu: cleanTransactionNsu,
            slug: cleanSlug,
          }),
        });

        if (!resp.ok) {
          sendJson(res, 502, {
            verified: false,
            paid: false,
            pending: true,
            status: 'pending',
            message: 'Pagamento em processamento...',
          });
          return;
        }

        const data = (await resp.json()) as {
          paid?: boolean;
          amount?: number;
          paid_amount?: number;
          installments?: number;
          capture_method?: string;
        };
        const isPaid = Boolean(data.paid);
        sendJson(res, 200, {
          verified: true,
          paid: isPaid,
          pending: !isPaid,
          status: isPaid ? 'paid' : 'pending',
          amount: data.amount,
          paidAmount: data.paid_amount,
          installments: data.installments,
          captureMethod: data.capture_method,
          message: isPaid ? 'Obrigado pela compra!' : 'Pagamento em processamento...',
        });
        return;
      } catch (err) {
        console.error('InfinitePay payment_check error:', err);
        sendJson(res, 502, {
          verified: false,
          paid: false,
          pending: true,
          status: 'pending',
          message: 'Pagamento em processamento...',
        });
        return;
      }
    }

    if (method === 'POST' && pathname === '/api/webhooks/infinitepay') {
      const { raw } = await readRequestBody(req);
      const secret = process.env.INFINITEPAY_WEBHOOK_SECRET;
      const sig = req.headers['x-infinitepay-signature'];
      if (secret && typeof sig === 'string') {
        const expected = crypto.createHmac('sha256', secret).update(raw || '').digest('hex');
        const sigBuf = Buffer.from(sig);
        const expBuf = Buffer.from(expected);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          sendJson(res, 401, { error: 'Assinatura inválida.' });
          return;
        }
      }
      sendJson(res, 200, { received: true });
      return;
    }

    if (method === 'GET' && pathname === '/api/instagram/feed') {
      const token = process.env.INSTAGRAM_ACCESS_TOKEN;
      const userId = process.env.INSTAGRAM_USER_ID;
      if (!token || !userId) {
        sendJson(res, 200, { configured: false, items: [] });
        return;
      }
      try {
        const url = `https://graph.instagram.com/${encodeURIComponent(userId)}/media?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp&limit=8&access_token=${encodeURIComponent(token)}`;
        const resp = await fetch(url);
        if (!resp.ok) {
          sendJson(res, 200, { configured: false, items: [] });
          return;
        }
        const data = (await resp.json()) as { data?: unknown[] };
        sendJson(res, 200, { configured: true, items: data.data || [] });
        return;
      } catch {
        sendJson(res, 200, { configured: false, items: [] });
        return;
      }
    }

    if (method === 'GET' && (pathname === '/robots.txt' || pathname === '/api/robots')) {
      const baseUrl = getBaseUrl(req);
      sendText(
        res,
        200,
        'text/plain; charset=utf-8',
        `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nSitemap: ${baseUrl}/sitemap.xml\n`
      );
      return;
    }

    if (method === 'GET' && (pathname === '/sitemap.xml' || pathname === '/api/sitemap')) {
      const baseUrl = getBaseUrl(req);
      const routes = [
        '/',
        '/catalogo',
        '/colecoes',
        '/categoria/biquinis',
        '/categoria/maios',
        '/categoria/cangas-e-toalhas',
        '/categoria/bolsas-de-croche',
        '/categoria/bones-e-chapeus',
        '/institucional',
        '/contato',
        '/politica-de-privacidade',
        '/trocas-e-devolucoes',
        '/entrega',
      ];
      const urls = routes
        .map((r) => `<url><loc>${baseUrl}${r}</loc><changefreq>weekly</changefreq></url>`)
        .join('');
      sendText(
        res,
        200,
        'application/xml; charset=utf-8',
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
      );
      return;
    }

    sendJson(res, 404, { error: 'Rota da API não encontrada.' });
  } catch (err) {
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Erro interno ao processar requisição.' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

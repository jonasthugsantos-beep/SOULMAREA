import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { put } from '@vercel/blob';
import {
  calculateCorreiosQuotes,
  DEFAULT_ORIGIN_CEP,
  isValidBrazilianCep,
} from '../lib/correiosCalculator';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const candidates = [
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      path.resolve(currentDir, '../../firebase-applet-config.json'),
    ];
    for (const configPath of candidates) {
      if (fs.existsSync(configPath)) {
        const raw = fs.readFileSync(configPath, 'utf-8');
        return JSON.parse(raw) as FirebaseAppletConfig;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<{
  valid: boolean;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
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
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return { valid: false };
    return {
      valid: true,
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return { valid: false };
  }
}

export function createApiApp(options?: { uploadsDir?: string }) {
  const app = express();
  app.set('trust proxy', 1);

  app.use((req: Request & { _body?: boolean }, _res, next) => {
    if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
      req._body = true;
    }
    next();
  });

  app.use(
    express.json({
      limit: '10mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // -------------------------------------------------------------------------
  // Health & Integration Status (booleans only, zero secrets exposed)
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req: Request, res: Response) => {
    const infiniteHandle = (process.env.INFINITEPAY_HANDLE || 'aline-almeida-wpi').trim();
    const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();
    res.json({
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
  });

  // -------------------------------------------------------------------------
  // Secure Media Upload (Vercel Blob with local preview fallback)
  // -------------------------------------------------------------------------
  app.post('/api/upload', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseIdToken(req.headers.authorization);
    const emailLower = (auth.email || '').toLowerCase();
    const isAllowedAdmin =
      auth.valid &&
      (emailLower === 'admin@x.com' ||
        (emailLower === 'jonasthugsantos@gmail.com' && auth.emailVerified));

    if (!isAllowedAdmin) {
      res.status(403).json({
        error: 'Acesso administrativo autenticado necessário para enviar mídias.',
      });
      return;
    }

    const { filename, contentType, base64Data } = req.body as {
      filename?: string;
      contentType?: string;
      base64Data?: string;
    };

    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
    if (!contentType || !allowedTypes.has(contentType)) {
      res
        .status(400)
        .json({ error: 'Formato de imagem não permitido. Use JPG, PNG, WEBP ou AVIF.' });
      return;
    }

    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Arquivo de imagem inválido.' });
      return;
    }

    const cleanedBase64 = base64Data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const buffer = Buffer.from(cleanedBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
      res.status(400).json({ error: 'Imagem deve ter entre 1 byte e 6 MB.' });
      return;
    }

    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/avif': 'avif',
    };
    const safeExt = extMap[contentType] || 'jpg';
    const baseName = (filename || 'soulmarea')
      .toLowerCase()
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 48);
    const uniqueName = `${baseName || 'look'}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${safeExt}`;

    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
    if (blobToken) {
      try {
        const blob = await put(`soul-marea/${uniqueName}`, buffer, {
          access: 'public',
          token: blobToken,
          contentType,
        });
        res.json({
          url: blob.url,
          storage: 'vercel-blob',
        });
        return;
      } catch (err) {
        console.error('Vercel Blob upload error:', err);
        res.status(502).json({ error: 'Falha ao enviar imagem para Vercel Blob.' });
        return;
      }
    }

    // On Vercel serverless without BLOB_READ_WRITE_TOKEN, disk is read-only
    if (process.env.VERCEL || !options?.uploadsDir) {
      res.status(400).json({
        error:
          'Configure BLOB_READ_WRITE_TOKEN nas variáveis da Vercel para enviar arquivos do dispositivo, ou cole o link HTTPS da imagem.',
      });
      return;
    }

    const uploadsDir = path.resolve(options.uploadsDir);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const targetPath = path.resolve(uploadsDir, uniqueName);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Caminho de arquivo inválido.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    res.json({
      url: `/uploads/${uniqueName}`,
      storage: 'local-public',
      notice:
        'Armazenado localmente. Defina BLOB_READ_WRITE_TOKEN para armazenamento em nuvem na Vercel.',
    });
  });

  // -------------------------------------------------------------------------
  // CEP Lookup (ViaCEP with BrasilAPI fallback)
  // -------------------------------------------------------------------------
  app.get('/api/cep/:cep', async (req: Request, res: Response) => {
    const rawCep = String(req.params.cep || '').replace(/\D/g, '');
    if (!isValidBrazilianCep(rawCep)) {
      res.status(400).json({ error: 'CEP inválido. Informe 8 dígitos numéricos.' });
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
          res.status(404).json({ error: 'CEP não encontrado.' });
          return;
        }
        res.json({
          cep: data.cep || rawCep,
          street: data.logradouro || '',
          neighborhood: data.bairro || '',
          city: data.localidade || '',
          state: data.uf || '',
        });
        return;
      }
    } catch {
      // fallback to BrasilAPI below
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
        res.json({
          cep: brData.cep || rawCep,
          street: brData.street || '',
          neighborhood: brData.neighborhood || '',
          city: brData.city || '',
          state: brData.state || '',
        });
        return;
      }
      if (brResp.status === 404) {
        res.status(404).json({ error: 'CEP não encontrado.' });
        return;
      }
    } catch {
      // handled below
    }

    res.status(502).json({ error: 'Erro de conexão ao consultar CEP.' });
  });

  // -------------------------------------------------------------------------
  // Correios-Only Automatic Freight Calculation (PAC & SEDEX, zero API token)
  // -------------------------------------------------------------------------
  app.post('/api/shipping/quote', (req: Request, res: Response) => {
    const {
      destinationCep,
      originCep,
      itemsCount,
      subtotal,
      pacEnabled,
      sedexEnabled,
    } = req.body as {
      destinationCep?: string;
      originCep?: string;
      itemsCount?: number;
      subtotal?: number;
      pacEnabled?: boolean;
      sedexEnabled?: boolean;
    };

    const dest = String(destinationCep || '').replace(/\D/g, '');
    if (!isValidBrazilianCep(dest)) {
      res.status(400).json({ error: 'CEP de destino inválido. Informe 8 dígitos válidos.' });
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

    res.json({
      configured: true,
      quotes,
    });
  });

  // -------------------------------------------------------------------------
  // InfinitePay Checkout Integrado (Server-Side Link Creation & Verification)
  // -------------------------------------------------------------------------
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
      // If caller already sent integer centavos via `price` or BRL float via `unitPrice`, normalize cleanly:
      // All client payloads send BRL in `unitPrice` (converted here on server to integer centavos).
      const unitCents =
        item.unitPrice !== undefined
          ? Math.round(rawPrice * 100)
          : Math.round(rawPrice);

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

  app.post('/api/payments/create-checkout', async (req: Request, res: Response) => {
    const {
      orderNumber,
      items,
      shippingCost,
      discount,
      redirectPath,
    } = req.body as {
      orderId?: string;
      orderNumber?: string;
      customerEmail?: string;
      customerName?: string;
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
      res.status(400).json({
        error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
      });
      return;
    }

    const ipItems = buildInfinitePayItemsInCentavos(items, shippingCost, discount);
    if (!ipItems) {
      res.status(400).json({
        error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
      });
      return;
    }

    const infiniteHandle = (process.env.INFINITEPAY_HANDLE || 'aline-almeida-wpi').trim();
    const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();

    if (!infiniteHandle || !infiniteApiKey) {
      console.error('InfinitePay server credentials missing: INFINITEPAY_API_KEY not set.');
      res.status(503).json({
        error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
      });
      return;
    }

    const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
      .split(',')[0]
      .trim();
    const detectedBaseUrl = host ? `${forwardedProto}://${host}` : '';
    const appUrl = (
      process.env.VERCEL && detectedBaseUrl
        ? detectedBaseUrl
        : process.env.APP_URL || detectedBaseUrl
    ).replace(/\/$/, '');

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
        res.status(502).json({
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }

      const data = (await resp.json()) as { url?: string; checkout_url?: string };
      const checkoutUrl = data.url || data.checkout_url;

      if (!checkoutUrl || !checkoutUrl.startsWith('https://')) {
        console.error('InfinitePay /links invalid URL returned.');
        res.status(502).json({
          error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
        });
        return;
      }

      res.json({
        configured: true,
        provider: 'infinite_pay',
        orderNsu,
        url: checkoutUrl,
        checkoutUrl,
      });
    } catch (err) {
      console.error('InfinitePay checkout request failed:', err);
      res.status(502).json({
        error: 'Não foi possível gerar o link de pagamento. Tente novamente.',
      });
    }
  });

  app.post('/api/payments/verify', async (req: Request, res: Response) => {
    const { order_nsu, transaction_nsu, slug } = req.body as {
      order_nsu?: string;
      transaction_nsu?: string;
      slug?: string;
    };

    const cleanOrderNsu = String(order_nsu || '').trim().slice(0, 160);
    const cleanTransactionNsu = String(transaction_nsu || '').trim().slice(0, 160);
    const cleanSlug = String(slug || '').trim().slice(0, 160);

    if (!cleanOrderNsu) {
      res.status(400).json({ error: 'Parâmetro order_nsu ausente para verificação.' });
      return;
    }

    if (!cleanTransactionNsu || !cleanSlug) {
      res.json({
        verified: false,
        paid: false,
        pending: true,
        status: 'pending',
        message: 'Pagamento em processamento...',
      });
      return;
    }

    const infiniteHandle = (process.env.INFINITEPAY_HANDLE || 'aline-almeida-wpi').trim();
    const infiniteApiKey = (process.env.INFINITEPAY_API_KEY || '').trim();

    if (!infiniteHandle || !infiniteApiKey) {
      res.status(503).json({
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
        res.status(502).json({
          verified: false,
          paid: false,
          pending: true,
          status: 'pending',
          message: 'Pagamento em processamento...',
        });
        return;
      }

      const data = (await resp.json()) as {
        success?: boolean;
        paid?: boolean;
        amount?: number;
        paid_amount?: number;
        installments?: number;
        capture_method?: string;
      };

      const isPaid = Boolean(data.paid);
      res.json({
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
    } catch (err) {
      console.error('InfinitePay payment_check error:', err);
      res.status(502).json({
        verified: false,
        paid: false,
        pending: true,
        status: 'pending',
        message: 'Pagamento em processamento...',
      });
    }
  });

  // -------------------------------------------------------------------------
  // InfinitePay Webhook
  // -------------------------------------------------------------------------
  app.post('/api/webhooks/infinitepay', (req: Request & { rawBody?: Buffer }, res: Response) => {
    const secret = process.env.INFINITEPAY_WEBHOOK_SECRET;
    const sig = req.headers['x-infinitepay-signature'];
    if (secret && typeof sig === 'string') {
      const expected = crypto
        .createHmac('sha256', secret)
        .update(req.rawBody || '')
        .digest('hex');
      const sigBuf = Buffer.from(sig);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ error: 'Assinatura inválida.' });
        return;
      }
    }
    res.status(200).json({ received: true });
  });

  // -------------------------------------------------------------------------
  // Instagram Official Meta Graph API Feed (only when configured)
  // -------------------------------------------------------------------------
  app.get('/api/instagram/feed', async (_req: Request, res: Response) => {
    const token = process.env.INSTAGRAM_ACCESS_TOKEN;
    const userId = process.env.INSTAGRAM_USER_ID;
    if (!token || !userId) {
      res.json({ configured: false, items: [] });
      return;
    }

    try {
      const url = `https://graph.instagram.com/${encodeURIComponent(userId)}/media?fields=id,caption,media_type,media_url,permalink,thumbnail_url,timestamp&limit=8&access_token=${encodeURIComponent(token)}`;
      const resp = await fetch(url);
      if (!resp.ok) {
        res.json({ configured: false, items: [] });
        return;
      }
      const data = (await resp.json()) as {
        data?: Array<{
          id: string;
          caption?: string;
          media_type: string;
          media_url: string;
          permalink: string;
          thumbnail_url?: string;
          timestamp?: string;
        }>;
      };
      res.json({ configured: true, items: data.data || [] });
    } catch {
      res.json({ configured: false, items: [] });
    }
  });

  // -------------------------------------------------------------------------
  // SEO: robots.txt & sitemap.xml (both root and /api/* aliases for Vercel)
  // -------------------------------------------------------------------------
  const sendRobots = (req: Request, res: Response) => {
    const baseUrl = (
      process.env.APP_URL || `${req.protocol}://${req.get('host')}`
    ).replace(/\/$/, '');
    res
      .type('text/plain')
      .send(
        `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nSitemap: ${baseUrl}/sitemap.xml\n`
      );
  };

  const sendSitemap = (req: Request, res: Response) => {
    const baseUrl = (
      process.env.APP_URL || `${req.protocol}://${req.get('host')}`
    ).replace(/\/$/, '');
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
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
      );
  };

  app.get('/robots.txt', sendRobots);
  app.get('/api/robots', sendRobots);
  app.get('/sitemap.xml', sendSitemap);
  app.get('/api/sitemap', sendSitemap);

  return app;
}

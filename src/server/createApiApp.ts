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
    res.json({
      ok: true,
      integrations: {
        vercelBlobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
        mercadoPagoConfigured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
        infinitePayConfigured: Boolean(process.env.INFINITEPAY_HANDLE),
        melhorEnvioConfigured: false,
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
  // Payment Checkout Session (Mercado Pago / InfinitePay when configured)
  // -------------------------------------------------------------------------
  app.post('/api/payments/create-checkout', async (req: Request, res: Response) => {
    const {
      orderId,
      orderNumber,
      paymentMethod,
      customerEmail,
      customerName,
      items,
      shippingCost,
      discount,
    } = req.body as {
      orderId?: string;
      orderNumber?: string;
      paymentMethod?: string;
      customerEmail?: string;
      customerName?: string;
      items?: Array<{ name: string; quantity: number; unitPrice: number }>;
      shippingCost?: number;
      discount?: number;
    };

    if (!orderId || !orderNumber || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Dados do pedido incompletos para iniciar pagamento.' });
      return;
    }

    const appUrl = (
      process.env.APP_URL || `${req.protocol}://${req.get('host')}`
    ).replace(/\/$/, '');
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const infiniteHandle = process.env.INFINITEPAY_HANDLE;

    if (
      (paymentMethod === 'mercado_pago' ||
        paymentMethod === 'pix' ||
        paymentMethod === 'credit_card') &&
      mpToken
    ) {
      try {
        const mpItems = items.map((item) => ({
          title: item.name.slice(0, 120),
          quantity: Math.max(1, Number(item.quantity)),
          unit_price: Math.max(0.01, Number(item.unitPrice)),
          currency_id: 'BRL',
        }));

        if (Number(shippingCost) > 0) {
          mpItems.push({
            title: 'Frete Correios',
            quantity: 1,
            unit_price: Number(shippingCost),
            currency_id: 'BRL',
          });
        }

        const resp = await fetch('https://api.mercadopago.com/checkout/preferences', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mpToken}`,
          },
          body: JSON.stringify({
            external_reference: orderId,
            items: mpItems,
            payer: {
              email: customerEmail,
              name: customerName,
            },
            back_urls: {
              success: `${appUrl}/pedido/${encodeURIComponent(orderNumber)}?status=success`,
              failure: `${appUrl}/pedido/${encodeURIComponent(orderNumber)}?status=failure`,
              pending: `${appUrl}/pedido/${encodeURIComponent(orderNumber)}?status=pending`,
            },
            auto_return: 'approved',
            notification_url: `${appUrl}/api/webhooks/mercadopago`,
            statement_descriptor: 'SOUL MAREA',
            metadata: {
              orderId,
              orderNumber,
              discount: Number(discount) || 0,
            },
          }),
        });

        if (resp.ok) {
          const data = (await resp.json()) as { id?: string; init_point?: string };
          res.json({
            configured: true,
            provider: 'mercado_pago',
            preferenceId: data.id,
            checkoutUrl: data.init_point,
          });
          return;
        }
      } catch (err) {
        console.error('Mercado Pago preference error:', err);
      }
    }

    if (paymentMethod === 'infinite_pay' && infiniteHandle) {
      try {
        const ipItems = items.map((item) => ({
          quantity: Math.max(1, Number(item.quantity)),
          price: Math.round(Number(item.unitPrice) * 100),
          description: item.name.slice(0, 120),
        }));
        const resp = await fetch('https://api.infinitepay.io/invoices/public/checkout/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            handle: infiniteHandle,
            order_nsu: orderId,
            items: ipItems,
            redirect_url: `${appUrl}/pedido/${encodeURIComponent(orderNumber)}`,
            webhook_url: `${appUrl}/api/webhooks/infinitepay`,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { url?: string };
          res.json({
            configured: true,
            provider: 'infinite_pay',
            checkoutUrl: data.url,
          });
          return;
        }
      } catch (err) {
        console.error('InfinitePay checkout error:', err);
      }
    }

    res.json({
      configured: false,
      provider: paymentMethod || 'unconfigured',
      paymentStatus: 'awaiting_confirmation',
      message:
        'Pedido registrado com sucesso! Caso deseje pagamento online automático, configure MERCADOPAGO_ACCESS_TOKEN ou INFINITEPAY_HANDLE nas variáveis da Vercel.',
    });
  });

  // -------------------------------------------------------------------------
  // Payment Webhooks
  // -------------------------------------------------------------------------
  app.post('/api/webhooks/mercadopago', async (req: Request & { rawBody?: Buffer }, res: Response) => {
    const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    const signatureHeader = req.headers['x-signature'];
    if (webhookSecret && typeof signatureHeader === 'string') {
      const hmac = crypto
        .createHmac('sha256', webhookSecret)
        .update(req.rawBody || '')
        .digest('hex');
      if (!signatureHeader.includes(hmac)) {
        res.status(401).json({ error: 'Assinatura de webhook inválida.' });
        return;
      }
    }

    const paymentId = (req.body as { data?: { id?: string } })?.data?.id;
    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (paymentId && mpToken) {
      try {
        const verifyResp = await fetch(
          `https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(paymentId))}`,
          {
            headers: { Authorization: `Bearer ${mpToken}` },
          }
        );
        if (verifyResp.ok) {
          const payment = (await verifyResp.json()) as {
            status?: string;
            external_reference?: string;
          };
          res.status(200).json({
            received: true,
            verifiedStatus: payment.status,
            orderId: payment.external_reference,
          });
          return;
        }
      } catch (err) {
        console.error('Mercado Pago webhook verification failed:', err);
      }
    }

    res.status(200).json({ received: true });
  });

  app.post('/api/webhooks/infinitepay', (req: Request & { rawBody?: Buffer }, res: Response) => {
    const secret = process.env.INFINITEPAY_WEBHOOK_SECRET;
    const sig = req.headers['x-infinitepay-signature'];
    if (secret && typeof sig === 'string') {
      const expected = crypto
        .createHmac('sha256', secret)
        .update(req.rawBody || '')
        .digest('hex');
      if (sig !== expected) {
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
      '/categoria/conjuntos',
      '/categoria/saidas-de-praia',
      '/categoria/acessorios',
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

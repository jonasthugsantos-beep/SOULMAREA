import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react';
import { MultiImageUploader } from './MultiImageUploader';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_NAV_ITEMS } from '../../lib/editorialDefaults';
import { formatBRL, generateId } from '../../lib/formatters';
import { fetchServerHealth } from '../../services/apiService';
import {
  deleteCouponAdmin,
  saveCouponAdmin,
  saveIntegrationSettingsAdmin,
  saveStoreSettingsAdmin,
} from '../../services/firestoreService';
import type {
  Coupon,
  CustomerRecord,
  IntegrationSettings,
  Order,
  ServerIntegrationHealth,
  StoreSettings,
} from '../../types';

export function AdminSettingsTab({
  coupons,
  customers,
  orders,
  integrationSettings,
  onReload,
}: {
  coupons: Coupon[];
  customers: CustomerRecord[];
  orders: Order[];
  integrationSettings: IntegrationSettings | null;
  onReload: () => Promise<void>;
}) {
  const { settings, showToast, refreshStoreData } = useStore();
  const [form, setForm] = useState<StoreSettings>(settings);
  const [intForm, setIntForm] = useState<IntegrationSettings>(
    integrationSettings || {
      originCep: settings.originCep || '01001-000',
      correiosPacEnabled: settings.correiosPacEnabled !== false,
      correiosSedexEnabled: settings.correiosSedexEnabled !== false,
      infinitePayEnabled: true,
      instagramEmbedMode: 'gallery',
    }
  );
  const [health, setHealth] = useState<ServerIntegrationHealth | null>(null);
  const [saving, setSaving] = useState(false);

  const [newCoupon, setNewCoupon] = useState({
    code: '',
    type: 'percentage' as 'percentage' | 'fixed',
    value: 10,
    minOrder: 0,
  });

  useEffect(() => {
    fetchServerHealth().then(setHealth);
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const storePayload: StoreSettings = {
        ...form,
        paymentMethods: ['InfinitePay (Pix e Cartão de Crédito)'],
        originCep: intForm.originCep || form.originCep || '01001-000',
        correiosPacEnabled: intForm.correiosPacEnabled !== false,
        correiosSedexEnabled: intForm.correiosSedexEnabled !== false,
      };
      await Promise.all([
        saveStoreSettingsAdmin(storePayload),
        saveIntegrationSettingsAdmin({
          originCep: intForm.originCep || '01001-000',
          correiosPacEnabled: intForm.correiosPacEnabled !== false,
          correiosSedexEnabled: intForm.correiosSedexEnabled !== false,
          infinitePayEnabled: true,
          instagramEmbedMode: intForm.instagramEmbedMode || 'gallery',
        }),
      ]);
      showToast('Configurações gerais e Correios salvas.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!newCoupon.code.trim()) return;
    try {
      await saveCouponAdmin(
        {
          id: generateId('cup'),
          code: newCoupon.code.trim().toUpperCase(),
          type: newCoupon.type,
          value: Number(newCoupon.value),
          minOrder: Number(newCoupon.minOrder) || 0,
          active: true,
          usageCount: 0,
        },
        true
      );
      setNewCoupon({ code: '', type: 'percentage', value: 10, minOrder: 0 });
      showToast('Cupom criado.', 'success');
      await onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar cupom.', 'error');
    }
  }

  // Combine registered customers + guest order contacts for CRM visibility
  const crmList = React.useMemo(() => {
    const map = new Map<string, { name: string; email: string; whatsapp: string; orders: number; spent: number }>();
    customers.forEach((c) => {
      map.set(c.email.toLowerCase(), {
        name: c.name,
        email: c.email,
        whatsapp: c.whatsapp || '',
        orders: c.ordersCount,
        spent: c.totalSpent,
      });
    });
    orders.forEach((o) => {
      const key = o.customerEmail.toLowerCase();
      const prev = map.get(key) || {
        name: o.customerName,
        email: o.customerEmail,
        whatsapp: o.customerWhatsapp,
        orders: 0,
        spent: 0,
      };
      prev.orders += 1;
      prev.spent += o.total || 0;
      map.set(key, prev);
    });
    return Array.from(map.values());
  }, [customers, orders]);

  const navItems = form.navItems && form.navItems.length > 0 ? form.navItems : DEFAULT_NAV_ITEMS;

  return (
    <div className="space-y-10">
      {/* Server Integrations Status */}
      <div className="bg-white border border-black/10 p-6 space-y-4">
        <h3 className="font-display text-2xl">Status dos Serviços e Integrações</h3>
        <p className="text-xs text-[#5C6168]">
          O cálculo de frete dos Correios (PAC e SEDEX) opera automaticamente sem necessidade de chaves externas. Chaves opcionais de mídia e pagamento ficam protegidas nas variáveis da Vercel.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { label: 'Correios (PAC e SEDEX)', ok: true, env: 'Cálculo Direto Automático (Sem API)' },
            { label: 'InfinitePay Checkout Integrado', ok: health?.infinitePayConfigured, env: 'aline-almeida-wpi · INFINITEPAY_API_KEY' },
            { label: 'Vercel Blob (Mídias)', ok: health?.vercelBlobConfigured, env: 'BLOB_READ_WRITE_TOKEN' },
            { label: 'Instagram Meta API', ok: health?.instagramApiConfigured, env: 'INSTAGRAM_ACCESS_TOKEN' },
          ].map((item) => (
            <div key={item.env} className="border border-black/10 p-3 flex items-start gap-2.5">
              {item.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#009BA8] shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-[#D93879] shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-medium">{item.label}</p>
                <p className="font-mono text-[10px] text-[#5C6168] mt-0.5">{item.env}</p>
              </div>
            </div>
          ))}
        </div>
        {health && !health.infinitePayConfigured && (
          <div className="bg-[#D93879]/10 border border-[#D93879]/30 p-3.5 text-xs text-[#1F2328] leading-relaxed">
            <strong>Atenção na Vercel:</strong> Para gerar os links de pagamento na loja publicada, adicione a variável <code className="font-mono bg-white px-1.5 py-0.5 border border-black/10">INFINITEPAY_API_KEY</code> (e opcionalmente <code className="font-mono bg-white px-1.5 py-0.5 border border-black/10">INFINITEPAY_HANDLE=aline-almeida-wpi</code>) em <strong>Settings &rarr; Environment Variables</strong> no painel da Vercel e faça um novo Redeploy.
          </div>
        )}
      </div>

      {/* Store General Settings Form */}
      <form onSubmit={handleSaveSettings} className="bg-white border border-black/10 p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-black/10 pb-3">
          <h3 className="font-display text-2xl">Configurações Gerais da Marca</h3>
          <button
            type="submit"
            disabled={saving}
            className="btn-luxury px-6 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
          >
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Nome da marca
            </label>
            <input
              type="text"
              value={form.brandName}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              WhatsApp oficial (com DDD)
            </label>
            <input
              type="text"
              value={form.whatsapp || ''}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="Ex: 11999999999"
              className="w-full border border-black/20 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Instagram URL
            </label>
            <input
              type="url"
              value={form.instagramUrl || ''}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              E-mail de contato
            </label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              CEP de origem (Correios)
            </label>
            <input
              type="text"
              value={intForm.originCep || ''}
              onChange={(e) => setIntForm({ ...intForm, originCep: e.target.value })}
              placeholder="01001-000"
              className="w-full border border-black/20 px-3 py-2 font-mono"
            />
            <div className="flex items-center gap-4 mt-2 text-xs text-[#5C6168]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={intForm.correiosPacEnabled !== false}
                  onChange={(e) =>
                    setIntForm({ ...intForm, correiosPacEnabled: e.target.checked })
                  }
                />
                Correios PAC ativo
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={intForm.correiosSedexEnabled !== false}
                  onChange={(e) =>
                    setIntForm({ ...intForm, correiosSedexEnabled: e.target.checked })
                  }
                />
                Correios SEDEX ativo
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Horário de atendimento
            </label>
            <input
              type="text"
              value={form.supportHours || ''}
              onChange={(e) => setForm({ ...form, supportHours: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Endereço comercial
            </label>
            <input
              type="text"
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
        </div>

        <MultiImageUploader
          multiple={false}
          label="Logotipo (opcional — se vazio exibe tipografia MARÉA)"
          images={form.logoUrl ? [form.logoUrl] : []}
          onChange={(urls) => setForm({ ...form, logoUrl: urls[0] || '' })}
        />

        {/* Editable Header Menu Items */}
        <div className="space-y-3 border-t border-black/10 pt-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-[#5C6168]">
              Menu de Navegação Superior
            </p>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  navItems: [...navItems, { label: 'NOVO LINK', path: '/catalogo' }],
                })
              }
              className="text-xs underline"
            >
              + Adicionar item
            </button>
          </div>
          <div className="space-y-2">
            {navItems.map((item, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => {
                    const next = [...navItems];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setForm({ ...form, navItems: next });
                  }}
                  className="w-40 border border-black/20 px-2.5 py-1.5 text-xs uppercase"
                />
                <input
                  type="text"
                  value={item.path}
                  onChange={(e) => {
                    const next = [...navItems];
                    next[idx] = { ...next[idx], path: e.target.value };
                    setForm({ ...form, navItems: next });
                  }}
                  className="flex-1 border border-black/20 px-2.5 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      navItems: navItems.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[#D93879] px-2"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Institutional & Policies Texts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-black/10 pt-5 text-sm">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Texto Institucional
            </label>
            <textarea
              rows={3}
              value={form.institutionalText || ''}
              onChange={(e) => setForm({ ...form, institutionalText: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Política de Privacidade
            </label>
            <textarea
              rows={3}
              value={form.privacyPolicy || ''}
              onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Trocas e Devoluções
            </label>
            <textarea
              rows={3}
              value={form.returnsPolicy || ''}
              onChange={(e) => setForm({ ...form, returnsPolicy: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Informações de Entrega
            </label>
            <textarea
              rows={3}
              value={form.shippingInfo || ''}
              onChange={(e) => setForm({ ...form, shippingInfo: e.target.value })}
              className="w-full border border-black/20 px-3 py-2"
            />
          </div>
        </div>
      </form>

      {/* Coupons Management */}
      <div className="bg-white border border-black/10 p-6 space-y-4">
        <h3 className="font-display text-2xl">Cupons Promocionais</h3>
        <form onSubmit={handleAddCoupon} className="flex flex-wrap gap-3 items-end text-sm">
          <div>
            <label className="block text-xs uppercase text-[#5C6168] mb-1">Código</label>
            <input
              type="text"
              required
              value={newCoupon.code}
              onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
              placeholder="VERAO10"
              className="border border-black/20 px-3 py-2 uppercase font-mono"
            />
          </div>
          <div>
            <label className="block text-xs uppercase text-[#5C6168] mb-1">Tipo</label>
            <select
              value={newCoupon.type}
              onChange={(e) =>
                setNewCoupon({ ...newCoupon, type: e.target.value as 'percentage' | 'fixed' })
              }
              className="border border-black/20 px-3 py-2"
            >
              <option value="percentage">Porcentagem (%)</option>
              <option value="fixed">Valor fixo (R$)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs uppercase text-[#5C6168] mb-1">Valor</label>
            <input
              type="number"
              required
              min={1}
              value={newCoupon.value}
              onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })}
              className="w-24 border border-black/20 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs uppercase text-[#5C6168] mb-1">Pedido mínimo</label>
            <input
              type="number"
              min={0}
              value={newCoupon.minOrder}
              onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })}
              className="w-28 border border-black/20 px-3 py-2 font-mono"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" /> Criar Cupom
          </button>
        </form>

        <div className="divide-y divide-black/10 text-sm">
          {coupons.map((c) => (
            <div key={c.id} className="py-2.5 flex items-center justify-between">
              <div>
                <span className="font-mono font-semibold">{c.code}</span>
                <span className="text-xs text-[#5C6168] ml-3">
                  {c.type === 'percentage' ? `${c.value}% OFF` : `${formatBRL(c.value)} OFF`} ·
                  Mín: {formatBRL(c.minOrder)} · Usos: {c.usageCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => deleteCouponAdmin(c.id).then(onReload)}
                className="text-[#D93879]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Customers Directory */}
      <div className="bg-white border border-black/10 p-6 space-y-4">
        <h3 className="font-display text-2xl">Clientes ({crmList.length})</h3>
        {crmList.length === 0 ? (
          <p className="text-sm text-[#5C6168]">Nenhum cliente registrado ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-black/10 text-[11px] uppercase tracking-wider text-[#5C6168]">
                  <th className="py-2.5 pr-4">Nome</th>
                  <th className="py-2.5 pr-4">E-mail</th>
                  <th className="py-2.5 pr-4">WhatsApp</th>
                  <th className="py-2.5 pr-4">Pedidos</th>
                  <th className="py-2.5 text-right">Total Gasto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {crmList.map((c) => (
                  <tr key={c.email}>
                    <td className="py-2.5 pr-4 font-medium">{c.name}</td>
                    <td className="py-2.5 pr-4 text-xs text-[#5C6168]">{c.email}</td>
                    <td className="py-2.5 pr-4 text-xs">{c.whatsapp}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs">{c.orders}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-xs">
                      {formatBRL(c.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

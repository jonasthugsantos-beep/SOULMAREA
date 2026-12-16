import React, { useMemo, useState } from 'react';
import { Check, Copy, FileSpreadsheet, Minus, Package, Plus, Trash2, Upload } from 'lucide-react';
import { MultiImageUploader } from './MultiImageUploader';
import { useStore } from '../../context/StoreContext';
import { formatBRL, generateId, slugify } from '../../lib/formatters';
import {
  deleteProductAdmin,
  saveProductAdmin,
  updateProductStockAdmin,
} from '../../services/firestoreService';
import type { Category, Collection, Product, ProductColor } from '../../types';

const EMPTY_PRODUCT: Omit<Product, 'createdAt' | 'updatedAt'> = {
  id: '',
  slug: '',
  code: '',
  name: '',
  description: '',
  price: 0,
  promoPrice: null,
  installmentsText: '',
  categoryId: 'cat-biquinis',
  categorySlug: 'biquinis',
  collectionIds: [],
  sizes: ['P', 'M', 'G'],
  colors: [{ name: 'Azul Aqua', hex: '#2EC4B6', imageIndex: 0 }],
  images: [],
  stock: 10,
  isNew: true,
  isFeatured: false,
  isPublished: true,
  salesCount: 0,
  sizeGuide: '',
  complementIds: [],
  seoTitle: '',
  seoDescription: '',
};

function clampStockValue(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1000000, Math.floor(num)));
}

function getStockStatusMeta(stock: number) {
  if (stock <= 0) {
    return {
      label: 'Esgotado',
      badgeClass: 'bg-[#D93879]/10 text-[#D93879] border border-[#D93879]/30',
    };
  }
  if (stock <= 5) {
    return {
      label: 'Estoque baixo',
      badgeClass: 'bg-amber-50 text-amber-800 border border-amber-300',
    };
  }
  return {
    label: 'Em estoque',
    badgeClass: 'bg-[#009BA8]/10 text-[#007B85] border border-[#009BA8]/30',
  };
}

function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = vals[i] || '';
    });
    return row;
  });
}

export function AdminProductsTab({
  products,
  categories,
  collections,
  onReload,
}: {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  onReload: () => Promise<void>;
}) {
  const { showToast, refreshStoreData } = useStore();
  const [editing, setEditing] = useState<Omit<Product, 'createdAt' | 'updatedAt'> | null>(null);
  const [stockInput, setStockInput] = useState('10');
  const [isNewDoc, setIsNewDoc] = useState(true);
  const [saving, setSaving] = useState(false);

  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [rowStockDrafts, setRowStockDrafts] = useState<Record<string, string>>({});
  const [updatingStockId, setUpdatingStockId] = useState<string | null>(null);

  const [newSize, setNewSize] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2EC4B6');

  const [importDrafts, setImportDrafts] = useState<Array<Omit<Product, 'createdAt' | 'updatedAt'>>>([]);
  const [showImport, setShowImport] = useState(false);

  const stockStats = useMemo(() => {
    let totalUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const p of products) {
      const s = clampStockValue(p.stock);
      totalUnits += s;
      if (s === 0) outOfStockCount += 1;
      else if (s <= 5) lowStockCount += 1;
    }
    return { totalUnits, lowStockCount, outOfStockCount };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const s = clampStockValue(p.stock);
      if (stockFilter === 'in_stock' && s <= 0) return false;
      if (stockFilter === 'low_stock' && (s === 0 || s > 5)) return false;
      if (stockFilter === 'out_of_stock' && s > 0) return false;
      if (q) {
        const hay = `${p.name} ${p.code} ${p.categorySlug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchTerm, stockFilter]);

  function setEditingStockValue(nextVal: number) {
    const clamped = clampStockValue(nextVal);
    setStockInput(String(clamped));
    setEditing((prev) => (prev ? { ...prev, stock: clamped } : prev));
  }

  function startNew() {
    const id = generateId('prod');
    const firstCat = categories[0];
    setEditing({
      ...EMPTY_PRODUCT,
      id,
      code: `SM-${Math.floor(100 + Math.random() * 900)}`,
      categoryId: firstCat?.id || 'cat-biquinis',
      categorySlug: firstCat?.slug || 'biquinis',
    });
    setStockInput('10');
    setIsNewDoc(true);
  }

  function startEdit(p: Product) {
    const safeStock = clampStockValue(p.stock);
    setEditing({
      ...p,
      stock: safeStock,
      collectionIds: p.collectionIds || [],
      complementIds: p.complementIds || [],
      promoPrice: p.promoPrice ?? null,
    });
    setStockInput(String(safeStock));
    setIsNewDoc(false);
  }

  function duplicateProduct(p: Product) {
    const id = generateId('prod');
    const safeStock = clampStockValue(p.stock);
    setEditing({
      ...p,
      id,
      stock: safeStock,
      name: `${p.name} (Cópia)`,
      slug: `${p.slug}-copia-${Date.now().toString().slice(-4)}`,
      code: `${p.code}-CP`,
      isPublished: false,
      salesCount: 0,
    });
    setStockInput(String(safeStock));
    setIsNewDoc(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) {
      showToast('Informe o nome da peça.', 'error');
      return;
    }
    setSaving(true);
    try {
      const matchedCategory = categories.find((c) => c.slug === editing.categorySlug);
      const parsedStock = stockInput === '' ? 0 : clampStockValue(stockInput);
      const payload: Omit<Product, 'createdAt' | 'updatedAt'> = {
        ...editing,
        categoryId: matchedCategory?.id || editing.categoryId || '',
        slug: editing.slug.trim() ? slugify(editing.slug) : slugify(editing.name),
        price: Number(editing.price) || 0,
        promoPrice:
          editing.promoPrice != null && Number(editing.promoPrice) > 0
            ? Number(editing.promoPrice)
            : null,
        stock: parsedStock,
        salesCount: Math.max(0, Math.floor(Number(editing.salesCount) || 0)),
      };
      await saveProductAdmin(payload, isNewDoc);
      showToast('Produto e estoque salvos no Firestore.', 'success');
      setEditing(null);
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar produto.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStockSave(product: Product, nextStockRaw: number) {
    const nextStock = clampStockValue(nextStockRaw);
    setUpdatingStockId(product.id);
    try {
      await updateProductStockAdmin(product.id, nextStock);
      setRowStockDrafts((prev) => {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      });
      showToast(`Estoque de "${product.name}" atualizado para ${nextStock} un.`, 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar estoque.', 'error');
    } finally {
      setUpdatingStockId(null);
    }
  }

  async function handleTogglePublish(p: Product) {
    try {
      await saveProductAdmin({ ...p, isPublished: !p.isPublished }, false);
      showToast(p.isPublished ? 'Produto despublicado.' : 'Produto publicado.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao alterar status.', 'error');
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteProductAdmin(id);
      showToast('Produto removido.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir.', 'error');
    }
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      try {
        let rawItems: Array<Record<string, unknown>> = [];
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          rawItems = Array.isArray(parsed) ? parsed : [parsed];
        } else {
          rawItems = parseCsvRows(text);
        }
        const drafts = rawItems.map((row, idx) => {
          const name = String(row.name || row.nome || `Peça Importada ${idx + 1}`);
          const id = generateId('imp');
          const rawImages = row.images
            ? Array.isArray(row.images)
              ? row.images.map(String)
              : String(row.images).split('|').filter(Boolean)
            : row.image
              ? [String(row.image)]
              : [];
          return {
            ...EMPTY_PRODUCT,
            id,
            name,
            slug: slugify(`${name}-${idx}`),
            code: String(row.code || row.codigo || `IMP-${idx + 1}`),
            description: String(row.description || row.descricao || ''),
            price: Number(row.price || row.preco || 0),
            stock: Math.max(0, Math.floor(Number(row.stock || row.estoque || 0))),
            categorySlug: slugify(String(row.category || row.categoria || 'biquinis')) || 'biquinis',
            images: rawImages,
            isPublished: false, // Sempre revisado antes da publicação
          };
        });
        setImportDrafts(drafts);
        showToast(`${drafts.length} item(ns) carregado(s) para revisão.`, 'success');
      } catch {
        showToast('Arquivo CSV/JSON inválido.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleSaveImportDrafts() {
    if (importDrafts.length === 0) return;
    setSaving(true);
    try {
      for (const draft of importDrafts) {
        await saveProductAdmin(draft, true);
      }
      setImportDrafts([]);
      setShowImport(false);
      showToast('Produtos importados salvos como rascunho para revisão.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar importação.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Produtos ({products.length})</h2>
          <p className="text-xs text-[#5C6168]">
            Cadastre, duplique, organize fotografias múltiplas e controle o estoque em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImport(!showImport)}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-black/20 text-xs uppercase tracking-wider hover:bg-black/5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Importar CSV / JSON
          </button>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
          >
            <Plus className="w-4 h-4" />
            Novo Produto
          </button>
        </div>
      </div>

      {/* CSV / JSON Import Area */}
      {showImport && (
        <div className="bg-white border border-black/15 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-xl">Importação de Catálogo (CSV ou JSON)</h3>
              <p className="text-xs text-[#5C6168]">
                Colunas aceitas: name/nome, code/codigo, price/preco, stock/estoque, category/categoria, description/descricao, images (separadas por |). Itens entram como rascunho para revisão antes de publicar.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Selecionar Arquivo
              <input
                type="file"
                accept=".csv,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>

          {importDrafts.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-black/10">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FAF8F5] border-b border-black/10 uppercase">
                    <tr>
                      <th className="p-2.5">Nome</th>
                      <th className="p-2.5">Código</th>
                      <th className="p-2.5">Preço (R$)</th>
                      <th className="p-2.5">Estoque</th>
                      <th className="p-2.5">Publicar?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {importDrafts.map((d, idx) => (
                      <tr key={d.id}>
                        <td className="p-2">
                          <input
                            type="text"
                            value={d.name}
                            onChange={(e) => {
                              const next = [...importDrafts];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setImportDrafts(next);
                            }}
                            className="w-full border border-black/15 px-2 py-1"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={d.code}
                            onChange={(e) => {
                              const next = [...importDrafts];
                              next[idx] = { ...next[idx], code: e.target.value };
                              setImportDrafts(next);
                            }}
                            className="w-24 border border-black/15 px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            step="0.01"
                            value={d.price}
                            onChange={(e) => {
                              const next = [...importDrafts];
                              next[idx] = { ...next[idx], price: Number(e.target.value) };
                              setImportDrafts(next);
                            }}
                            className="w-24 border border-black/15 px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            value={d.stock}
                            onChange={(e) => {
                              const next = [...importDrafts];
                              next[idx] = { ...next[idx], stock: Number(e.target.value) };
                              setImportDrafts(next);
                            }}
                            className="w-20 border border-black/15 px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={d.isPublished}
                            onChange={(e) => {
                              const next = [...importDrafts];
                              next[idx] = { ...next[idx], isPublished: e.target.checked };
                              setImportDrafts(next);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveImportDrafts}
                className="px-5 py-2.5 bg-[#009BA8] text-white text-xs uppercase tracking-wider"
              >
                {saving ? 'Importando...' : `Confirmar Importação (${importDrafts.length} peças)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Product Editor Form */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-black/15 p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-black/10 pb-4">
            <h3 className="font-display text-2xl">
              {isNewDoc ? 'Cadastrar Nova Peça' : `Editando: ${editing.name}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs underline"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Nome da peça *
              </label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    name: e.target.value,
                    slug: isNewDoc ? slugify(e.target.value) : editing.slug,
                  })
                }
                className="w-full border border-black/20 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Código / SKU *
              </label>
              <input
                type="text"
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                className="w-full border border-black/20 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Preço (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                min={0}
                value={editing.price}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full border border-black/20 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Preço Promocional (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={editing.promoPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    promoPrice: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="Opcional"
                className="w-full border border-black/20 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Categoria
              </label>
              <select
                value={editing.categorySlug}
                onChange={(e) => {
                  const nextSlug = e.target.value;
                  const matched = categories.find((c) => c.slug === nextSlug);
                  setEditing({
                    ...editing,
                    categorySlug: nextSlug,
                    categoryId: matched?.id || editing.categoryId || '',
                  });
                }}
                className="w-full border border-black/20 px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Coleções vinculadas
              </label>
              <div className="flex flex-wrap gap-3 pt-1">
                {collections.map((col) => {
                  const checked = (editing.collectionIds || []).includes(col.id);
                  return (
                    <label key={col.id} className="inline-flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const curr = editing.collectionIds || [];
                          setEditing({
                            ...editing,
                            collectionIds: e.target.checked
                              ? [...curr, col.id]
                              : curr.filter((x) => x !== col.id),
                          });
                        }}
                      />
                      {col.name}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Stock Quantity Control */}
            <div className="sm:col-span-3 bg-[#FAF8F5] border border-black/15 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#009BA8]" />
                  <label
                    htmlFor="admin-product-stock-input"
                    className="text-xs uppercase tracking-wider font-medium text-[#1F2328]"
                  >
                    Quantidade em Estoque *
                  </label>
                </div>
                {(() => {
                  const previewStock = stockInput === '' ? 0 : clampStockValue(stockInput);
                  const meta = getStockStatusMeta(previewStock);
                  return (
                    <span className={`px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${meta.badgeClass}`}>
                      {meta.label} ({previewStock} un.)
                    </span>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditingStockValue((stockInput === '' ? 0 : clampStockValue(stockInput)) - 1)
                  }
                  className="inline-flex items-center justify-center w-9 h-10 bg-white border border-black/20 hover:bg-black/5"
                  title="Diminuir 1 unidade"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id="admin-product-stock-input"
                  type="text"
                  inputMode="numeric"
                  required
                  value={stockInput}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '');
                    if (digitsOnly === '') {
                      setStockInput('');
                      setEditing({ ...editing, stock: 0 });
                      return;
                    }
                    const clamped = clampStockValue(digitsOnly);
                    setStockInput(String(clamped));
                    setEditing({ ...editing, stock: clamped });
                  }}
                  onBlur={() => {
                    if (stockInput === '') {
                      setStockInput('0');
                    }
                  }}
                  placeholder="0"
                  className="w-28 h-10 bg-white border border-black/25 px-3 text-center font-mono text-base font-medium"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditingStockValue((stockInput === '' ? 0 : clampStockValue(stockInput)) + 1)
                  }
                  className="inline-flex items-center justify-center w-9 h-10 bg-white border border-black/20 hover:bg-black/5"
                  title="Adicionar 1 unidade"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <div className="flex flex-wrap items-center gap-1.5 sm:ml-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingStockValue((stockInput === '' ? 0 : clampStockValue(stockInput)) + 5)
                    }
                    className="px-3 h-10 bg-white border border-black/20 text-xs font-mono hover:border-[#009BA8] hover:text-[#009BA8]"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingStockValue((stockInput === '' ? 0 : clampStockValue(stockInput)) + 10)
                    }
                    className="px-3 h-10 bg-white border border-black/20 text-xs font-mono hover:border-[#009BA8] hover:text-[#009BA8]"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingStockValue(0)}
                    className="px-3 h-10 bg-white border border-black/20 text-xs uppercase tracking-wider text-[#5C6168] hover:border-[#D93879] hover:text-[#D93879]"
                  >
                    Zerar
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#5C6168]">
                Quando estiver em 0, a peça aparece como &ldquo;Esgotado&rdquo; na loja. O estoque é abatido automaticamente a cada venda confirmada.
              </p>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Descrição
              </label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full border border-black/20 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Guia de medidas
              </label>
              <input
                type="text"
                value={editing.sizeGuide || ''}
                onChange={(e) => setEditing({ ...editing, sizeGuide: e.target.value })}
                placeholder="Ex: P (36-38) · M (40-42) · G (44)"
                className="w-full border border-black/20 px-3 py-2"
              />
            </div>
          </div>

          {/* Sizes & Colors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-black/10 pt-5">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#5C6168]">Tamanhos</p>
              <div className="flex flex-wrap gap-2">
                {editing.sizes.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] border border-black/15 text-xs"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          sizes: editing.sizes.filter((x) => x !== s),
                        })
                      }
                      className="text-[#D93879]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value.toUpperCase())}
                  placeholder="Ex: GG"
                  className="w-28 border border-black/20 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newSize.trim()) return;
                    if (!editing.sizes.includes(newSize.trim())) {
                      setEditing({
                        ...editing,
                        sizes: [...editing.sizes, newSize.trim()],
                      });
                    }
                    setNewSize('');
                  }}
                  className="px-3 py-1.5 border border-black/20 text-xs"
                >
                  Adicionar
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#5C6168]">Cores</p>
              <div className="flex flex-wrap gap-2">
                {editing.colors.map((c, idx) => (
                  <span
                    key={`${c.name}-${idx}`}
                    className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#FAF8F5] border border-black/15 text-xs"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/20"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          colors: editing.colors.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[#D93879]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-9 h-8 border border-black/20"
                />
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Nome da cor"
                  className="flex-1 border border-black/20 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColorName.trim()) return;
                    const color: ProductColor = {
                      name: newColorName.trim(),
                      hex: newColorHex,
                      imageIndex: 0,
                    };
                    setEditing({ ...editing, colors: [...editing.colors, color] });
                    setNewColorName('');
                  }}
                  className="px-3 py-1.5 border border-black/20 text-xs"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>

          {/* Multiple Image Uploader */}
          <div className="border-t border-black/10 pt-5">
            <MultiImageUploader
              images={editing.images}
              onChange={(next) => setEditing({ ...editing, images: next })}
              label="Galeria de Fotografias (a primeira é a imagem principal)"
              allowInlineFallback
            />
          </div>

          {/* Toggles & SEO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-black/10 pt-5 text-sm">
            <div className="flex flex-wrap gap-5 items-center">
              <label className="inline-flex items-center gap-2 text-xs uppercase tracking-wider">
                <input
                  type="checkbox"
                  checked={editing.isPublished}
                  onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
                />
                Publicado na loja
              </label>
              <label className="inline-flex items-center gap-2 text-xs uppercase tracking-wider">
                <input
                  type="checkbox"
                  checked={editing.isNew}
                  onChange={(e) => setEditing({ ...editing, isNew: e.target.checked })}
                />
                Novidade
              </label>
              <label className="inline-flex items-center gap-2 text-xs uppercase tracking-wider">
                <input
                  type="checkbox"
                  checked={editing.isFeatured}
                  onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
                />
                Destaque
              </label>
            </div>
            <div>
              <input
                type="text"
                value={editing.seoTitle || ''}
                onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                placeholder="SEO Meta Title (opcional)"
                className="w-full border border-black/20 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-5 py-2.5 border border-black/20 text-xs uppercase tracking-wider"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-7 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
            >
              {saving ? 'Salvando...' : 'Salvar Produto'}
            </button>
          </div>
        </form>
      )}

      {/* Stock Summary Strip & Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-black/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Total em Estoque</p>
          <p className="font-mono text-2xl mt-1 tabular-nums">{stockStats.totalUnits} un.</p>
        </div>
        <div className="bg-white border border-black/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Estoque Baixo (1–5 un.)</p>
          <p className="font-mono text-2xl mt-1 tabular-nums text-amber-700">
            {stockStats.lowStockCount} {stockStats.lowStockCount === 1 ? 'peça' : 'peças'}
          </p>
        </div>
        <div className="bg-white border border-black/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#5C6168]">Esgotados (0 un.)</p>
          <p className="font-mono text-2xl mt-1 tabular-nums text-[#D93879]">
            {stockStats.outOfStockCount} {stockStats.outOfStockCount === 1 ? 'peça' : 'peças'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `Todos (${products.length})` },
              { id: 'in_stock', label: 'Em estoque' },
              { id: 'low_stock', label: `Estoque baixo (${stockStats.lowStockCount})` },
              { id: 'out_of_stock', label: `Esgotados (${stockStats.outOfStockCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStockFilter(f.id)}
              className={`px-3 py-1.5 text-xs uppercase tracking-wider border ${
                stockFilter === f.id
                  ? 'bg-[#1F2328] text-white border-[#1F2328]'
                  : 'bg-white border-black/15 text-[#5C6168] hover:border-black/40'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar peça, SKU ou categoria..."
          className="w-full sm:w-64 bg-white border border-black/20 px-3 py-1.5 text-xs"
        />
      </div>

      {/* Products Table */}
      <div className="bg-white border border-black/10 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-black/10 text-[11px] uppercase tracking-wider text-[#5C6168]">
              <th className="py-3 px-4">Peça</th>
              <th className="py-3 px-4">Categoria</th>
              <th className="py-3 px-4">Preço</th>
              <th className="py-3 px-4">Quantidade em Estoque</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#5C6168]">
                  Nenhuma peça encontrada com os filtros selecionados.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                const currentStock = clampStockValue(p.stock);
                const draftValue = rowStockDrafts[p.id] ?? String(currentStock);
                const parsedDraft = draftValue === '' ? 0 : clampStockValue(draftValue);
                const isDirty = parsedDraft !== currentStock;
                const isUpdatingRow = updatingStockId === p.id;
                const stockMeta = getStockStatusMeta(currentStock);

                return (
                  <tr key={p.id} className="hover:bg-[#FAF8F5]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-12 bg-[#EFE6DD] shrink-0 overflow-hidden">
                          {p.images[0] && (
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs font-mono text-[#5C6168]">{p.code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs capitalize">{p.categorySlug}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">
                      {p.promoPrice && p.promoPrice < p.price ? (
                        <span>
                          <strong className="text-[#D93879]">{formatBRL(p.promoPrice)}</strong>{' '}
                          <span className="line-through text-[#5C6168]">{formatBRL(p.price)}</span>
                        </span>
                      ) : (
                        formatBRL(p.price)
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isUpdatingRow || currentStock <= 0}
                            onClick={() => handleQuickStockSave(p, currentStock - 1)}
                            title="Diminuir 1"
                            className="inline-flex items-center justify-center w-7 h-7 border border-black/20 bg-white hover:bg-black/5 disabled:opacity-40"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Estoque de ${p.name}`}
                            disabled={isUpdatingRow}
                            value={draftValue}
                            onChange={(e) => {
                              const digitsOnly = e.target.value.replace(/\D/g, '');
                              setRowStockDrafts((prev) => ({
                                ...prev,
                                [p.id]: digitsOnly,
                              }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && isDirty) {
                                e.preventDefault();
                                handleQuickStockSave(p, parsedDraft);
                              }
                            }}
                            className="w-14 h-7 border border-black/20 bg-white px-1.5 text-center font-mono text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={isUpdatingRow}
                            onClick={() => handleQuickStockSave(p, currentStock + 1)}
                            title="Aumentar 1"
                            className="inline-flex items-center justify-center w-7 h-7 border border-black/20 bg-white hover:bg-black/5 disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          {isDirty && (
                            <button
                              type="button"
                              disabled={isUpdatingRow}
                              onClick={() => handleQuickStockSave(p, parsedDraft)}
                              className="inline-flex items-center gap-1 px-2 h-7 bg-[#009BA8] text-white text-[10px] uppercase tracking-wider hover:bg-[#1F2328] disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Salvar
                            </button>
                          )}
                        </div>
                        <span className={`inline-block w-fit px-1.5 py-0.5 text-[10px] uppercase tracking-wider ${stockMeta.badgeClass}`}>
                          {stockMeta.label}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(p)}
                        className={`text-xs underline ${
                          p.isPublished ? 'text-[#009BA8]' : 'text-[#5C6168]'
                        }`}
                      >
                        {p.isPublished ? 'Publicado' : 'Rascunho'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="underline hover:text-[#009BA8]"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          title="Duplicar"
                          onClick={() => duplicateProduct(p)}
                          className="text-[#5C6168] hover:text-[#1F2328]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Excluir"
                          onClick={() => handleDelete(p.id)}
                          className="text-[#5C6168] hover:text-[#D93879]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

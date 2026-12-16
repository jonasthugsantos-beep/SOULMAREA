import React, { useState } from 'react';
import { Copy, FileSpreadsheet, Plus, Trash2, Upload } from 'lucide-react';
import { MultiImageUploader } from './MultiImageUploader';
import { useStore } from '../../context/StoreContext';
import { formatBRL, generateId, slugify } from '../../lib/formatters';
import { deleteProductAdmin, saveProductAdmin } from '../../services/firestoreService';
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
  const [isNewDoc, setIsNewDoc] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newSize, setNewSize] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2EC4B6');

  const [importDrafts, setImportDrafts] = useState<Array<Omit<Product, 'createdAt' | 'updatedAt'>>>([]);
  const [showImport, setShowImport] = useState(false);

  function startNew() {
    const id = generateId('prod');
    setEditing({
      ...EMPTY_PRODUCT,
      id,
      code: `SM-${Math.floor(100 + Math.random() * 900)}`,
      categorySlug: categories[0]?.slug || 'biquinis',
    });
    setIsNewDoc(true);
  }

  function startEdit(p: Product) {
    setEditing({
      ...p,
      collectionIds: p.collectionIds || [],
      complementIds: p.complementIds || [],
      promoPrice: p.promoPrice ?? null,
    });
    setIsNewDoc(false);
  }

  function duplicateProduct(p: Product) {
    const id = generateId('prod');
    setEditing({
      ...p,
      id,
      name: `${p.name} (Cópia)`,
      slug: `${p.slug}-copia-${Date.now().toString().slice(-4)}`,
      code: `${p.code}-CP`,
      isPublished: false,
      salesCount: 0,
    });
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
      const payload: Omit<Product, 'createdAt' | 'updatedAt'> = {
        ...editing,
        slug: editing.slug.trim() ? slugify(editing.slug) : slugify(editing.name),
        price: Number(editing.price) || 0,
        promoPrice:
          editing.promoPrice != null && Number(editing.promoPrice) > 0
            ? Number(editing.promoPrice)
            : null,
        stock: Math.max(0, Math.floor(Number(editing.stock) || 0)),
        salesCount: Math.max(0, Math.floor(Number(editing.salesCount) || 0)),
      };
      await saveProductAdmin(payload, isNewDoc);
      showToast('Produto salvo no Firestore.', 'success');
      setEditing(null);
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar produto.', 'error');
    } finally {
      setSaving(false);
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
                Estoque *
              </label>
              <input
                type="number"
                required
                min={0}
                value={editing.stock}
                onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                className="w-full border border-black/20 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
                Categoria
              </label>
              <select
                value={editing.categorySlug}
                onChange={(e) => setEditing({ ...editing, categorySlug: e.target.value })}
                className="w-full border border-black/20 px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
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

      {/* Products Table */}
      <div className="bg-white border border-black/10 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-black/10 text-[11px] uppercase tracking-wider text-[#5C6168]">
              <th className="py-3 px-4">Peça</th>
              <th className="py-3 px-4">Categoria</th>
              <th className="py-3 px-4">Preço</th>
              <th className="py-3 px-4">Estoque</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {products.map((p) => (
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
                <td className="py-3 px-4 font-mono tabular-nums text-xs">{p.stock} un.</td>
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

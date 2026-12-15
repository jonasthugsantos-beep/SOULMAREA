import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { MultiImageUploader } from './MultiImageUploader';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_HERO_BANNER, DEFAULT_STYLE_CARDS } from '../../lib/editorialDefaults';
import { generateId, slugify } from '../../lib/formatters';
import {
  deleteBannerAdmin,
  deleteCampaignAdmin,
  deleteCategoryAdmin,
  deleteCollectionAdmin,
  saveBannerAdmin,
  saveCampaignAdmin,
  saveCategoryAdmin,
  saveCollectionAdmin,
  saveStoreSettingsAdmin,
  seedDefaultCategoriesAdmin,
} from '../../services/firestoreService';
import type {
  Banner,
  Campaign,
  Category,
  Collection,
  InstagramGalleryItem,
  StyleCardItem,
} from '../../types';

export function AdminCmsTab({
  banners,
  campaigns,
  collections,
  categories,
  onReload,
}: {
  banners: Banner[];
  campaigns: Campaign[];
  collections: Collection[];
  categories: Category[];
  onReload: () => Promise<void>;
}) {
  const { settings, showToast, refreshStoreData } = useStore();

  const [heroForm, setHeroForm] = useState<Omit<Banner, 'createdAt' | 'updatedAt'>>(
    () => banners.find((b) => b.position === 'hero') || DEFAULT_HERO_BANNER
  );

  // "Navegue por Estilo" state
  const [styleSubtitle, setStyleSubtitle] = useState(
    () => settings.styleSectionSubtitle || 'Navegue por Estilo'
  );
  const [styleTitle, setStyleTitle] = useState(
    () => settings.styleSectionTitle || 'Silhuetas de Verão'
  );
  const [styleCards, setStyleCards] = useState<StyleCardItem[]>(() =>
    settings.styleCards && settings.styleCards.length > 0
      ? settings.styleCards
      : DEFAULT_STYLE_CARDS
  );
  const [editingStyleCard, setEditingStyleCard] = useState<StyleCardItem | null>(null);
  const [savingStyle, setSavingStyle] = useState(false);

  // Collections / Categories / Campaigns / Instagram state
  const [newCol, setNewCol] = useState<Omit<Collection, 'createdAt' | 'updatedAt'> | null>(null);
  const [newCat, setNewCat] = useState<Omit<Category, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNewCatMode, setIsNewCatMode] = useState(false);
  const [seedingCats, setSeedingCats] = useState(false);
  const [newCamp, setNewCamp] = useState<Omit<Campaign, 'createdAt' | 'updatedAt'> | null>(null);
  const [igItems, setIgItems] = useState<InstagramGalleryItem[]>(
    settings.instagramGallery || []
  );

  useEffect(() => {
    const hero = banners.find((b) => b.position === 'hero');
    if (hero) setHeroForm(hero);
  }, [banners]);

  useEffect(() => {
    setStyleSubtitle(settings.styleSectionSubtitle || 'Navegue por Estilo');
    setStyleTitle(settings.styleSectionTitle || 'Silhuetas de Verão');
    setStyleCards(
      settings.styleCards && settings.styleCards.length > 0
        ? settings.styleCards
        : DEFAULT_STYLE_CARDS
    );
    setIgItems(settings.instagramGallery || []);
  }, [settings]);

  async function handleSaveHero(e: React.FormEvent) {
    e.preventDefault();
    try {
      const exists = banners.some((b) => b.id === heroForm.id);
      await saveBannerAdmin(heroForm, !exists);
      showToast('Banner principal atualizado.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar banner.', 'error');
    }
  }

  async function persistStyleSection(
    nextCards: StyleCardItem[],
    nextSubtitle = styleSubtitle,
    nextTitle = styleTitle,
    toastMsg = 'Seção "Navegue por Estilo" atualizada.'
  ) {
    setSavingStyle(true);
    try {
      await saveStoreSettingsAdmin({
        ...settings,
        styleSectionSubtitle: nextSubtitle.trim() || 'Navegue por Estilo',
        styleSectionTitle: nextTitle.trim() || 'Silhuetas de Verão',
        styleCards: nextCards,
      });
      showToast(toastMsg, 'success');
      await refreshStoreData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar cards de estilo.', 'error');
    } finally {
      setSavingStyle(false);
    }
  }

  async function handleSaveStyleCardForm(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStyleCard) return;
    if (!editingStyleCard.title.trim()) {
      showToast('Informe o título do card.', 'error');
      return;
    }
    const cleanCard: StyleCardItem = {
      ...editingStyleCard,
      title: editingStyleCard.title.trim(),
      subtitle: (editingStyleCard.subtitle || '').trim(),
      link: (editingStyleCard.link || '/catalogo').trim(),
      imageUrl: (editingStyleCard.imageUrl || '').trim(),
      order: Math.max(0, Math.round(Number(editingStyleCard.order) || 1)),
      active: editingStyleCard.active !== false,
    };

    const exists = styleCards.some((c) => c.id === cleanCard.id);
    const nextCards = exists
      ? styleCards.map((c) => (c.id === cleanCard.id ? cleanCard : c))
      : [...styleCards, cleanCard];
    const sorted = [...nextCards].sort((a, b) => a.order - b.order);

    setStyleCards(sorted);
    setEditingStyleCard(null);
    await persistStyleSection(sorted, styleSubtitle, styleTitle, 'Card de estilo salvo na Home.');
  }

  async function handleDeleteStyleCard(id: string) {
    const nextCards = styleCards.filter((c) => c.id !== id);
    setStyleCards(nextCards);
    await persistStyleSection(nextCards, styleSubtitle, styleTitle, 'Card removido da seção.');
  }

  async function handleResetStyleCards() {
    setStyleSubtitle('Navegue por Estilo');
    setStyleTitle('Silhuetas de Verão');
    setStyleCards(DEFAULT_STYLE_CARDS);
    setEditingStyleCard(null);
    await persistStyleSection(
      DEFAULT_STYLE_CARDS,
      'Navegue por Estilo',
      'Silhuetas de Verão',
      'Cards padrão restaurados.'
    );
  }

  async function handleSaveCollection(e: React.FormEvent) {
    e.preventDefault();
    if (!newCol) return;
    try {
      const exists = collections.some((c) => c.id === newCol.id);
      await saveCollectionAdmin(
        { ...newCol, slug: slugify(newCol.slug || newCol.name) },
        !exists
      );
      setNewCol(null);
      showToast('Coleção salva.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar coleção.', 'error');
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCat) return;
    try {
      const exists = categories.some((c) => c.id === newCat.id);
      await saveCategoryAdmin(
        { ...newCat, slug: slugify(newCat.slug || newCat.name) },
        !exists
      );
      setNewCat(null);
      setIsNewCatMode(false);
      showToast('Categoria salva com sucesso.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar categoria.', 'error');
    }
  }

  async function handleSeedCategories() {
    setSeedingCats(true);
    try {
      await seedDefaultCategoriesAdmin();
      showToast('Categorias iniciais importadas para edição.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao importar categorias.', 'error');
    } finally {
      setSeedingCats(false);
    }
  }

  async function handleSaveCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!newCamp) return;
    try {
      const exists = campaigns.some((c) => c.id === newCamp.id);
      await saveCampaignAdmin(newCamp, !exists);
      setNewCamp(null);
      showToast('Campanha salva.', 'success');
      await Promise.all([onReload(), refreshStoreData()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar campanha.', 'error');
    }
  }

  async function handleSaveIgGallery() {
    try {
      await saveStoreSettingsAdmin({
        ...settings,
        instagramGallery: igItems,
      });
      showToast('Galeria Instagram atualizada.', 'success');
      await refreshStoreData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar galeria.', 'error');
    }
  }

  const destinationSuggestions = [
    ...categories.map((cat) => ({
      label: `Categoria: ${cat.name}`,
      path: `/categoria/${cat.slug}`,
    })),
    ...collections.map((col) => ({
      label: `Coleção: ${col.name}`,
      path: `/colecao/${col.slug}`,
    })),
    { label: 'Novidades (/catalogo?novidades=true)', path: '/catalogo?novidades=true' },
    { label: 'Mais Vendidos (/catalogo?ordem=mais-vendidos)', path: '/catalogo?ordem=mais-vendidos' },
    { label: 'Sale (/catalogo?sale=true)', path: '/catalogo?sale=true' },
    { label: 'Catálogo Completo (/catalogo)', path: '/catalogo' },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Hero Banner */}
      <form onSubmit={handleSaveHero} className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3">
          <h3 className="font-display text-2xl">Banner Principal (Hero da Home)</h3>
          <button
            type="submit"
            className="btn-luxury px-5 py-2.5 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
          >
            Salvar Hero
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Título editorial
            </label>
            <input
              type="text"
              value={heroForm.title}
              onChange={(e) => setHeroForm({ ...heroForm, title: e.target.value })}
              className="w-full border border-black/20 rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Subtítulo
            </label>
            <input
              type="text"
              value={heroForm.subtitle || ''}
              onChange={(e) => setHeroForm({ ...heroForm, subtitle: e.target.value })}
              className="w-full border border-black/20 rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Texto do Botão
            </label>
            <input
              type="text"
              value={heroForm.ctaText || ''}
              onChange={(e) => setHeroForm({ ...heroForm, ctaText: e.target.value })}
              className="w-full border border-black/20 rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              Link de destino
            </label>
            <input
              type="text"
              value={heroForm.ctaLink || ''}
              onChange={(e) => setHeroForm({ ...heroForm, ctaLink: e.target.value })}
              className="w-full border border-black/20 rounded-xl px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs uppercase tracking-wider text-[#5C6168] mb-1">
              URL de Vídeo de Campanha (opcional — MP4 leve)
            </label>
            <input
              type="url"
              value={heroForm.videoUrl || ''}
              onChange={(e) => setHeroForm({ ...heroForm, videoUrl: e.target.value })}
              className="w-full border border-black/20 rounded-xl px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <MultiImageUploader
            multiple={false}
            label="Imagem Desktop (16:9)"
            images={heroForm.desktopImage ? [heroForm.desktopImage] : []}
            onChange={(urls) => setHeroForm({ ...heroForm, desktopImage: urls[0] || '' })}
          />
          <MultiImageUploader
            multiple={false}
            label="Imagem Mobile (vertical)"
            images={heroForm.mobileImage ? [heroForm.mobileImage] : []}
            onChange={(urls) => setHeroForm({ ...heroForm, mobileImage: urls[0] || '' })}
          />
        </div>
      </form>

      {/* 2. Navegue por Estilo (Cards da Home) */}
      <div className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3">
          <div>
            <h3 className="font-display text-2xl">Navegue por Estilo (Cards da Home)</h3>
            <p className="text-xs text-[#5C6168]">
              Edite os títulos, fotos, links e ordem dos cards exibidos logo abaixo do banner principal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetStyleCards}
              disabled={savingStyle}
              className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 border border-black/20 text-xs uppercase tracking-wider hover:border-[#1F2328]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restaurar Padrão
            </button>
            <button
              type="button"
              onClick={() =>
                setEditingStyleCard({
                  id: generateId('style'),
                  title: '',
                  subtitle: '',
                  link: '/categoria/biquinis',
                  imageUrl: '',
                  order: styleCards.length + 1,
                  active: true,
                })
              }
              className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
            >
              <Plus className="w-3.5 h-3.5" /> Novo Card
            </button>
          </div>
        </div>

        {/* Section Heading Editor */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-[#FAF8F5] rounded-2xl p-4 border border-black/10">
          <div className="sm:col-span-4">
            <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
              Subtítulo da Seção
            </label>
            <input
              type="text"
              value={styleSubtitle}
              onChange={(e) => setStyleSubtitle(e.target.value)}
              placeholder="Navegue por Estilo"
              className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm bg-white"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
              Título Principal da Seção
            </label>
            <input
              type="text"
              value={styleTitle}
              onChange={(e) => setStyleTitle(e.target.value)}
              placeholder="Silhuetas de Verão"
              className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm bg-white"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={savingStyle}
              onClick={() => persistStyleSection(styleCards, styleSubtitle, styleTitle)}
              className="btn-luxury w-full py-2.5 bg-[#009BA8] text-white text-xs uppercase tracking-wider hover:bg-[#1F2328] disabled:opacity-50"
            >
              {savingStyle ? 'Salvando...' : 'Salvar Títulos'}
            </button>
          </div>
        </div>

        {/* Style Card Form */}
        {editingStyleCard && (
          <form
            onSubmit={handleSaveStyleCardForm}
            className="p-4 sm:p-5 bg-[#FAF8F5] rounded-2xl border border-[#009BA8]/40 space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#009BA8]">
                {styleCards.some((c) => c.id === editingStyleCard.id)
                  ? `Editando Card: ${editingStyleCard.title || 'Sem título'}`
                  : 'Novo Card — Navegue por Estilo'}
              </p>
              <button
                type="button"
                onClick={() => setEditingStyleCard(null)}
                className="text-xs underline text-[#5C6168]"
              >
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Título do Card *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Biquínis"
                  value={editingStyleCard.title}
                  onChange={(e) =>
                    setEditingStyleCard({ ...editingStyleCard, title: e.target.value })
                  }
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Subtítulo Curto
                </label>
                <input
                  type="text"
                  placeholder="Ex: Cortes solares"
                  value={editingStyleCard.subtitle}
                  onChange={(e) =>
                    setEditingStyleCard({ ...editingStyleCard, subtitle: e.target.value })
                  }
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Link de Destino
                </label>
                <input
                  type="text"
                  required
                  placeholder="/categoria/biquinis"
                  value={editingStyleCard.link}
                  onChange={(e) =>
                    setEditingStyleCard({ ...editingStyleCard, link: e.target.value })
                  }
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Atalho de Categoria / Rota
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      setEditingStyleCard({ ...editingStyleCard, link: e.target.value });
                    }
                  }}
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white text-xs"
                >
                  <option value="">Escolher atalho...</option>
                  {destinationSuggestions.map((item) => (
                    <option key={item.path} value={item.path}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <MultiImageUploader
              multiple={false}
              label="Foto do Card (proporção vertical 3:4)"
              images={editingStyleCard.imageUrl ? [editingStyleCard.imageUrl] : []}
              onChange={(urls) =>
                setEditingStyleCard({ ...editingStyleCard, imageUrl: urls[0] || '' })
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs">
                  <span>Ordem:</span>
                  <input
                    type="number"
                    min={0}
                    value={editingStyleCard.order}
                    onChange={(e) =>
                      setEditingStyleCard({
                        ...editingStyleCard,
                        order: Number(e.target.value),
                      })
                    }
                    className="w-20 border border-black/20 rounded-xl px-2.5 py-1.5 bg-white"
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingStyleCard.active !== false}
                    onChange={(e) =>
                      setEditingStyleCard({ ...editingStyleCard, active: e.target.checked })
                    }
                  />
                  Exibir na Home
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStyleCard(null)}
                  className="btn-luxury px-4 py-2 text-xs border border-black/20"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingStyle}
                  className="btn-luxury px-5 py-2 bg-[#009BA8] text-white text-xs uppercase tracking-wider hover:bg-[#1F2328]"
                >
                  {savingStyle ? 'Salvando...' : 'Salvar Card'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Style Cards List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[...styleCards]
            .sort((a, b) => a.order - b.order)
            .map((card) => (
              <div
                key={card.id}
                className="border border-black/10 rounded-2xl p-3 flex flex-col gap-3 bg-[#FAF8F5]/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-16 h-20 rounded-xl bg-[#EFE6DD] shrink-0 overflow-hidden">
                    {card.imageUrl && (
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-[#009BA8] truncate">
                      {card.subtitle || 'Sem subtítulo'}
                    </p>
                    <p className="font-display text-xl leading-tight truncate">{card.title}</p>
                    <p className="text-[11px] text-[#5C6168] truncate mt-0.5">{card.link}</p>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-[#5C6168]">
                      <span>Ordem {card.order}</span>
                      <span>·</span>
                      <span className={card.active !== false ? 'text-[#009BA8]' : 'text-[#D93879]'}>
                        {card.active !== false ? 'Ativo' : 'Oculto'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/10">
                  <button
                    type="button"
                    onClick={() => setEditingStyleCard(card)}
                    className="btn-luxury inline-flex items-center gap-1 px-3 py-1.5 border border-black/20 text-[11px] hover:bg-[#1F2328] hover:text-white"
                  >
                    <Pencil className="w-3 h-3" /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStyleCard(card.id)}
                    aria-label={`Remover card ${card.title}`}
                    className="p-1.5 rounded-full text-[#D93879] hover:bg-[#D93879]/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* 3. Categories (Full Editor) */}
      <div className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-3">
          <div>
            <h3 className="font-display text-2xl">Categorias ({categories.length})</h3>
            <p className="text-xs text-[#5C6168]">
              Gerencie nome, URL (slug), descrição, imagem de capa, ordem e visibilidade no catálogo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categories.length === 0 && (
              <button
                type="button"
                disabled={seedingCats}
                onClick={handleSeedCategories}
                className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 bg-[#009BA8] text-white text-xs uppercase tracking-wider"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seedingCats ? 'Importando...' : 'Importar Categorias Iniciais'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsNewCatMode(true);
                setNewCat({
                  id: generateId('cat'),
                  name: '',
                  slug: '',
                  description: '',
                  imageUrl: '',
                  order: categories.length + 1,
                  active: true,
                  showInMenu: true,
                });
              }}
              className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider hover:bg-[#009BA8]"
            >
              <Plus className="w-3.5 h-3.5" /> Nova Categoria
            </button>
          </div>
        </div>

        {newCat && (
          <form
            onSubmit={handleSaveCategory}
            className="p-4 sm:p-5 bg-[#FAF8F5] rounded-2xl border border-[#009BA8]/40 space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#009BA8]">
                {categories.some((c) => c.id === newCat.id)
                  ? `Editando Categoria: ${newCat.name}`
                  : 'Nova Categoria'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewCat(null);
                  setIsNewCatMode(false);
                }}
                className="text-xs underline text-[#5C6168]"
              >
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Biquínis"
                  value={newCat.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setNewCat({
                      ...newCat,
                      name: nextName,
                      slug: isNewCatMode ? slugify(nextName) : newCat.slug,
                    });
                  }}
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Slug da URL *
                </label>
                <input
                  type="text"
                  required
                  placeholder="biquinis"
                  value={newCat.slug}
                  onChange={(e) => setNewCat({ ...newCat, slug: slugify(e.target.value) })}
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Ordem
                </label>
                <input
                  type="number"
                  min={0}
                  value={newCat.order}
                  onChange={(e) => setNewCat({ ...newCat, order: Number(e.target.value) })}
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] uppercase tracking-wider text-[#5C6168] mb-1">
                  Descrição editorial da categoria (exibida na página da categoria)
                </label>
                <textarea
                  rows={2}
                  placeholder="Descreva esta categoria para suas clientes..."
                  value={newCat.description || ''}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  className="w-full border border-black/20 rounded-xl px-3 py-2 bg-white"
                />
              </div>
            </div>

            <MultiImageUploader
              multiple={false}
              label="Imagem da Categoria (opcional)"
              images={newCat.imageUrl ? [newCat.imageUrl] : []}
              onChange={(urls) => setNewCat({ ...newCat, imageUrl: urls[0] || '' })}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCat.active}
                    onChange={(e) => setNewCat({ ...newCat, active: e.target.checked })}
                  />
                  Categoria Ativa
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCat.showInMenu}
                    onChange={(e) => setNewCat({ ...newCat, showInMenu: e.target.checked })}
                  />
                  Destacar no Menu / Filtros
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewCat(null);
                    setIsNewCatMode(false);
                  }}
                  className="btn-luxury px-4 py-2 text-xs border border-black/20"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-luxury px-5 py-2 bg-[#009BA8] text-white text-xs uppercase tracking-wider hover:bg-[#1F2328]"
                >
                  Salvar Categoria
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3.5 border border-black/10 rounded-2xl p-3 bg-[#FAF8F5]/40"
            >
              <div className="w-14 h-16 rounded-xl bg-[#EFE6DD] shrink-0 overflow-hidden flex items-center justify-center text-[10px] text-[#5C6168]">
                {c.imageUrl ? (
                  <img
                    src={c.imageUrl}
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>Foto</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{c.name}</p>
                <p className="text-[11px] font-mono text-[#5C6168] truncate">/categoria/{c.slug}</p>
                <p className="text-[10px] text-[#5C6168] mt-0.5">
                  Ordem {c.order} · {c.active ? 'Ativa' : 'Oculta'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewCatMode(false);
                    setNewCat(c);
                  }}
                  className="btn-luxury inline-flex items-center gap-1 px-3 py-1.5 border border-black/20 text-[11px] hover:bg-[#1F2328] hover:text-white"
                >
                  <Pencil className="w-3 h-3" /> Editar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCategoryAdmin(c.id);
                    showToast('Categoria removida.', 'neutral');
                    await Promise.all([onReload(), refreshStoreData()]);
                  }}
                  aria-label={`Excluir ${c.name}`}
                  className="p-1.5 rounded-full text-[#D93879] hover:bg-[#D93879]/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Collections */}
      <div className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Coleções ({collections.length})</h3>
          <button
            type="button"
            onClick={() =>
              setNewCol({
                id: generateId('col'),
                name: '',
                slug: '',
                subtitle: '',
                description: '',
                coverImage: '',
                isFeatured: true,
                isPublished: true,
                order: collections.length + 1,
              })
            }
            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Coleção
          </button>
        </div>

        {newCol && (
          <form onSubmit={handleSaveCollection} className="p-4 bg-[#FAF8F5] rounded-2xl border border-black/10 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                placeholder="Nome da coleção"
                value={newCol.name}
                onChange={(e) =>
                  setNewCol({ ...newCol, name: e.target.value, slug: slugify(e.target.value) })
                }
                className="border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
              <input
                type="text"
                placeholder="Subtítulo"
                value={newCol.subtitle || ''}
                onChange={(e) => setNewCol({ ...newCol, subtitle: e.target.value })}
                className="border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
              <textarea
                placeholder="Descrição editorial"
                value={newCol.description || ''}
                onChange={(e) => setNewCol({ ...newCol, description: e.target.value })}
                className="sm:col-span-2 border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <MultiImageUploader
              multiple={false}
              label="Foto de Capa"
              images={newCol.coverImage ? [newCol.coverImage] : []}
              onChange={(urls) => setNewCol({ ...newCol, coverImage: urls[0] || '' })}
            />
            <div className="flex gap-3 items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={newCol.isPublished}
                  onChange={(e) => setNewCol({ ...newCol, isPublished: e.target.checked })}
                />
                Publicada
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setNewCol(null)} className="btn-luxury px-4 py-2 text-xs border">
                  Cancelar
                </button>
                <button type="submit" className="btn-luxury px-5 py-2 bg-[#009BA8] text-white text-xs uppercase">
                  Salvar Coleção
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {collections.map((col) => (
            <div key={col.id} className="flex items-center gap-4 border border-black/10 rounded-2xl p-3">
              <div className="w-16 h-20 rounded-xl bg-[#EFE6DD] shrink-0 overflow-hidden">
                {col.coverImage && (
                  <img
                    src={col.coverImage}
                    alt={col.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{col.name}</p>
                <p className="text-xs text-[#5C6168]">
                  {col.isPublished ? 'Publicada' : 'Oculta'}
                </p>
              </div>
              <div className="flex gap-2 text-xs items-center">
                <button type="button" onClick={() => setNewCol(col)} className="underline">
                  Editar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCollectionAdmin(col.id);
                    await Promise.all([onReload(), refreshStoreData()]);
                  }}
                  className="text-[#D93879]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Campaigns */}
      <div className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Campanhas Editoriais ({campaigns.length})</h3>
          <button
            type="button"
            onClick={() =>
              setNewCamp({
                id: generateId('camp'),
                title: '',
                subtitle: 'CAMPANHA EDITORIAL',
                description: '',
                imageUrl: '',
                ctaText: 'EXPLORAR',
                ctaLink: '/catalogo',
                active: true,
                order: campaigns.length + 1,
              })
            }
            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Campanha
          </button>
        </div>

        {newCamp && (
          <form onSubmit={handleSaveCampaign} className="p-4 bg-[#FAF8F5] rounded-2xl border border-black/10 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                placeholder="Título da campanha"
                value={newCamp.title}
                onChange={(e) => setNewCamp({ ...newCamp, title: e.target.value })}
                className="border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
              <input
                type="text"
                placeholder="Subtítulo"
                value={newCamp.subtitle || ''}
                onChange={(e) => setNewCamp({ ...newCamp, subtitle: e.target.value })}
                className="border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
              <textarea
                placeholder="Texto editorial"
                value={newCamp.description || ''}
                onChange={(e) => setNewCamp({ ...newCamp, description: e.target.value })}
                className="sm:col-span-2 border border-black/20 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <MultiImageUploader
              multiple={false}
              label="Imagem da Campanha"
              images={newCamp.imageUrl ? [newCamp.imageUrl] : []}
              onChange={(urls) => setNewCamp({ ...newCamp, imageUrl: urls[0] || '' })}
            />
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setNewCamp(null)}
                className="btn-luxury px-4 py-2 text-xs border"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-luxury px-5 py-2 bg-[#009BA8] text-white text-xs uppercase">
                Salvar Campanha
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <div key={camp.id} className="flex items-center gap-4 border border-black/10 rounded-2xl p-3">
              <img
                src={camp.imageUrl}
                alt={camp.title}
                referrerPolicy="no-referrer"
                className="w-20 h-14 rounded-xl object-cover bg-[#EFE6DD]"
              />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{camp.title}</p>
                <p className="text-xs text-[#5C6168]">{camp.active ? 'Ativa' : 'Oculta'}</p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button type="button" onClick={() => setNewCamp(camp)} className="underline">
                  Editar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCampaignAdmin(camp.id);
                    await Promise.all([onReload(), refreshStoreData()]);
                  }}
                  className="text-[#D93879]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Manageable Instagram Gallery */}
      <div className="bg-white rounded-3xl border border-black/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl">Galeria Instagram (@soul_marea)</h3>
            <p className="text-xs text-[#5C6168]">
              Exibida na Home quando a API oficial da Meta não estiver configurada no servidor.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveIgGallery}
            className="btn-luxury px-5 py-2 bg-[#1F2328] text-white text-xs uppercase tracking-wider"
          >
            Salvar Galeria
          </button>
        </div>

        <MultiImageUploader
          multiple={true}
          label="Fotos da Galeria @soul_marea"
          images={igItems.map((i) => i.imageUrl)}
          onChange={(urls) =>
            setIgItems(
              urls.map((url, idx) => ({
                id: igItems[idx]?.id || `ig-${idx}-${Date.now()}`,
                imageUrl: url,
                caption: igItems[idx]?.caption || '@soul_marea',
                permalink: settings.instagramUrl || 'https://www.instagram.com/soul_marea/',
                mediaType: 'IMAGE',
              }))
            )
          }
        />
      </div>

      {banners.length > 1 && (
        <div className="bg-white rounded-3xl border border-black/10 p-6 space-y-2">
          <h3 className="font-display text-xl">Outros Banners</h3>
          {banners
            .filter((b) => b.id !== heroForm.id)
            .map((b) => (
              <div key={b.id} className="flex items-center justify-between text-sm py-1">
                <span>{b.title}</span>
                <button
                  type="button"
                  onClick={() => deleteBannerAdmin(b.id).then(onReload)}
                  className="text-xs text-[#D93879]"
                >
                  Remover
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

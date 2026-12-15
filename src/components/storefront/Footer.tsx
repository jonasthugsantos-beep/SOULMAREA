import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, MessageCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppSupportLink } from '../../lib/formatters';
import { subscribeNewsletter } from '../../services/firestoreService';

export function Footer() {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const whatsappHref = buildWhatsAppSupportLink(settings);

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await subscribeNewsletter(email);
      setEmail('');
      showToast('Inscrição confirmada na newsletter SOUL MARÉA.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível concluir a inscrição.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="bg-[#EFE6DD] text-[#1F2328] border-t border-black/10">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b border-black/10">
          {/* Brand & Newsletter */}
          <div className="md:col-span-5 space-y-6">
            <div>
              <Link to="/" className="inline-flex items-center gap-3 mb-2">
                {settings.logoUrl && (
                  <img
                    src={settings.logoUrl}
                    alt={`Logotipo ${settings.brandName || 'SOUL MARÉA'}`}
                    referrerPolicy="no-referrer"
                    className="h-10 sm:h-11 w-auto object-contain shrink-0 drop-shadow-[0_1px_2px_rgba(31,35,40,0.42)] contrast-115 brightness-95"
                  />
                )}
                <h2 className="font-display text-2xl sm:text-3xl tracking-[0.24em] uppercase">
                  {settings.brandName || 'SOUL MARÉA'}
                </h2>
              </Link>
              <p className="text-sm text-[#5C6168] max-w-sm mt-3 leading-relaxed">
                Receba em primeira mão os novos lançamentos, coleções e campanhas editoriais da SOUL MARÉA.
              </p>
            </div>

            <form onSubmit={handleNewsletter} className="flex items-center gap-2 max-w-md border-b border-[#1F2328]/40 focus-within:border-[#1F2328] transition-colors pb-1">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu e-mail"
                className="flex-1 bg-transparent py-2.5 text-sm placeholder:text-[#5C6168] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-luxury px-5 py-2 bg-[#1F2328] text-white text-[10px] tracking-[0.2em] uppercase font-medium hover:bg-[#009BA8] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting ? 'Enviando...' : 'Inscrever-se'}
              </button>
            </form>
          </div>

          {/* Links Columns */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold text-[#1F2328]">
              Institucional
            </h3>
            <ul className="space-y-2.5 text-sm text-[#5C6168]">
              <li>
                <Link to="/institucional" className="hover:text-[#1F2328] transition-colors">
                  Sobre a Marca
                </Link>
              </li>
              <li>
                <Link to="/colecoes" className="hover:text-[#1F2328] transition-colors">
                  Coleções
                </Link>
              </li>
              <li>
                <Link to="/catalogo" className="hover:text-[#1F2328] transition-colors">
                  Catálogo Completo
                </Link>
              </li>
              <li>
                <Link to="/politica-de-privacidade" className="hover:text-[#1F2328] transition-colors">
                  Política de Privacidade
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold text-[#1F2328]">
              Atendimento
            </h3>
            <ul className="space-y-2.5 text-sm text-[#5C6168]">
              <li>
                <Link to="/contato" className="hover:text-[#1F2328] transition-colors">
                  Fale Conosco
                </Link>
              </li>
              <li>
                <Link to="/trocas-e-devolucoes" className="hover:text-[#1F2328] transition-colors">
                  Trocas e Devoluções
                </Link>
              </li>
              <li>
                <Link to="/entrega" className="hover:text-[#1F2328] transition-colors">
                  Informações de Entrega
                </Link>
              </li>
              <li>
                <Link to="/meus-pedidos" className="hover:text-[#1F2328] transition-colors">
                  Meus Pedidos
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="text-[11px] tracking-[0.22em] uppercase font-semibold text-[#1F2328]">
              Canais & Pagamento
            </h3>
            <div className="space-y-2.5 text-sm text-[#5C6168]">
              {settings.supportHours && <p>{settings.supportHours}</p>}
              {settings.email && <p>{settings.email}</p>}
              {settings.address && <p>{settings.address}</p>}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  href={settings.instagramUrl || 'https://www.instagram.com/soul_marea/'}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 border border-[#1F2328]/25 bg-white text-[10px] uppercase tracking-[0.16em] text-[#1F2328] hover:border-[#D93879] hover:text-[#D93879]"
                >
                  <Instagram className="w-3.5 h-3.5 stroke-[1.6]" />
                  Instagram
                </a>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 border border-[#1F2328]/25 bg-white text-[10px] uppercase tracking-[0.16em] text-[#1F2328] hover:border-[#009BA8] hover:text-[#009BA8]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 stroke-[1.6]" />
                    WhatsApp
                  </a>
                )}
              </div>
              {settings.paymentMethods && settings.paymentMethods.length > 0 && (
                <div className="pt-3">
                  <p className="text-[10px] tracking-[0.18em] uppercase text-[#5C6168] mb-1.5">
                    Formas de pagamento
                  </p>
                  <p className="text-xs text-[#1F2328]">
                    {settings.paymentMethods.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C6168]">
          <p>
            © {new Date().getFullYear()} {settings.brandName || 'SOUL MARÉA'}. Todos os direitos reservados.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/politica-de-privacidade" className="hover:text-[#1F2328]">
              Privacidade
            </Link>
            <Link to="/admin" className="hover:text-[#1F2328]">
              Área Administrativa
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

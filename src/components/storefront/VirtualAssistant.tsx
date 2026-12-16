import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Send, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../../context/StoreContext';
import { EDITORIAL_IMAGES } from '../../lib/editorialDefaults';
import { buildWhatsAppSupportLink } from '../../lib/formatters';
import { OfficialInstagramIcon, OfficialWhatsAppIcon } from './FloatingSocialButtons';

interface ChatMessage {
  id: string;
  sender: 'marina' | 'user';
  text: string;
  showSocialLinks?: boolean;
  internalRoute?: { label: string; to: string };
}

const QUICK_TOPICS = [
  { id: 'tamanho', label: 'Tamanhos & modelagem' },
  { id: 'novidades', label: 'Ver novidades' },
  { id: 'entrega', label: 'Entrega e frete' },
  { id: 'trocas', label: 'Trocas e devoluções' },
  { id: 'redes', label: 'Instagram & WhatsApp' },
];

export function VirtualAssistant() {
  const { settings, collections } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'marina',
      text: 'Olá! Sou a Marina, consultora da MARÉA. Posso tirar dúvidas rápidas sobre modelagens, prazos e coleções ou te conectar direto às nossas redes sociais.',
      showSocialLinks: true,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  const instagramHref = settings.instagramUrl || 'https://www.instagram.com/soul_marea/';
  const whatsappHref = buildWhatsAppSupportLink(
    settings,
    'Olá! Conversei com a Marina no site da MARÉA e gostaria de atendimento.'
  );

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages.length]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && open) setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  function buildReply(rawText: string): ChatMessage {
    const q = rawText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (q.includes('tamanho') || q.includes('medida') || q.includes('veste') || q.includes('guia')) {
      return {
        id: `m-${Date.now()}`,
        sender: 'marina',
        text: 'Nossas peças seguem a grade brasileira (PP ao G), com guia de medidas detalhado na página de cada modelo. Se quiser ajuda personalizada para escolher seu caimento, me chama no WhatsApp ou no Direct do Instagram!',
        showSocialLinks: true,
        internalRoute: { label: 'Explorar peças', to: '/catalogo' },
      };
    }

    if (
      q.includes('novidade') ||
      q.includes('colecao') ||
      q.includes('biquini') ||
      q.includes('maio') ||
      q.includes('catalogo')
    ) {
      const colNames = collections
        .slice(0, 2)
        .map((c) => c.name)
        .join(' e ');
      return {
        id: `m-${Date.now()}`,
        sender: 'marina',
        text: colNames
          ? `Temos peças autorais nas coleções ${colNames}, além de lançamentos no catálogo. No nosso Instagram @soul_marea você também acompanha bastidores e provadores em tempo real!`
          : 'Confira nossos lançamentos de moda praia no catálogo completo ou acompanhe os provadores diários no @soul_marea.',
        showSocialLinks: true,
        internalRoute: { label: 'Ver novidades', to: '/catalogo?novidades=true' },
      };
    }

    if (q.includes('entrega') || q.includes('frete') || q.includes('cep') || q.includes('prazo')) {
      return {
        id: `m-${Date.now()}`,
        sender: 'marina',
        text: 'Você pode calcular o frete e o prazo exato informando seu CEP na página do produto ou no checkout. Para pedidos urgentes ou dúvidas de envio, fale com nossa equipe pelos canais abaixo!',
        showSocialLinks: true,
        internalRoute: { label: 'Informações de entrega', to: '/entrega' },
      };
    }

    if (q.includes('troca') || q.includes('devolucao') || q.includes('devolver')) {
      return {
        id: `m-${Date.now()}`,
        sender: 'marina',
        text: 'Para trocas e devoluções, basta que a peça esteja sem uso, com etiquetas e protetor higiênico intactos. Nossa equipe resolve tudo rapidinho pelo WhatsApp ou Instagram.',
        showSocialLinks: true,
        internalRoute: { label: 'Política de trocas', to: '/trocas-e-devolucoes' },
      };
    }

    if (q.includes('pagamento') || q.includes('pix') || q.includes('cartao') || q.includes('parcela') || q.includes('infinitepay')) {
      const maxInst = settings.installmentMax || 6;
      return {
        id: `m-${Date.now()}`,
        sender: 'marina',
        text: `Os pagamentos são processados exclusivamente pelo Checkout Integrado InfinitePay, com Pix à vista ou Cartão de Crédito em até ${maxInst}x sem juros. Precisa de auxílio para concluir sua compra?`,
        showSocialLinks: true,
      };
    }

    return {
      id: `m-${Date.now()}`,
      sender: 'marina',
      text: 'Adorei conversar com você! Para atendimento exclusivo, consultoria de estilo e novidades em primeira mão, siga a MARÉA no Instagram @soul_marea ou chame nossa equipe no WhatsApp.',
      showSocialLinks: true,
    };
  }

  function handleSendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    const reply = buildReply(trimmed);
    setMessages((prev) => [...prev, userMsg, reply]);
    setInput('');
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSendText(input);
  }

  return (
    <>
      {/* Left-side Compact Launcher Pill with Humanized Portrait */}
      <div className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-30">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Abrir atendimento com Marina, assistente virtual MARÉA"
          className="btn-luxury flex items-center gap-2.5 bg-[#FAF8F5]/95 backdrop-blur-md border border-black/15 pl-1.5 pr-3.5 sm:pr-4 py-1.5 rounded-full shadow-lg text-left hover:border-[#009BA8]/50"
        >
          <span className="relative shrink-0">
            <img
              src={EDITORIAL_IMAGES.assistantMarina}
              alt="Marina — Consultora MARÉA"
              referrerPolicy="no-referrer"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover object-top border border-black/10"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ring-white"
            />
          </span>
          <span className="leading-tight">
            <span className="block text-xs sm:text-[13px] font-semibold text-[#1F2328]">
              Marina
            </span>
            <span className="hidden sm:block text-[10px] tracking-[0.12em] uppercase text-[#009BA8]">
              Consultora Maréa
            </span>
          </span>
        </button>
      </div>

      {/* Assistant Chat Panel */}
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Chat com Marina, consultora MARÉA"
            className="fixed bottom-20 left-4 sm:bottom-24 sm:left-6 z-40 w-[calc(100vw-2rem)] sm:w-[368px] max-h-[72vh] bg-[#FAF8F5] text-[#1F2328] rounded-3xl border border-black/15 shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header with Humanized Portrait */}
            <div className="bg-[#1F2328] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative shrink-0">
                  <img
                    src={EDITORIAL_IMAGES.assistantMarina}
                    alt="Marina"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover object-top ring-2 ring-[#F8BBD0]/60"
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ring-[#1F2328]" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xl leading-none tracking-wide">Marina</p>
                  <p className="text-[10px] tracking-[0.18em] uppercase text-[#F8BBD0] mt-1 truncate">
                    Consultora Digital · Maréa
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar conversa com Marina"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conversation Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 text-sm">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#1F2328] text-white rounded-br-sm text-[13px]'
                        : 'bg-white border border-black/10 text-[#1F2328] rounded-bl-sm text-[13px] shadow-xs'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {msg.internalRoute && (
                      <div className="mt-2.5">
                        <Link
                          to={msg.internalRoute.to}
                          onClick={() => setOpen(false)}
                          className="btn-luxury inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#EFE6DD] text-[#1F2328] text-[10px] tracking-[0.16em] uppercase font-medium hover:bg-[#1F2328] hover:text-white"
                        >
                          <span>{msg.internalRoute.label}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    )}

                    {msg.showSocialLinks && (
                      <div className="mt-3 pt-2.5 border-t border-black/10 flex flex-wrap gap-2">
                        <a
                          href={instagramHref}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-luxury inline-flex items-center gap-1.5 px-3.5 py-1.5 text-white text-[10px] tracking-[0.14em] uppercase font-medium shadow-xs"
                          style={{
                            background:
                              'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                          }}
                        >
                          <OfficialInstagramIcon className="w-3.5 h-3.5" />
                          <span>Instagram</span>
                        </a>

                        {whatsappHref ? (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-luxury inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#25D366] text-white text-[10px] tracking-[0.14em] uppercase font-medium shadow-xs"
                          >
                            <OfficialWhatsAppIcon className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <Link
                            to="/contato"
                            onClick={() => setOpen(false)}
                            className="btn-luxury inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#25D366] text-white text-[10px] tracking-[0.14em] uppercase font-medium shadow-xs"
                          >
                            <OfficialWhatsAppIcon className="w-3.5 h-3.5" />
                            <span>Atendimento</span>
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Interactive Chips */}
            <div className="px-4 py-2.5 border-t border-black/10 bg-[#EFE6DD]/50 flex gap-1.5 overflow-x-auto">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => handleSendText(topic.label)}
                  className="btn-luxury shrink-0 px-3 py-1.5 bg-white border border-black/15 text-[11px] text-[#1F2328] hover:bg-[#1F2328] hover:text-white"
                >
                  {topic.label}
                </button>
              ))}
            </div>

            {/* Simple Input */}
            <form
              onSubmit={handleFormSubmit}
              className="p-3 bg-white border-t border-black/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte para a Marina..."
                className="flex-1 bg-[#FAF8F5] border border-black/15 rounded-full px-4 py-2 text-xs focus:outline-none focus:border-[#009BA8]"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem para Marina"
                className="btn-luxury w-9 h-9 rounded-full bg-[#1F2328] text-white flex items-center justify-center hover:bg-[#009BA8] shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

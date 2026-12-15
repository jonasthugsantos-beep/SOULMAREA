import { Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppSupportLink } from '../lib/formatters';

export type EditorialPageType =
  | 'institucional'
  | 'contato'
  | 'privacidade'
  | 'trocas'
  | 'entrega';

export function EditorialInfoPage({ type }: { type: EditorialPageType }) {
  const { settings } = useStore();
  const whatsappHref = buildWhatsAppSupportLink(settings);

  const contentMap: Record<
    EditorialPageType,
    { kicker: string; title: string; body: string }
  > = {
    institucional: {
      kicker: 'Sobre a Marca',
      title: 'SOUL MARÉA',
      body: settings.institutionalText || '',
    },
    contato: {
      kicker: 'Atendimento',
      title: 'Fale Conosco',
      body: 'Nossa equipe está à disposição pelos canais oficiais configurados abaixo para auxiliar em tamanhos, pedidos e coleções.',
    },
    privacidade: {
      kicker: 'Transparência',
      title: 'Política de Privacidade',
      body: settings.privacyPolicy || '',
    },
    trocas: {
      kicker: 'Pós-Venda',
      title: 'Trocas e Devoluções',
      body: settings.returnsPolicy || '',
    },
    entrega: {
      kicker: 'Logística',
      title: 'Informações de Entrega',
      body: settings.shippingInfo || '',
    },
  };

  const current = contentMap[type];

  return (
    <div className="pt-24 md:pt-28 pb-24 bg-[#FAF8F5] min-h-screen">
      <div className="max-w-3xl mx-auto px-6 sm:px-10">
        <div className="pb-8 border-b border-black/10 mb-10">
          <p className="text-[11px] tracking-[0.26em] uppercase text-[#009BA8] mb-2">
            {current.kicker}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-normal">
            {current.title}
          </h1>
        </div>

        <div className="space-y-6 text-base text-[#5C6168] leading-relaxed whitespace-pre-line">
          <p>{current.body}</p>
        </div>

        {type === 'contato' && (
          <div className="mt-10 bg-white border border-black/10 p-6 sm:p-8 space-y-4 text-sm">
            {settings.supportHours && (
              <p>
                <strong>Horário de atendimento:</strong> {settings.supportHours}
              </p>
            )}
            {settings.email && (
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#009BA8]" />
                <span>{settings.email}</span>
              </p>
            )}
            {settings.address && (
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#009BA8]" />
                <span>{settings.address}</span>
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#1F2328] text-white text-[11px] tracking-[0.2em] uppercase hover:bg-[#009BA8]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Atendimento WhatsApp
                </a>
              )}
              <a
                href={settings.instagramUrl || 'https://www.instagram.com/soul_marea/'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#1F2328] text-[11px] tracking-[0.2em] uppercase hover:bg-black/5"
              >
                <Instagram className="w-4 h-4" />
                Instagram @soul_marea
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

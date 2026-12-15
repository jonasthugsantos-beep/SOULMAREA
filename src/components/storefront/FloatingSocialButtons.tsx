import { useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppSupportLink } from '../../lib/formatters';

function OfficialInstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.25"
        width="19.5"
        height="19.5"
        rx="5.5"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <circle cx="12" cy="12" r="4.35" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="17.4" cy="6.6" r="1.2" fill="currentColor" />
    </svg>
  );
}

function OfficialWhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.54 2 2.08 6.46 2.08 11.96c0 1.75.46 3.46 1.33 4.97L2 22l5.2-1.36a9.92 9.92 0 0 0 4.84 1.25h.01c5.5 0 9.96-4.46 9.96-9.96C22.01 6.46 17.54 2 12.04 2Zm5.8 14.13c-.24.69-1.42 1.32-1.96 1.4-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.12.64-.07.17-.2.74-.86.94-1.15.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.56.34.07.12.07.7-.17 1.39Z" />
    </svg>
  );
}

export { OfficialInstagramIcon, OfficialWhatsAppIcon };

export function FloatingSocialButtons() {
  const { settings, showToast } = useStore();
  const navigate = useNavigate();

  const instagramHref = settings.instagramUrl || 'https://www.instagram.com/soul_marea/';
  const whatsappHref = buildWhatsAppSupportLink(settings);

  function handleWhatsAppFallback() {
    showToast('Acesse nossos canais oficiais de atendimento.', 'neutral');
    navigate('/contato');
  }

  return (
    <div
      aria-label="Canais oficiais SOUL MARÉA"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex flex-col items-end gap-2.5"
    >
      {/* Official Instagram Floating Button */}
      <a
        href={instagramHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Instagram oficial SOUL MARÉA"
        className="group relative flex items-center"
      >
        <span className="pointer-events-none mr-2.5 hidden sm:inline-block rounded-full bg-[#1F2328] px-3 py-1 text-[10px] tracking-[0.18em] uppercase text-white opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 whitespace-nowrap shadow-md">
          @soul_marea
        </span>
        <span
          className="btn-luxury w-11 h-11 sm:w-12 sm:h-12 rounded-full text-white flex items-center justify-center shadow-lg border border-white/25"
          style={{
            background:
              'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
          }}
        >
          <OfficialInstagramIcon className="w-5 h-5" />
        </span>
      </a>

      {/* Official WhatsApp Floating Button */}
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp oficial SOUL MARÉA"
          className="group relative flex items-center"
        >
          <span className="pointer-events-none mr-2.5 hidden sm:inline-block rounded-full bg-[#1F2328] px-3 py-1 text-[10px] tracking-[0.18em] uppercase text-white opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 whitespace-nowrap shadow-md">
            WhatsApp Oficial
          </span>
          <span className="btn-luxury pulse-ring relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg border border-white/25">
            <OfficialWhatsAppIcon className="w-5 h-5" />
          </span>
        </a>
      ) : (
        <button
          type="button"
          onClick={handleWhatsAppFallback}
          aria-label="Atendimento WhatsApp SOUL MARÉA"
          className="group relative flex items-center"
        >
          <span className="pointer-events-none mr-2.5 hidden sm:inline-block rounded-full bg-[#1F2328] px-3 py-1 text-[10px] tracking-[0.18em] uppercase text-white opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 whitespace-nowrap shadow-md">
            Fale Conosco
          </span>
          <span className="btn-luxury pulse-ring relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg border border-white/25">
            <OfficialWhatsAppIcon className="w-5 h-5" />
          </span>
        </button>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getAvailableGeneratorIds, GENERATOR_META } from './generatorRegistry';

const SEO = {
  title: 'Charat Avatar Creator – Create Free Avatar Characters',
  description:
    'Choose from multiple avatar generators (Chibi, Kawaii, Genesis, and more) to create custom avatars. Free, no signup, no data collection.',
  ogImage: '/charat.svg',
};

function useSEO() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = SEO.title;

    const setMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        const [name, key] = attr.startsWith('og:') ? ['property', attr] : ['name', attr];
        el.setAttribute(name, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    setMeta('meta[name="description"]', 'description', SEO.description);
    setMeta('meta[property="og:title"]', 'og:title', SEO.title);
    setMeta('meta[property="og:description"]', 'og:description', SEO.description);
    setMeta('meta[property="og:image"]', 'og:image', window.location.origin + SEO.ogImage);
    setMeta('meta[name="twitter:card"]', 'twitter:card', 'summary');
    setMeta('meta[name="twitter:title"]', 'twitter:title', SEO.title);
    setMeta('meta[name="twitter:description"]', 'twitter:description', SEO.description);

    return () => {
      document.title = prevTitle;
    };
  }, []);
}

const DEFAULT_ICON = (
  <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

/** Generator IDs that have chara images in public/chara/ */
const CHARA_GENERATOR_IDS = ['genesis', 'genesis2', 'dressup', 'dressup2', 'bigbang'] as const;

/** Chara image for full-body character cards. Uses /chara/{id}.svg */
function CharaImage({ id, alt, className }: { id: string; alt: string; className?: string }) {
  return <img src={`/chara/${id}.svg`} alt={alt} className={className} />;
}

/** Icon logo from public/logo/. Falls back to default icon if image fails to load. */
function IconLogo({
  id,
  alt,
  className,
  fallback,
}: {
  id: string;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}) {
  const [error, setError] = useState(false);
  if (error) return <div className="flex items-center justify-center w-full h-full">{fallback}</div>;
  return (
    <img
      src={`/logo/${id}.png`}
      alt={alt}
      className={className}
      onError={() => setError(true)}
    />
  );
}

function LegalModal({
  title,
  children,
  open,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const handleEscape = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl max-w-lg max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-800">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -m-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-6 py-4 overflow-y-auto text-sm text-slate-600 leading-relaxed">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Home() {
  useSEO();
  const generatorIds = getAvailableGeneratorIds();
  const charaIds = generatorIds.filter((id) => CHARA_GENERATOR_IDS.includes(id as (typeof CHARA_GENERATOR_IDS)[number]));
  const iconIds = generatorIds.filter((id) => !CHARA_GENERATOR_IDS.includes(id as (typeof CHARA_GENERATOR_IDS)[number]));
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'disclaimer' | null>(null);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-rose-50/50 via-white to-slate-50 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <header className="flex-shrink-0">
        <div className="w-full max-w-4xl mx-auto px-4 pt-8 pb-4">
          <div className="flex flex-col items-center text-center">
            <h1 className="sr-only">Charat Avatar Creator</h1>
            <img
              src="/charat.svg"
              alt="Charat – Create free avatar characters"
              className="w-full max-w-lg h-auto drop-shadow-sm animate-wobble"
            />
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 -mt-2 mb-6">
        <div className="rounded-2xl border border-slate-200 bg-white/80 shadow-md px-5 py-4 text-center">
          <p className="text-slate-600 text-sm sm:text-base">
            This is the React version of Charat Avatar Creator. The original lacks SVG export, sharing, and modern features—this version adds them.
          </p>
        </div>
      </div>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 sm:py-10">
        {charaIds.length > 0 && (
        <section className="mb-10 text-center">
          <h2
            className="text-5xl sm:text-6xl font-black italic text-slate-800 mb-1"
            style={{ fontFamily: 'Roboto, sans-serif' }}
          >
            CHARA
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mb-4">
            Full-body and chibi avatars for VTuber, PNGTuber, TRPG and more
          </p>
          <div className="overflow-x-auto overflow-y-hidden pb-2 -mx-4 px-4">
            <div className="flex gap-4 min-w-max">
              {charaIds.map((id) => {
                const meta = GENERATOR_META[id] ?? {
                  name: id.charAt(0).toUpperCase() + id.slice(1) + ' Avatar',
                  description: `Create ${id}-style avatars.`,
                };
                return (
                  <Link
                    key={id}
                    to={`/${id}`}
                    className="group flex-shrink-0 w-[140px] sm:w-[160px] flex flex-col rounded-2xl overflow-hidden bg-charat-lavender/80 border border-charat-lavender shadow-md hover:shadow-xl hover:scale-[1.02] transition-all duration-200 active:scale-[0.98]"
                  >
                    <div className="flex-1 flex items-center justify-center min-h-[140px] sm:min-h-[160px] p-2 bg-[linear-gradient(135deg,rgba(211,188,232,0.3)_0%,rgba(230,215,245,0.5)_100%)] overflow-hidden">
                      <CharaImage
                        id={id}
                        alt={meta.name}
                        className="w-full h-full object-contain object-bottom"
                      />
                    </div>
                    <div className="bg-slate-100 px-3 py-2.5 border-t border-slate-200">
                      <h3 className="text-sm font-bold text-slate-800 truncate">{meta.name}</h3>
                    </div>
                  </Link>
                );
              })}
                {/* Coming Soon Placeholder */}
                <div className="group flex-shrink-0 w-[140px] sm:w-[160px] flex flex-col rounded-2xl overflow-hidden bg-gray-200/70 border border-gray-300 shadow-md opacity-70 cursor-not-allowed relative">
                  <div className="flex-1 flex items-center justify-center min-h-[140px] sm:min-h-[160px] p-2 bg-gradient-to-br from-gray-200/40 to-gray-100/70 overflow-hidden">
                    <div className="flex items-center justify-center w-full h-full">
                      <span className="text-slate-400 text-7xl font-black select-none">?</span>
                    </div>
                  </div>
                  <div className="bg-slate-100 px-3 py-2.5 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-slate-400 truncate">Coming Soon</h3>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="bg-white/80 text-slate-500 py-1 px-3 rounded-full text-xs font-semibold shadow">
                      Coming Soon
                    </span>
                  </div>
                </div>
            </div>
          </div>
        </section>
        )}

        <section className="text-center">
          <h2
            className="text-5xl sm:text-6xl font-black italic text-slate-800 mb-1"
            style={{ fontFamily: 'Roboto, sans-serif' }}
          >
            ICON
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mb-4">
            Cute icon makers for profile pictures and social avatars
          </p>
          <div className="overflow-x-auto overflow-y-hidden pb-2 -mx-4 px-4">
            <div className="flex gap-4 min-w-max flex-wrap sm:flex-nowrap">
              {iconIds.map((id) => {
                const meta = GENERATOR_META[id] ?? {
                  name: id.charAt(0).toUpperCase() + id.slice(1) + ' Avatar',
                  description: `Create ${id}-style avatars.`,
                };
                return (
                  <Link
                    key={id}
                    to={`/${id}`}
                    className="group flex-shrink-0 w-[160px] sm:w-[180px] flex flex-col rounded-2xl overflow-hidden border-2 border-slate-300 bg-white shadow-md hover:shadow-xl hover:border-rose-300 hover:scale-[1.02] transition-all duration-200 active:scale-[0.98]"
                  >
                    <div className="relative flex-1 min-h-[140px] sm:min-h-[160px] flex items-center justify-center p-2 bg-gradient-to-br from-charat-lavender/40 to-rose-100/50 overflow-hidden">
                      <IconLogo
                        id={id}
                        alt={meta.name}
                        className="w-full h-full object-contain"
                        fallback={
                          <div className="w-14 h-14 sm:w-16 sm:h-16 text-slate-600 group-hover:text-rose-600">
                            {DEFAULT_ICON}
                          </div>
                        }
                      />
                      <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-slate-700/80 text-white text-[10px] font-medium">
                        Create
                      </div>
                    </div>
                    <div className="bg-slate-100 px-3 py-2.5 border-t border-slate-200">
                      <h3 className="text-sm font-bold text-slate-800 truncate">{meta.name}</h3>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{meta.description}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="flex-shrink-0 mt-auto border-t border-slate-200/80 bg-white/50 backdrop-blur">
        <div className="w-full max-w-4xl mx-auto px-4 py-5">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
            <a
              href="https://github.com/mualat/charat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-slate-500 hover:text-rose-600 transition-colors"
              aria-label="GitHub"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
              </svg>
              GitHub
            </a>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="text-slate-500 hover:text-rose-600 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="text-slate-500 hover:text-rose-600 transition-colors"
            >
              Terms of Use
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('disclaimer')}
              className="text-slate-500 hover:text-rose-600 transition-colors"
            >
              Disclaimer
            </button>
          </div>
          <p className="mt-3 text-center text-slate-400 text-xs max-w-xl mx-auto">
            This is a fan project and is not affiliated with or endorsed by the original Charat creators.
          </p>
          <p className="mt-3 text-center text-slate-400 text-xs">
            © {new Date().getFullYear()} Charat Avatar Creator
          </p>
        </div>
      </footer>

      <LegalModal
        title="Privacy Policy"
        open={legalModal === 'privacy'}
        onClose={() => setLegalModal(null)}
      >
        <p className="mb-4">
          We do not collect, store, or share your personal data. Avatars are created locally in your browser.
        </p>
        <p>
          No information is transmitted to our servers unless you explicitly choose to save or export your creation.
        </p>
      </LegalModal>

      <LegalModal
        title="Terms of Use"
        open={legalModal === 'terms'}
        onClose={() => setLegalModal(null)}
      >
        <p className="mb-4">
          By using this service, you agree to use it responsibly and in compliance with applicable laws.
        </p>
        <p className="mb-4">
          You retain ownership of avatars you create. Do not use this service for any unlawful or harmful purpose.
        </p>
        <p>
          We reserve the right to modify these terms at any time.
        </p>
      </LegalModal>

      <LegalModal
        title="Disclaimer"
        open={legalModal === 'disclaimer'}
        onClose={() => setLegalModal(null)}
      >
        <p className="mb-4">
          This tool is provided &quot;as is&quot; for entertainment and personal use.
        </p>
        <p>
          Avatars created here are intended for non-commercial use unless otherwise permitted. We are not responsible for how you use the generated content.
        </p>
      </LegalModal>
    </div>
  );
}

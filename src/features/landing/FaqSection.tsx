import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface FaqSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function FaqSection({ lang, isLight }: FaqSectionProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="faq"
      className="min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6"
    >
      <div className="max-w-3xl mx-auto w-full space-y-6">
        <div className="text-center space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.sec4Tag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{copy.sec4Title}</h2>
        </div>

        <div className="space-y-2.5">
          {copy.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className={`rounded-2xl border transition-colors ${cardClass(isLight)}`}>
                <button type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="text-xs sm:text-sm font-bold">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-emerald-500 shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  id={`faq-answer-${idx}`}
                  aria-hidden={!isOpen}
                  className={`grid transition-all duration-300 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div
                      className={`px-5 pb-4 pt-2.5 text-xs leading-relaxed border-t ${
                        isLight ? 'border-slate-200' : 'border-white/10'
                      } ${mutedText}`}
                    >
                      {faq.a}
                      {faq.link && (
                        <>
                          {' '}
                          <a
                            href={faq.link.href}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-500 font-semibold hover:underline"
                          >
                            {faq.link.label}
                          </a>
                          .
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

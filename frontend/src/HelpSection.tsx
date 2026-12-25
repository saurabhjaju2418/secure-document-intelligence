import type { Translate } from './i18n';

// Plain-English Help / About / How-it-works for non-technical readers.
// Uses the existing vf-card glass surface so every theme (Current / System /
// Dark / Day) and gem theme applies unchanged. All text goes through i18n:
// English is the default and other languages fall back to English until
// translated (see i18n/index.ts).
export default function HelpSection({ t, className = 'vf-card' }: { t: Translate; className?: string }) {
  const steps = ['helpStep1', 'helpStep2', 'helpStep3', 'helpStep4', 'helpStep5', 'helpStep6'] as const;
  return (
    <section className={className} id="help" aria-label={t('helpTitle')}>
      <details className="vf-disclosure">
        <summary>{t('helpTitle')}</summary>
        <div className="vf-disclosure-body">
          <div className="text-sm leading-relaxed" style={{ display: 'grid', gap: '1rem', marginTop: '0.75rem' }}>
            <p>{t('helpWhat')}</p>
            <p>{t('helpWho')}</p>
            <div>
              <h3 className="font-bold">{t('helpStepsTitle')}</h3>
              <ol className="list-decimal ms-5 mt-1" style={{ display: 'grid', gap: '0.25rem' }}>
                {steps.map(k => <li key={k}>{t(k)}</li>)}
              </ol>
            </div>
            <div>
              <h3 className="font-bold">{t('helpExampleTitle')}</h3>
              <p className="mt-1">{t('helpExample')}</p>
            </div>
            <div>
              <h3 className="font-bold">{t('helpBackgroundTitle')}</h3>
              <p className="mt-1">{t('helpBackground')}</p>
            </div>
            <p>{t('helpApi')}</p>
            <p className="text-xs text-slate-400">{t('helpLangNote')}</p>
          </div>
        </div>
      </details>
    </section>
  );
}

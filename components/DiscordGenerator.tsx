import React, { useState } from 'react';
import { Copy, Check, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { STYLES, preview } from '../src/lib/discord';
import { t, dateLocale, isES } from '../src/lib/i18n';
import { Dialog } from './Dialog';

interface DiscordGeneratorProps {
  targetDate: Date;
  onClose: () => void;
}

export const DiscordGenerator: React.FC<DiscordGeneratorProps> = ({ targetDate, onClose }) => {
  const [copied, setCopied] = useState<string | null>(null);
  const unixTimestamp = Math.floor(targetDate.getTime() / 1000);

  const handleCopy = async (code: string) => {
    const str = `<t:${unixTimestamp}:${code}>`;
    try {
      await navigator.clipboard.writeText(str);
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      window.prompt(t('Copy code'), str);
    }
  };

  return (
    <Dialog title={t('Discord Timestamp Generator')} onClose={onClose}
      icon={<Clock className="text-primary shrink-0" size={20} />}>
      <p className="text-sm text-muted-foreground">
        {t('Generate a dynamic timestamp for')}{' '}
        <time className="text-primary font-mono" dateTime={targetDate.toISOString()}>
          {format(targetDate, 'P HH:mm:ss', { locale: dateLocale })}
        </time>. {t('Previews show how it will look in Discord.')}
      </p>
      <div className="grid gap-2">
        {STYLES.map(({ label, code }) => (
          <button type="button" key={code} className="cm-row"
            onClick={() => handleCopy(code)} title={t('Copy code')}>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{t(label)}</span>
              <span className="block text-xs text-muted-foreground mt-1">
                {preview(targetDate, code, isES ? 'es-ES' : undefined)}
              </span>
            </span>
            <span className="flex items-center gap-2 shrink-0 text-xs text-primary" aria-live="polite">
              {copied === code
                ? <><Check size={15} className="text-emerald-300" />{t('Copied')}</>
                : <><Copy size={15} />{t('Copy')}</>}
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
};

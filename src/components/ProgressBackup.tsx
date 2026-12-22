import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { ProgressState } from '../domain/progress';
import { parseProgress } from '../domain/storage';
import { useLanguage } from '../ui/Language';

export function ProgressBackup({
  progress,
  onRestore,
}: {
  progress: ProgressState;
  onRestore: (progress: ProgressState) => void;
}) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ProgressState | null>(null);
  const [status, setStatus] = useState('');
  const readBackup = async (file: File) => {
    setPending(null);
    setStatus('');
    const parsed = parseProgress(await file.text().catch(() => ''));
    if (parsed) setPending(parsed);
    else setStatus('Choose a valid ChessMahal progress backup.');
  };
  return (
    <section className="progress-backup" aria-labelledby="progress-backup-title">
      <h3 id="progress-backup-title">{t('Progress backup')}</h3>
      <div className="progress-backup-actions">
        <a
          className="button secondary"
          download="chessmahal-progress.json"
          href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(progress))}`}
        >
          <Download size={16} aria-hidden="true" /> {t('Download progress')}
        </a>
        <button type="button" className="button secondary" onClick={() => input.current?.click()}>
          <Upload size={16} aria-hidden="true" /> {t('Choose backup')}
        </button>
        <input
          type="file"
          hidden
          ref={input}
          accept=".json,application/json"
          aria-label={t('ChessMahal progress backup file')}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void readBackup(file);
          }}
        />
      </div>
      {pending && (
        <>
          <p>{t('Restoring replaces the progress saved in this browser.')}</p>
          <div className="progress-backup-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => {
                onRestore(pending);
                setPending(null);
                setStatus('Progress restored.');
              }}
            >
              {t('Restore progress')}
            </button>
            <button type="button" className="button secondary" onClick={() => setPending(null)}>
              {t('Cancel')}
            </button>
          </div>
        </>
      )}
      {status && <p role="status">{t(status)}</p>}
    </section>
  );
}

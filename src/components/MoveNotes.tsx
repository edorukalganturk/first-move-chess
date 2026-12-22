import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { CircleHelp, X } from 'lucide-react';
import { useLanguage } from '../ui/Language';
import './move-notes.css';

export function MoveNotes({
  title,
  explanation,
  why,
}: {
  title: string;
  explanation: string;
  why?: string;
}) {
  const { t } = useLanguage();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const open = pinned || (hovered && !dismissed);

  function dismiss() {
    setPinned(false);
    setDismissed(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const panel = popup.current;
      const anchor = trigger.current?.getBoundingClientRect();
      if (!panel || !anchor) return;
      const below = window.innerHeight - anchor.bottom;
      panel.dataset.placement =
        below < panel.getBoundingClientRect().height && anchor.top > below ? 'above' : 'below';
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, title, explanation, why]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) dismiss();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (root.current?.contains(document.activeElement))
        trigger.current?.focus({ preventScroll: true });
      dismiss();
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  return (
    <div
      className="move-notes"
      ref={root}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        setDismissed(false);
        setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <button
        className="move-notes__trigger"
        type="button"
        ref={trigger}
        aria-label={t('Move explanation')}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (pinned) dismiss();
          else setPinned(true);
        }}
      >
        <CircleHelp size={20} aria-hidden="true" />
      </button>
      <div className="move-notes__popup" id={id} ref={popup} hidden={!open}>
        <section className="move-notes__card" aria-labelledby={`${id}-title`}>
          <button
            className="move-notes__close"
            type="button"
            aria-label={t('Close explanation')}
            onClick={() => {
              trigger.current?.focus({ preventScroll: true });
              dismiss();
            }}
          >
            <X size={17} aria-hidden="true" />
          </button>
          <h3 id={`${id}-title`}>{title}</h3>
          <p>{explanation}</p>
          {why && (
            <div className="move-notes__why">
              <h4>{t('Why this move?')}</h4>
              <p>{why}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

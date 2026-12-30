import { useLayoutEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useLanguage } from './Language';
import { isAndroidApp } from './native-platform';

const storageKey = 'chessmahal.interface-scale.v2';
// The phone layout is sized for 100%; the website keeps its slightly larger 105% default.
const defaultScale = isAndroidApp ? 100 : 105;
// 1.2.0 saved the old 105% default on first launch; move those phones to 100% once.
const androidDefaultKey = 'chessmahal.interface-scale.android-default.v1';
const minimum = 75;
const maximum = 125;

function loadScale() {
  try {
    let saved = localStorage.getItem(storageKey);
    if (isAndroidApp && saved === '105' && !localStorage.getItem(androidDefaultKey)) saved = null;
    const previous = Number(localStorage.getItem('chessmahal.interface-scale.v1') ?? 100);
    const value = Number(saved ?? (previous === 100 ? defaultScale : previous));
    return Number.isFinite(value) && value >= minimum && value <= maximum
      ? Math.round(value)
      : defaultScale;
  } catch {
    return defaultScale;
  }
}

export function useInterfaceScale() {
  const [scale, setScale] = useState(loadScale);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--ui-scale', String(scale / 100));
    root.style.zoom = String(scale / 100);
    window.dispatchEvent(new Event('resize'));
    try {
      localStorage.setItem(storageKey, String(scale));
      if (isAndroidApp) localStorage.setItem(androidDefaultKey, '1');
    } catch {
      // Scaling still works when browser storage is unavailable.
    }
  }, [scale]);
  return { scale, setScale };
}

export function InterfaceScale({
  scale,
  onChange,
}: {
  scale: number;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <section className="interface-scale-setting" aria-labelledby="interface-scale-title">
      <div className="interface-scale-heading">
        <label id="interface-scale-title" htmlFor="interface-scale">
          {t('Interface size')}
        </label>
        <output htmlFor="interface-scale">{scale}%</output>
      </div>
      <p id="interface-scale-description">
        {t('Slide to make the board, text and buttons smaller or larger.')}
      </p>
      <input
        id="interface-scale"
        type="range"
        min={minimum}
        max={maximum}
        step={1}
        value={scale}
        aria-describedby="interface-scale-description"
        aria-valuetext={`${scale}%`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="interface-scale-labels">
        <span>{t('Smaller · 75%')}</span>
        <span>{t('Larger · 125%')}</span>
      </div>
      <button
        className="button secondary interface-scale-reset"
        disabled={scale === defaultScale}
        onClick={() => onChange(defaultScale)}
      >
        <RotateCcw size={15} /> {t(isAndroidApp ? 'Reset to 100%' : 'Reset to 105%')}
      </button>
    </section>
  );
}

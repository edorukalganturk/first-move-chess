import { useId } from 'react';
import logo from '../assets/chessmahal-logo-v5.webp';

import { useLanguage } from '../ui/Language';

export function Brand({
  compact = false,
  relief = false,
  onHome,
}: {
  compact?: boolean;
  relief?: boolean;
  onHome?: () => void;
}) {
  const { t } = useLanguage();
  const reliefId = useId();
  const className = `brand ${compact ? 'brand--compact' : 'brand--stacked'}`;
  const artwork = (
    <>
      <svg
        className="brand-artwork"
        viewBox="50 292 1160 813"
        width="1160"
        height="813"
        aria-hidden="true"
        focusable="false"
      >
        {relief && <BrandRelief id={reliefId} />}
        <image
          href={logo}
          width="1254"
          height="1254"
          filter={relief ? `url(#${reliefId})` : undefined}
        />
      </svg>
      {compact && (
        <span className="brand-name" aria-hidden="true">
          ChessMahal
        </span>
      )}
    </>
  );

  return onHome ? (
    <button
      type="button"
      className={`${className} brand--home`}
      aria-label={t('ChessMahal home')}
      onClick={onHome}
    >
      {artwork}
    </button>
  ) : (
    <div className={className} role="img" aria-label="ChessMahal">
      {artwork}
    </div>
  );
}

function BrandRelief({ id }: { id: string }) {
  return (
    <defs>
      <filter id={id} colorInterpolationFilters="sRGB">
        {/* Keep the original contour and use its colour breaks for the finer carving. */}
        <feColorMatrix
          in="SourceGraphic"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .24 .59 .17 0 0"
          result="detailHeight"
        />
        <feComposite in="detailHeight" in2="SourceAlpha" operator="in" result="raisedDetails" />
        <feComposite
          in="SourceAlpha"
          in2="raisedDetails"
          operator="arithmetic"
          k2="0.86"
          k3="0.19"
        />
        <feGaussianBlur stdDeviation="4" result="bevelHeight" />
        <feDiffuseLighting
          in="bevelHeight"
          surfaceScale="18"
          diffuseConstant="1.12"
          lightingColor="#ffe4c7"
          result="reliefLight"
        >
          <feDistantLight azimuth="225" elevation="57" />
        </feDiffuseLighting>
        <feSpecularLighting
          in="bevelHeight"
          surfaceScale="18"
          specularConstant="0.4"
          specularExponent="29"
          lightingColor="#bd7845"
          result="bevelHighlight"
        >
          <feDistantLight azimuth="225" elevation="57" />
        </feSpecularLighting>

        <feColorMatrix in="SourceGraphic" type="saturate" values="0" />
        <feComponentTransfer result="woodColour">
          <feFuncR type="table" tableValues=".29 .54 .74" />
          <feFuncG type="table" tableValues=".13 .29 .46" />
          <feFuncB type="table" tableValues=".06 .145 .26" />
        </feComponentTransfer>
        <feTurbulence type="fractalNoise" baseFrequency="0.1 0.006" numOctaves="3" seed="17" />
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer result="grain">
          <feFuncR type="table" tableValues=".58 1" />
          <feFuncG type="table" tableValues=".58 1" />
          <feFuncB type="table" tableValues=".58 1" />
          <feFuncA type="linear" slope="0" intercept="1" />
        </feComponentTransfer>
        <feBlend in="woodColour" in2="grain" mode="multiply" result="woodGrain" />
        <feBlend in="woodGrain" in2="reliefLight" mode="multiply" result="carving" />
        <feBlend in="carving" in2="bevelHighlight" mode="screen" />
        <feComposite in2="SourceAlpha" operator="in" />
      </filter>
    </defs>
  );
}

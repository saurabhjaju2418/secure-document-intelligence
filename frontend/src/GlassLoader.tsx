import './glass-loaders.css';

export type GlassLoaderVariant =
  | 'ring'      // 1 thin ring, bright arc
  | 'double'    // 2 double concentric arcs
  | 'gradient'  // 3 gradient C arc, fading tail (default)
  | 'travel'    // 4 faint ring, traveling highlight
  | 'spokes'    // 5 iOS radial spokes
  | 'orbit';    // 6 orbiting dot ring

export const GLASS_LOADER_VARIANTS: GlassLoaderVariant[] =
  ['ring', 'double', 'gradient', 'travel', 'spokes', 'orbit'];

/**
 * Glassmorphic loader. Pass a localized `label` (i18n loading text);
 * it is announced via role="status". `tile` wraps it in a frosted
 * glass card. Colour follows currentColor / --gl-accent, so it is
 * theme-aware in light and dark. Reduced-motion stops the spin.
 */
export default function GlassLoader({
  variant = 'gradient',
  label,
  tile = false,
  small = false,
}: {
  variant?: GlassLoaderVariant;
  label?: string;
  tile?: boolean;
  small?: boolean;
}) {
  const spinner = (
    <span
      className={`gl gl-${variant}${small ? ' gl-sm' : ''}`}
      aria-hidden="true"
    >
      {variant === 'spokes' &&
        Array.from({ length: 12 }, (_, i) => (
          <i
            key={i}
            style={{
              transform: `rotate(${i * 30}deg) translate(-50%, ${small ? -9 : -19}px)`,
              animationDelay: `${(i - 12) / 12}s`,
            }}
          />
        ))}
    </span>
  );
  if (!tile) {
    return label ? (
      <span role="status" aria-label={label} style={{ display: 'inline-flex' }}>
        {spinner}
      </span>
    ) : (
      spinner
    );
  }
  return (
    <span className="gl-tile" role="status" aria-live="polite">
      {spinner}
      {label && <span className="gl-label">{label}</span>}
    </span>
  );
}

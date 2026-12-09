interface GraphicProps {
  className?: string;
}

/**
 * Logo mark: a stylised cyclic voltammogram peak inside a rounded frame.
 * Inherits the accent colour from the parent via `currentColor`.
 */
export function BrandMark({ className = "" }: GraphicProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1.1"
        y="1.1"
        width="21.8"
        height="21.8"
        rx="6.4"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />
      <path
        d="M4 17h3.1l1.5-3.7 1.6-5.2 1.8 5.9 1.4 2.7 1.4-1.4h1.4l1.2 1.7H20"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Thin-line empty-state illustration (chart frame with a faint voltammogram).
 * Used before data, previews, or results are available.
 */
export function EmptyStateArt({ className = "" }: GraphicProps) {
  return (
    <svg
      viewBox="0 0 220 108"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="14"
        y="12"
        width="192"
        height="84"
        rx="10"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeDasharray="5 5"
      />
      <path
        d="M28 78h164M28 30v48"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeLinecap="round"
      />
      <path
        d="M34 78h20c8 0 10-24 18-30 6-4.6 8.6 8.4 14 15 4.6 5.6 8.6 1.6 12-6.4 3.2-7.6 6-3.4 9 1.2 3.2 5 6.4 6.6 10 2.6 3.6-4 6.6-1.2 9.6 3.2"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="72" cy="48" r="3" fill="currentColor" fillOpacity="0.45" />
      <path
        d="M34 88h152"
        stroke="currentColor"
        strokeOpacity="0.12"
        strokeLinecap="round"
      />
    </svg>
  );
}

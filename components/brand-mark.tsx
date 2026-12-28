export function BrandMark({ className = "rahgo-brand-mark" }: { className?: string }) {
  return (
    <span className={`brand-symbol ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" role="img" aria-label="RAHGO graduation cap and orbit logo">
        <defs>
          <linearGradient id="rahgo-orbit" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#20d6d0" />
            <stop offset="1" stopColor="#1764e8" />
          </linearGradient>
        </defs>
        <path d="M9 39c3-13 17-22 31-20 7 1 12 5 15 10-8-4-17-4-25 0-8 4-13 11-14 20-5-2-8-5-7-10Z" fill="url(#rahgo-orbit)" />
        <path d="M13 45c8 8 22 9 33 1 5-4 8-9 9-15 3 13-5 26-18 30-12 4-25-2-30-12Z" fill="#0d55bd" />
        <path d="M8 17 31 7l25 9-24 11L8 17Z" fill="#102b63" />
        <path d="m19 22 13 6 14-6-2 9c-8 6-17 6-24 0l-1-9Z" fill="#fff" />
        <path d="M53 17v11" stroke="#102b63" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="53" cy="30" r="2.5" fill="#18b9d1" />
      </svg>
    </span>
  );
}

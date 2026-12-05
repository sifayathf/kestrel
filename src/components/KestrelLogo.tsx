interface KestrelLogoProps {
  className?: string;
}

export function KestrelLogo({ className = 'w-4 h-4' }: KestrelLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kestrel-crest-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A73E8" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#kestrel-crest-grad)" />
      <path
        d="M15.5 46L27 15.5H50L36 29.5H48.5L28 50L30.5 36L15.5 46Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

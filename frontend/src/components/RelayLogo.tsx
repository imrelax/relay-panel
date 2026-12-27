import { useId } from 'react';

type RelayLogoProps = {
  size?: number;
  className?: string;
};

/** Compact relay-network mark shared by the shell and authentication screen. */
export default function RelayLogo({ size = 28, className }: RelayLogoProps) {
  const gradientId = `relay-logo-gradient-${useId().replace(/:/g, '')}`;
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <defs>
        <linearGradient id={gradientId} x1="7" y1="5" x2="58" y2="61" gradientUnits="userSpaceOnUse">
          <stop stopColor="#48a0ec" />
          <stop offset="1" stopColor="#2464c5" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="58" height="58" rx="17" fill={`url(#${gradientId})`} />
      <path d="M17 32h12m6 0h12M32 29V19m0 16v10" stroke="white" strokeWidth="4" strokeLinecap="round" />
      <circle cx="14" cy="32" r="5" fill="white" />
      <circle cx="50" cy="32" r="5" fill="white" />
      <circle cx="32" cy="16" r="5" fill="white" />
      <circle cx="32" cy="48" r="5" fill="white" />
      <circle cx="32" cy="32" r="7" fill="white" />
      <circle cx="32" cy="32" r="3" fill="#3278d0" />
    </svg>
  );
}


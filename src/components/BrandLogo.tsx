interface BrandLogoProps {
  size?: number
  className?: string
}

export function BrandLogo({ size = 32, className = '' }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="16" fill="#0B1120" stroke="#1E2A47" strokeWidth="2" />
      <path
        d="M14 44V26L26 36L32 22L38 36L50 26V44"
        stroke="#10B981"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M32 11L36.5 20H27.5L32 11Z" fill="#3B82F6" />
      <circle cx="14" cy="44" r="3" fill="#10B981" />
      <circle cx="50" cy="44" r="3" fill="#3B82F6" />
    </svg>
  )
}

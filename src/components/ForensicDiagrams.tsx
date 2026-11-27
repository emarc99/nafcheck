export function NafCheckMarkSvg({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className}
      fill="none"
      role="img"
      aria-label="NafCheck Pharmacopoeia Seal"
    >
      <polygon
        points="11,2 25,2 34,11 34,25 25,34 11,34 2,25 2,11"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <path
        d="M18 10.5 V25.5 M10.5 18 H25.5"
        stroke="var(--line)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M11.5 18.5 L16 23 L25 13"
        stroke="var(--pop)"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

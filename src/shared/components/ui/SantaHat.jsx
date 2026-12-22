export default function SantaHat({ className = "" }) {
  return (
    <svg viewBox="0 0 32 28" aria-hidden="true" className={className}>
      <path d="M4 21C6 9 13 2 21 4c5 1 8 5 8 11l-5-4c0 4 1 7 2 10z" fill="#dc2626" />
      <rect x="2" y="19" width="26" height="7" rx="3.5" fill="#fff" />
      <circle cx="28" cy="16" r="3.5" fill="#fff" />
    </svg>
  );
}

// The communion chalice, drawn as a line icon like the other nav icons (takes the current text colour)
export default function ChaliceIcon({ className = '', strokeWidth = 2 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={Math.min(strokeWidth, 2) * 0.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="4.5" y="1.8" width="15" height="3.2" rx="1" />
      <path d="M6.3 5c.9 1.6.6 3.2.6 4.3a5.1 5.1 0 0 0 10.2 0c0-1.1-.3-2.7.6-4.3" />
      <path d="M10.6 14.3v2.6M13.4 14.3v2.6" />
      <rect x="9.2" y="16.9" width="5.6" height="1.7" rx=".85" />
      <path d="M10.2 18.6l-1.9 1.9M13.8 18.6l1.9 1.9" />
      <rect x="6" y="20.5" width="12" height="1.7" rx=".85" />
    </svg>
  );
}

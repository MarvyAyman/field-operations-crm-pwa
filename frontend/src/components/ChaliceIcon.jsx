import chalice from '../assets/chalice.png';

// The communion chalice, painted with the current text colour (so it follows active/inactive like the other icons)
export default function ChaliceIcon({ className = '' }) {
  const mask = `url(${chalice}) center / contain no-repeat`;
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{ display: 'inline-block', backgroundColor: 'currentColor', WebkitMask: mask, mask }}
    />
  );
}

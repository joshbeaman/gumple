import { CATEGORIES } from "@/lib/game";

const SPOTS = [[118, 232], [178, 244], [238, 234], [92, 176], [150, 184], [210, 178], [262, 180]];

/** The gumball machine: seven gumballs, one for each question. */
export function Machine() {
  return (
    <svg className="machine" viewBox="0 0 360 540" role="img" aria-label="A red gumball machine holding seven gumballs">
      <rect x="130" y="4" width="100" height="34" rx="17" fill="#b30f2b" />
      <path d="M92 58a88 32 0 0 1 176 0z" fill="#e3193b" />
      <circle cx="180" cy="168" r="138" fill="#fff6fa" />
      {SPOTS.map(([x, y], i) => (
        <g key={i} className="ball" style={{ animationDelay: `${i * 80}ms` }}>
          <circle cx={x} cy={y} r="31" fill={`var(--${CATEGORIES[i]})`} />
          <ellipse cx={x - 11} cy={y - 13} rx="8" ry="5" fill="#fff" transform={`rotate(-35 ${x - 11} ${y - 13})`} />
        </g>
      ))}
      <path d="M74 118a112 112 0 0 1 52-52" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" />
      <path d="M84 286h192l34 208H50z" fill="#e3193b" />
      <rect x="66" y="272" width="228" height="30" rx="15" fill="#b30f2b" />
      <rect x="30" y="490" width="300" height="42" rx="21" fill="#b30f2b" />
      <circle cx="180" cy="366" r="41" fill="#ffd9e8" />
      <circle cx="180" cy="366" r="27" fill="#ffc62e" />
      <text x="180" y="381" textAnchor="middle" fontSize="42" fill="#2e0a26" style={{ fontFamily: "var(--font-display)" }}>$</text>
      <path d="M142 490v-24a38 38 0 0 1 76 0v24z" fill="#2e0a26" />
    </svg>
  );
}

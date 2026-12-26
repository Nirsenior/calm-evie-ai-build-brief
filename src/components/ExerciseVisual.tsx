// Calm, original line illustrations for the guided session — one per exercise
// "visualKey". Pure SVG, theme-aware via CSS variables, no external assets.
// Decorative support for the written steps; never a substitute for them.

const V = {
  card: "var(--card)",
  cream2: "var(--cream-2)",
  sage: "var(--sage)",
  sageD: "var(--sage-dark)",
  sageS: "var(--sage-soft)",
  blue: "var(--blue-gray)",
  blueS: "var(--blue-gray-soft)",
  ink: "var(--ink)",
  warn: "var(--warn)",
};

function dogSit(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${V.sage}" stroke="${V.sageD}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M8,0 q-5,-30 6,-40 q6,-6 16,-4" fill="none"/>
  <ellipse cx="2" cy="-14" rx="16" ry="20"/>
  <path d="M-6,-2 v-16 M6,-2 v-16" stroke-width="7" stroke="${V.sage}"/>
  <ellipse cx="24" cy="-20" rx="12" ry="12"/>
  <path d="M15,-30 q-5,-10 -1,-14 q5,2 6,10 z"/>
  <path d="M33,-30 q5,-10 1,-14 q-5,2 -6,10 z"/>
  <ellipse cx="33" cy="-16" rx="7" ry="5.5"/>
  <circle cx="26" cy="-22" r="1.9" fill="${V.ink}" stroke="none"/>
  <circle cx="36" cy="-16" r="1.6" fill="${V.ink}" stroke="none"/>
</g>`;
}
function dogLie(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${V.sage}" stroke="${V.sageD}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-20,0 q-10,-10 2,-16 q10,-3 16,2" fill="none"/>
  <ellipse cx="0" cy="-10" rx="30" ry="12"/>
  <path d="M26,-2 q6,2 14,0" stroke-width="6" stroke="${V.sage}" fill="none"/>
  <ellipse cx="34" cy="-16" rx="12" ry="11"/>
  <path d="M28,-26 q-4,-9 0,-12 q5,2 5,9 z"/>
  <path d="M44,-26 q4,-9 0,-12 q-5,2 -5,9 z"/>
  <ellipse cx="45" cy="-13" rx="7" ry="5"/>
  <circle cx="37" cy="-17" r="1.8" fill="${V.ink}" stroke="none"/>
  <circle cx="48" cy="-13" r="1.5" fill="${V.ink}" stroke="none"/>
</g>`;
}
function dogSniff(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${V.sage}" stroke="${V.sageD}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M-16,0 q-8,-22 4,-26 q8,-2 12,4" fill="none"/>
  <ellipse cx="2" cy="-22" rx="22" ry="12"/>
  <path d="M-10,-12 v12 M-2,-12 v12 M16,-12 v12 M24,-12 v12" stroke-width="6" stroke="${V.sage}"/>
  <ellipse cx="28" cy="-10" rx="11" ry="10" transform="rotate(20 28 -10)"/>
  <path d="M22,-20 q-3,-9 1,-11 q4,3 3,10 z"/>
  <ellipse cx="36" cy="-3" rx="6" ry="4.5"/>
  <circle cx="30" cy="-12" r="1.7" fill="${V.ink}" stroke="none"/>
</g>`;
}
function personSit(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="none" stroke="${V.blue}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="0" cy="-46" r="9" fill="${V.blueS}" stroke-width="2.4"/>
  <path d="M-1,-37 q-4,12 -2,23"/>
  <path d="M-3,-14 h17 M14,-14 v14" stroke-width="6"/>
  <path d="M-1,-30 q10,2 15,8" stroke-width="5"/>
</g>`;
}
function personStand(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${V.blue}" stroke="${V.blue}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="0" cy="-62" r="9" fill="${V.blueS}"/>
  <path d="M0,-53 v30" fill="none" stroke-width="7"/>
  <path d="M0,-23 l-7,23 M0,-23 l7,23" fill="none" stroke-width="6"/>
  <path d="M0,-44 l-9,14 M0,-44 l9,12" fill="none" stroke-width="5"/>
</g>`;
}
function personCrouch(x: number, y: number, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})" fill="${V.blue}" stroke="${V.blue}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="0" cy="-40" r="9" fill="${V.blueS}"/>
  <path d="M0,-31 q-2,14 -4,22" fill="none" stroke-width="7"/>
  <path d="M-3,-28 q-14,6 -22,14" fill="none" stroke-width="5"/>
  <path d="M-4,-9 q10,2 16,6" fill="none" stroke-width="6"/>
</g>`;
}
function frame(inner: string) {
  return `<svg viewBox="0 0 300 170" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
  <rect x="0" y="0" width="300" height="170" rx="18" fill="${V.sageS}"/>
  <rect x="10" y="10" width="280" height="150" rx="14" fill="${V.card}"/>
  <line x1="28" y1="140" x2="272" y2="140" stroke="${V.cream2}" stroke-width="6" stroke-linecap="round"/>
  ${inner}</svg>`;
}

const SCENES: Record<string, string> = {
  mat: frame(`<rect x="96" y="120" width="130" height="22" rx="10" fill="${V.blueS}" stroke="${V.blue}" stroke-width="2"/>${dogLie(150, 138, 1.5)}`),
  scatter: frame(`${dogSniff(120, 140, 1.6)}${[190, 210, 230, 205, 225].map((cx, i) => `<circle cx="${cx}" cy="${138 - (i % 2 ? 8 : 0)}" r="3.4" fill="${V.warn}"/>`).join("")}`),
  pause: frame(`${personStand(95, 140, 1.0)}${dogSit(170, 140, 1.3)}`),
  sniffwalk: frame(`<path d="M250,34 q-60,30 -110,96" fill="none" stroke="${V.blue}" stroke-width="2.4"/><circle cx="252" cy="32" r="7" fill="${V.blueS}" stroke="${V.blue}" stroke-width="2.4"/>${dogSniff(120, 140, 1.6)}`),
  chew: frame(`${dogLie(150, 138, 1.5)}<g transform="translate(206,132)"><rect x="-14" y="-5" width="28" height="9" rx="4.5" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2"/><circle cx="-14" cy="-6" r="5" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2"/><circle cx="-14" cy="5" r="5" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2"/><circle cx="14" cy="-6" r="5" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2"/><circle cx="14" cy="5" r="5" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2"/></g>`),
  together: frame(`${personSit(96, 140, 1.15)}${dogLie(200, 138, 1.25)}`),
  station: frame(`<rect x="34" y="20" width="60" height="120" fill="${V.blueS}" stroke="${V.blue}" stroke-width="2.4"/><circle cx="84" cy="84" r="2.6" fill="${V.blue}"/><rect x="150" y="120" width="110" height="20" rx="9" fill="${V.sageS}" stroke="${V.sage}" stroke-width="2"/>${dogLie(205, 138, 1.3)}`),
  door: frame(`<rect x="196" y="24" width="72" height="116" rx="4" fill="${V.blueS}" stroke="${V.blue}" stroke-width="2.6"/><circle cx="204" cy="86" r="2.8" fill="${V.blue}"/>${dogSit(96, 140, 1.3)}`),
  distance: frame(`<line x1="70" y1="120" x2="236" y2="120" stroke="${V.sage}" stroke-width="2" stroke-dasharray="5 6"/>${dogSit(78, 140, 1.2)}<g transform="translate(244,120)"><circle cx="0" cy="-10" r="10" fill="${V.warn}" opacity=".85"/><path d="M-10,-10 h20 M0,-20 v20" stroke="#fff" stroke-width="1.5"/></g>`),
  leash: frame(`${personStand(70, 140, 1.0)}<path d="M70,98 q50,-6 86,30" fill="none" stroke="${V.blue}" stroke-width="2.4"/>${dogSniff(150, 140, 1.5)}`),
  trade: frame(`${dogSit(96, 140, 1.3)}<g transform="translate(150,128)"><circle cx="0" cy="0" r="9" fill="${V.cream2}" stroke="${V.blue}" stroke-width="2.4"/><circle cx="0" cy="0" r="3.4" fill="${V.blue}"/></g><g transform="translate(232,74)"><path d="M4,30 q-8,-16 0,-30" fill="none" stroke="${V.blue}" stroke-width="7" stroke-linecap="round"/><circle cx="2" cy="-2" r="5" fill="${V.warn}"/></g>`),
};

export default function ExerciseVisual({ visualKey, size = "lg" }: { visualKey?: string | null; size?: "lg" | "sm" }) {
  const svg = (visualKey && SCENES[visualKey]) || SCENES.mat;
  return <div className={`exercise-visual ${size}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

import type { ReactNode } from 'react';

const INK = '#1a1206';
const RED = '#b3243a';
const GOLD = '#ffcc33';

/** The P from the logo: yellow, thick ink outline, ink drop shadow. Drawn in a 64 box. */
const P_OUTER =
  'M20 52 V20.5 C20 19 21 18 22.5 18 H34.5 C43 18 48 23 48 30.5 C48 38 43 43 34.5 43 H30.5 V52 C30.5 53.5 29.5 54.5 28 54.5 H22.5 C21 54.5 20 53.5 20 52 Z';
const P_HOLE = 'M30.5 25.5 V35.5 H34 C37 35.5 38.6 33.6 38.6 30.5 C38.6 27.4 37 25.5 34 25.5 Z';

function LogoP({ fill = GOLD }: { fill?: string }) {
  return (
    <g>
      <path d={P_OUTER} fill={INK} stroke={INK} strokeWidth="5" strokeLinejoin="round" transform="translate(0 2.6)" />
      <path d={P_OUTER} fill={fill} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <path d={P_HOLE} fill={RED} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
}

/** A face-down card in the game's colours, with the hatch pattern. */
function CardBack({ id, x, y, w, h, children }: { id: string; x: number; y: number; w: number; h: number; children?: ReactNode }) {
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <rect x={x} y={y} width={w} height={h} rx={w * 0.17} />
        </clipPath>
        <pattern id={`${id}-h`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2.2" height="5" fill="#fff" opacity="0.12" />
        </pattern>
      </defs>
      <rect x={x} y={y} width={w} height={h} rx={w * 0.17} fill={RED} />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-h)`} clipPath={`url(#${id})`} />
      {children}
      <rect x={x} y={y} width={w} height={h} rx={w * 0.17} fill="none" stroke={INK} strokeWidth="3.5" />
    </g>
  );
}

function Crown({ x, y, r = 0, s = 1 }: { x: number; y: number; r?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
      <path d="M-12 6 L-13.5 -8 L-6 -2 L0 -12 L6 -2 L13.5 -8 L12 6 Z" fill={GOLD} />
      <circle cx="0" cy="1" r="2.4" fill="#ff5a6e" />
    </g>
  );
}

const svg = (size: number, body: ReactNode) => (
  <svg viewBox="0 0 64 64" width={size} height={size} xmlns="http://www.w3.org/2000/svg">
    {body}
  </svg>
);

/** 1. The card, the logo P on it, the King's crown on top. */
export const IconCrownP = (size: number) =>
  svg(
    size,
    <>
      <g transform="rotate(-8 32 36)">
        <CardBack id="a" x={9} y={9} w={46} h={52}>
          <g transform="translate(32 37) scale(.92) translate(-34 -36)">
            <LogoP />
          </g>
        </CardBack>
      </g>
      <Crown x={46} y={10} r={20} s={1.05} />
    </>,
  );

/** 2. A hand of cards: two face-down behind, the P card in front. */
export const IconHand = (size: number) =>
  svg(
    size,
    <>
      <g transform="rotate(-24 32 58)">
        <CardBack id="b1" x={14} y={10} w={34} h={46} />
      </g>
      <g transform="rotate(16 32 58)">
        <CardBack id="b2" x={16} y={10} w={34} h={46} />
      </g>
      <g transform="rotate(-3 32 58)">
        <CardBack id="b3" x={13} y={6} w={38} h={52}>
          <g transform="translate(32 33) scale(.78) translate(-34 -36)">
            <LogoP />
          </g>
        </CardBack>
      </g>
    </>,
  );

/** 3. App tile: the space table, the crowned P card on it. */
export const IconTile = (size: number) =>
  svg(
    size,
    <>
      <defs>
        <radialGradient id="sp" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#4a3aa8" />
          <stop offset="1" stopColor="#1d1640" />
        </radialGradient>
      </defs>
      <rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="url(#sp)" stroke={INK} strokeWidth="3" />
      {[
        [10, 12],
        [54, 50],
        [12, 50],
        [50, 9],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#fff" opacity=".8" />
      ))}
      <g transform="translate(32 34) scale(.78) translate(-32 -35)">
        <g transform="rotate(-8 32 36)">
          <CardBack id="c" x={9} y={9} w={46} h={52}>
            <g transform="translate(32 37) scale(.92) translate(-34 -36)">
              <LogoP />
            </g>
          </CardBack>
        </g>
        <Crown x={46} y={10} r={20} s={1.05} />
      </g>
    </>,
  );

/** 4. "PEDRO!" moment: the P card slammed down, with impact lines. */
export const IconSlam = (size: number) =>
  svg(
    size,
    <>
      <g stroke={GOLD} strokeWidth="3.4" strokeLinecap="round">
        <path d="M6 22 L12 25" />
        <path d="M4 34 L11 34" />
        <path d="M6 46 L12 43" />
        <path d="M58 22 L52 25" />
        <path d="M60 34 L53 34" />
        <path d="M58 46 L52 43" />
      </g>
      <g transform="rotate(7 32 34)">
        <CardBack id="d" x={14} y={6} w={36} h={52}>
          <g transform="translate(32 33) scale(.8) translate(-34 -36)">
            <LogoP />
          </g>
        </CardBack>
      </g>
    </>,
  );

const ICONS: { key: string; name: string; note: string; draw: (size: number) => ReactNode }[] = [
  { key: 'crown', name: '1 · Crowned P', note: 'Logo P on our red card, King’s crown on top', draw: IconCrownP },
  { key: 'hand', name: '2 · Your hand', note: 'Three face-down cards, the P in front', draw: IconHand },
  { key: 'tile', name: '3 · App tile', note: 'Crowned P on the space table (great on phones)', draw: IconTile },
  { key: 'slam', name: '4 · PEDRO!', note: 'The card slammed down: the call moment', draw: IconSlam },
];

export function IconSheet() {
  return (
    <div className="icons">
      {ICONS.map((i) => (
        <div className="icon-opt" key={i.key} data-icon={i.key}>
          <h2>{i.name}</h2>
          <div className="icon-big">{i.draw(170)}</div>
          <div className="icon-sizes">
            {i.draw(48)}
            {i.draw(32)}
            {i.draw(16)}
          </div>
          <div className="tab tab--l">
            {i.draw(16)}
            <span>Pedro – the Argentinian…</span>
          </div>
          <div className="tab tab--d">
            {i.draw(16)}
            <span>Pedro – the Argentinian…</span>
          </div>
          <p>{i.note}</p>
        </div>
      ))}
    </div>
  );
}

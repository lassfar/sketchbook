import type { ReactElement } from "react";
import type { BookTemplate } from "./Book.tsx";
import { line, Page, PAINT, serif, T } from "./drawing.tsx";

// The night book's cover: a crescent moon (a disc with a bite masked out) and a constellation.
const cover = (
  <>
    <svg className="night-sky" viewBox="0 0 100 140" aria-hidden="true">
      <mask id="crescent">
        <rect width="100" height="140" fill="#fff" />
        <circle cx="80" cy="22" r="11" fill="#000" />
      </mask>
      <circle cx="74" cy="26" r="12" fill="#f1e6c8" mask="url(#crescent)" />
      <g stroke="#ece8df" strokeOpacity="0.5" strokeWidth="0.75">
        <path d="M18 58L31 50L44 62L37 78L54 84M44 62L58 56" fill="none" />
      </g>
      <g fill="#ece8df">
        <circle cx="18" cy="58" r="1.6" />
        <circle cx="31" cy="50" r="1.6" />
        <circle cx="44" cy="62" r="1.6" />
        <circle cx="37" cy="78" r="1.6" />
        <circle cx="54" cy="84" r="1.6" />
        <circle cx="58" cy="56" r="1.6" />
      </g>
    </svg>
    <span className="night-title">Nocturne</span>
  </>
);

/** The lit part of the moon at phase p (0 new, 0.5 full), as a path. */
function moon(cx: number, cy: number, r: number, p: number): string {
  const rx = Math.abs(r * Math.cos(2 * Math.PI * p)).toFixed(2);
  const top = `${cx} ${cy - r}`;
  const bottom = `${cx} ${cy + r}`;
  if (p <= 0.5) {
    const sweep = p < 0.25 ? 0 : 1;
    return `M${top}A${r} ${r} 0 0 1 ${bottom}A${rx} ${r} 0 0 ${sweep} ${top}Z`;
  }
  const sweep = p > 0.75 ? 1 : 0;
  return `M${top}A${r} ${r} 0 0 0 ${bottom}A${rx} ${r} 0 0 ${sweep} ${top}Z`;
}

const sky = [
  [8, 10],
  [22, 6],
  [91, 9],
  [70, 14],
  [12, 128],
  [88, 122],
  [34, 136],
  [76, 134],
  [94, 98],
  [6, 92],
];

function Stars(): ReactElement {
  return (
    <g fill="currentColor" opacity="0.6">
      {sky.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={0.5} />
      ))}
    </g>
  );
}

const phases = ["new", "crescent", "first q.", "gibbous", "full", "gibbous", "last q.", "crescent"];

const pages = [
  // The moon's phases this month.
  <Page
    key="1"
    label="Moon, December: the eight phases: new, crescent, first quarter, gibbous, full, gibbous, last quarter, crescent. Full moon on the 24th, clear sky forecast"
  >
    <Stars />
    <T x={50} y={22} size={5.5} font={serif} anchor="middle">
      Moon · December
    </T>
    {phases.map((name, i) => {
      const cx = 20 + (i % 4) * 20;
      const cy = 44 + Math.floor(i / 4) * 32;
      return (
        <g key={i}>
          <circle cx={cx} cy={cy} r="7" {...line} strokeWidth="0.3" opacity="0.45" />
          {i > 0 && <path d={moon(cx, cy, 7, i / 8)} fill={PAINT.moon} />}
          <T x={cx} y={cy + 12} size={2.8} anchor="middle" font={serif} opacity={0.75}>
            {name}
          </T>
        </g>
      );
    })}
    <T x={12} y={108} size={4.4}>
      Full moon on the 24th,
    </T>
    <T x={12} y={116} size={4.4}>
      clear sky forecast
    </T>
  </Page>,
  // A star map of the northern sky.
  <Page
    key="2"
    label="Northern sky at 22:00: a star map with Polaris at the centre, the Plough pointing to it, and Cassiopeia"
  >
    <T x={50} y={16} size={4.5} font={serif} anchor="middle">
      Northern sky · 22:00
    </T>
    <circle cx="50" cy="64" r="38" {...line} strokeWidth="0.4" opacity="0.5" />
    <circle
      cx="50"
      cy="64"
      r="25"
      {...line}
      strokeWidth="0.25"
      strokeDasharray="1 1.2"
      opacity="0.3"
    />
    <g stroke="currentColor" strokeWidth="0.15" opacity="0.2">
      {Array.from({ length: 6 }, (_, k) => {
        const a = (Math.PI / 6) * k;
        return (
          <path
            key={k}
            d={`M${50 - 38 * Math.cos(a)} ${64 - 38 * Math.sin(a)}L${50 + 38 * Math.cos(a)} ${64 + 38 * Math.sin(a)}`}
          />
        );
      })}
    </g>
    <g stroke={PAINT.gold} strokeWidth="0.35" fill="none" opacity="0.7">
      <path d="M30 84L38 88L40 80L32 76Z M32 76L26 70L20 68L14 72" />
      <path d="M58 36L64 42L70 36L76 42L80 34" />
      <path d="M40 80L48 66" strokeDasharray="1 1" />
    </g>
    <g fill="currentColor">
      {[
        [30, 84],
        [38, 88],
        [40, 80],
        [32, 76],
        [26, 70],
        [20, 68],
        [14, 72],
        [58, 36],
        [64, 42],
        [70, 36],
        [76, 42],
        [80, 34],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />
      ))}
      <circle cx="50" cy="64" r="1.7" fill={PAINT.moon} />
    </g>
    <T x={53} y={63} size={3} font={serif} opacity={0.85}>
      Polaris
    </T>
    <T x={14} y={96} size={3.2} font={{ ...serif, fontStyle: "italic" }} opacity={0.85}>
      The Plough
    </T>
    <T x={60} y={30} size={3.2} font={{ ...serif, fontStyle: "italic" }} opacity={0.85}>
      Cassiopeia
    </T>
    <T x={12} y={116} size={4.2}>
      The Plough points to Polaris
    </T>
  </Page>,
  // The observation log.
  <Page
    key="3"
    label="Observation log, December. 3rd, clear: Jupiter, 4 moons. 7th, haze: a halo round the Moon. 11th, clear: the Pleiades, 6 stars. 15th, cloud: nothing. 19th, clear: Saturn's rings. 22nd, clear: 14 Geminids. A sketch of Jupiter and its moons, 3 December"
  >
    <Stars />
    <T x={12} y={20} size={5.5} font={serif}>
      Observation log
    </T>
    <T x={12} y={31} size={3.2} font={serif} fill={PAINT.gold}>
      Date
    </T>
    <T x={28} y={31} size={3.2} font={serif} fill={PAINT.gold}>
      Sky
    </T>
    <T x={44} y={31} size={3.2} font={serif} fill={PAINT.gold}>
      Seen
    </T>
    <path d="M12 33.5H90" stroke="currentColor" strokeWidth="0.3" opacity="0.4" />
    {[
      ["03.12", "clear", "Jupiter, 4 moons"],
      ["07.12", "haze", "a halo round the Moon"],
      ["11.12", "clear", "Pleiades, 6 stars"],
      ["15.12", "cloud", "—"],
      ["19.12", "clear", "Saturn's rings!"],
      ["22.12", "clear", "Geminids: 14"],
    ].map(([date, skyState, seen], i) => (
      <g key={date}>
        <T x={12} y={42 + i * 9} size={3.6}>
          {date}
        </T>
        <T x={28} y={42 + i * 9} size={3.6}>
          {skyState}
        </T>
        <T x={44} y={42 + i * 9} size={3.6}>
          {seen}
        </T>
        <path d={`M12 ${44.5 + i * 9}H90`} stroke="currentColor" strokeWidth="0.15" opacity="0.2" />
      </g>
    ))}
    <circle cx="30" cy="110" r="5" fill="#d9c7a3" />
    <path d="M25.4 108.5H34.6M25.2 111.4H34.8" stroke="#a1825a" strokeWidth="0.7" />
    {[14, 20, 40, 47].map((x) => (
      <circle key={x} cx={x} cy={110} r="0.7" fill="currentColor" />
    ))}
    <T x={54} y={111.5} size={3.2} font={serif} opacity={0.8}>
      Jupiter, 03.12
    </T>
  </Page>,
  // A crescent, drawn at the eyepiece.
  <Page
    key="4"
    label="Waxing crescent, 18%, on 12 December at 17:40, low in the west, drawn at the eyepiece"
  >
    <Stars />
    <circle cx="50" cy="58" r="30" {...line} strokeWidth="0.3" opacity="0.25" />
    <path d={moon(50, 58, 30, 0.15)} fill={PAINT.moon} />
    <g fill="#cfc3a4" opacity="0.8">
      <circle cx="72" cy="48" r="2.2" />
      <circle cx="76" cy="62" r="1.6" />
      <circle cx="70" cy="74" r="2.6" />
      <circle cx="66" cy="38" r="1.2" />
    </g>
    <T x={12} y={106} size={4.6} font={{ ...serif, fontStyle: "italic" }}>
      Waxing crescent · 18%
    </T>
    <T x={12} y={114} size={3.4} font={serif} opacity={0.75}>
      12.12 · 17:40 · low in the west
    </T>
  </Page>,
];

/** Nocturne, a night-sky notebook: its colours (CSS variables), its cover and its pages. */
export const nocturne: BookTemplate = {
  name: "nocturne",
  label: "Nocturne",
  vars: {
    "--sb-board": "#2b2d42",
    "--sb-board-inside": "#2a2a30",
    "--sb-paper": "#1e1e22", // black paper, white ink
    "--sb-blank": "#19191c",
    "--sb-edge-light": "#34343a",
    "--sb-edge-dark": "#121215",
    "--sb-shade": "0 0 0", // a warm shadow would show brown in the gutter of black paper
    "--demo-ink": "#ece8df",
  },
  cover: cover,
  pages,
};

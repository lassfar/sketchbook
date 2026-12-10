import type { BookTemplate } from "./Book.tsx";
import { line, Page, PAINT, serif, T } from "./drawing.tsx";

// The pages' own lines, drawn under the text (.demo-page in demo.css reads --demo-page-lines).
const ruled =
  "linear-gradient(90deg, transparent 16%, rgb(192 80 77 / 0.6) 16% 16.6%, transparent 16.6% 17.6%, rgb(192 80 77 / 0.6) 17.6% 18.2%, transparent 18.2%), repeating-linear-gradient(transparent 0 6%, rgb(70 110 160 / 0.35) 6% calc(6% + 1px))";

// The ruled lines are 6% of the page apart (demo.css, --demo-page-lines): line n at 8.46 × n.
const ruledY = (n: number) => 8.46 * n - 1.4;

const pages = [
  // The month's budget.
  <Page
    key="1"
    label="December budget: on the 1st rent 650.00, the 4th groceries 212.40, the 9th transport 48.00, the 12th books 32.50, the 15th paper and ink 18.90, the 20th gifts 60.00; total 1,021.80 of a 1,100.00 budget, 78.20 left"
  >
    <T x={22} y={ruledY(2)} size={6}>
      December
    </T>
    {[
      ["01", "Rent", "650.00"],
      ["04", "Groceries", "212.40"],
      ["09", "Transport", "48.00"],
      ["12", "Books", "32.50"],
      ["15", "Paper & ink", "18.90"],
      ["20", "Gifts", "60.00"],
    ].map(([day, item, amount], i) => (
      <g key={item}>
        <T x={6} y={ruledY(4 + i)} size={3.2} font={serif} opacity={0.7}>
          {day}
        </T>
        <T x={22} y={ruledY(4 + i)} size={4.4}>
          {item}
        </T>
        <T x={90} y={ruledY(4 + i)} size={4.2} font={serif} anchor="end">
          {amount}
        </T>
      </g>
    ))}
    <T x={22} y={ruledY(11)} size={4.6} weight={700}>
      Total
    </T>
    <T x={90} y={ruledY(11)} size={4.4} font={serif} anchor="end" weight={700}>
      1,021.80
    </T>
    <path
      d={`M68 ${ruledY(11) + 1.6}H91M68 ${ruledY(11) + 2.8}H91`}
      stroke={PAINT.red}
      strokeWidth="0.4"
    />
    <T x={22} y={ruledY(13)} size={4.2}>
      Budget
    </T>
    <T x={90} y={ruledY(13)} size={4.2} font={serif} anchor="end">
      1,100.00
    </T>
    <T x={22} y={ruledY(14)} size={4.2}>
      Left
    </T>
    <T x={90} y={ruledY(14)} size={4.2} font={serif} anchor="end" fill={PAINT.red}>
      78.20
    </T>
  </Page>,
  // A habit tracker.
  <Page
    key="2"
    label="Habit tracker, week 50: reading 20 minutes, walking, 8 glasses of water, sketching and bed by 23h, ticked over seven days; best: walk, 7 of 7; next week: sketch more"
  >
    <T x={22} y={ruledY(2)} size={5.5}>
      Habits · week 50
    </T>
    {["M", "T", "W", "T", "F", "S", "S"].map((d, j) => (
      <T
        key={j}
        x={52 + j * 6}
        y={ruledY(3)}
        size={3.2}
        font={serif}
        anchor="middle"
        opacity={0.75}
      >
        {d}
      </T>
    ))}
    {[
      ["Read 20 min", "1101111"],
      ["Walk", "1111111"],
      ["Water ×8", "1011101"],
      ["Sketch", "0101011"],
      ["Bed by 23h", "1100110"],
    ].map(([habit, days], i) => (
      <g key={habit}>
        <T x={22} y={ruledY(4 + i)} size={4}>
          {habit}
        </T>
        {[...days].map((done, j) => (
          <rect
            key={j}
            x={50 + j * 6}
            y={ruledY(4 + i) - 3.6}
            width="4"
            height="4"
            fill={done === "1" ? "currentColor" : "none"}
            fillOpacity="0.7"
            stroke="currentColor"
            strokeWidth="0.3"
          />
        ))}
      </g>
    ))}
    <T x={22} y={ruledY(11)} size={4.2}>
      Best: Walk, 7 of 7
    </T>
    <T x={22} y={ruledY(12)} size={4.2}>
      Next week: sketch more
    </T>
  </Page>,
  // A to-do list.
  <Page
    key="3"
    label="To do: pay the rent, call the printer and return the library books are done; order paper, A4 120 g, back up the drive and plan January are still to do"
  >
    <T x={22} y={ruledY(2)} size={6}>
      To do
    </T>
    {[
      ["Pay the rent", true],
      ["Call the printer", true],
      ["Order paper, A4 120 g", false],
      ["Back up the drive", false],
      ["Return library books", true],
      ["Plan January", false],
    ].map(([task, done], i) => (
      <g key={String(task)}>
        <rect
          x="22"
          y={ruledY(4 + i) - 3.4}
          width="3.6"
          height="3.6"
          {...line}
          strokeWidth="0.35"
        />
        {done && (
          <>
            <path
              d={`M22.6 ${ruledY(4 + i) - 1.7}l1.3 1.5l2.9-3.6`}
              fill="none"
              stroke={PAINT.red}
              strokeWidth="0.6"
            />
            <path
              d={`M29 ${ruledY(4 + i) - 1.3}h${String(task).length * 2.05}`}
              stroke="currentColor"
              strokeWidth="0.3"
              opacity="0.7"
            />
          </>
        )}
        <T x={29} y={ruledY(4 + i)} size={4.2} opacity={done ? 0.6 : 1}>
          {task}
        </T>
      </g>
    ))}
  </Page>,
  // Savings by month.
  <Page
    key="4"
    label="Savings by month, a bar chart: January 120, February 180, March 150, April 220, May 260, June 300; total 1,230, goal met"
  >
    <T x={22} y={ruledY(2)} size={6}>
      Savings
    </T>
    {[120, 180, 150, 220, 260, 300].map((value, i) => {
      const h = value * 0.17;
      const x = 24 + i * 11;
      const base = ruledY(12) + 1.4;
      return (
        <g key={i}>
          <rect
            x={x}
            y={base - h}
            width="7"
            height={h}
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="0.35"
          />
          <T x={x + 3.5} y={ruledY(13)} size={3.2} font={serif} anchor="middle" opacity={0.75}>
            {["Jan", "Feb", "Mar", "Apr", "May", "Jun"][i]}
          </T>
        </g>
      );
    })}
    <T x={22} y={ruledY(15)} size={4.4}>
      Total 1,230: goal met
    </T>
    <path d={`M22 ${ruledY(15) + 1.6}H62`} stroke={PAINT.red} strokeWidth="0.4" />
  </Page>,
];

/** Ledger, a planner: its colours (CSS variables), its cover and its pages. */
export const ledger: BookTemplate = {
  name: "ledger",
  label: "Ledger",
  vars: {
    "--sb-board": "#6b2a2a",
    "--sb-board-inside": "#e6dfcc",
    "--sb-paper": "#eef0df",
    "--sb-blank": "#e6e8d6",
    "--sb-edge-light": "#ecedde",
    "--sb-edge-dark": "#d6d8c4",
    "--demo-ink": "#2b2a3a",
    "--demo-page-lines": ruled,
  },
  cover: (
    <>
      <span className="ledger-corner ledger-corner--top" />
      <span className="ledger-corner ledger-corner--bottom" />
      <span className="ledger-label">
        <span className="ledger-title">Ledger</span>
        <span className="ledger-sub">Accounts · 1926</span>
      </span>
    </>
  ),
  pages,
};

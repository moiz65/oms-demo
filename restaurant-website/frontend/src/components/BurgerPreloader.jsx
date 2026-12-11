import { useEffect, useState } from "react";

const MESSAGES = [
  "Firing up the grill...",
  "Toasting the buns...",
  "Melting the cheese...",
  "Stacking it high...",
];

// Burger layers, listed bottom to top (the order they drop in)
const LAYERS = [
  // bottom bun
  <g key="bottom">
    <path d="M42 150h136v8c0 12-10 20-22 20H64c-12 0-22-8-22-20z" fill="#E08A2E" />
    <path d="M42 150h136v7H42z" fill="#F6C675" />
  </g>,
  // patty
  <g key="patty">
    <rect x="36" y="128" width="148" height="23" rx="11.5" fill="#6B3318" />
    <path d="M56 136h14M92 142h18M132 135h16" stroke="#3F1C0C" strokeWidth="4" strokeLinecap="round" />
  </g>,
  // cheese
  <path
    key="cheese"
    d="M38 118h144v11h-30l-9 17q-4 6-8 0l-9-17H82l-6 10q-4 5-8 0l-6-10H38z"
    fill="#FFC21C"
  />,
  // tomato
  <g key="tomato">
    <rect x="44" y="105" width="132" height="14" rx="7" fill="#E5392B" />
    <path d="M58 110h24M126 110h30" stroke="#FF7A66" strokeWidth="3" strokeLinecap="round" />
  </g>,
  // lettuce
  <path
    key="lettuce"
    d="M34 96h152c6 8-3 17-12 12-7 10-20 9-26 1-7 9-21 9-28 0-7 9-21 9-28 0-7 9-21 9-27 0-6 8-19 9-25-1-9 5-12-4-6-12z"
    fill="#63B32E"
  />,
  // top bun
  <g key="top">
    <path d="M40 98c0-36 30-58 70-58s70 22 70 58c0 3-2 4-5 4H45c-3 0-5-1-5-4z" fill="#F29A32" />
    <path d="M56 78c8-18 28-28 50-29" stroke="#FFC56B" strokeWidth="6" strokeLinecap="round" fill="none" />
    {[[84, 63, -20], [112, 55, 10], [140, 66, 30], [100, 78, 15], [130, 85, -15], [68, 86, 25], [156, 87, 10]].map(
      ([x, y, r]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="5" ry="2.8" fill="#FFF0CC" transform={`rotate(${r} ${x} ${y})`} />
      )
    )}
  </g>,
];

// Each layer drops at its own moment, then all leave together and the loop restarts
const layerKeyframes = LAYERS.map((_, i) => {
  const start = i * 8;
  return `
    @keyframes bp-drop-${i} {
      0%, ${start}% { opacity: 0; transform: translateY(-90px); }
      ${start + 10}% { opacity: 1; transform: translateY(4px); }
      ${start + 14}% { transform: translateY(-3px); }
      ${start + 18}%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(14px); }
    }`;
}).join("");

const css = `
  ${layerKeyframes}
  @keyframes bp-float  { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
  @keyframes bp-shadow { 0%,100% { transform: scaleX(1); opacity: .6 } 50% { transform: scaleX(.82); opacity: .35 } }
  @keyframes bp-glow   { 0%,100% { transform: scale(1); opacity: .55 } 50% { transform: scale(1.15); opacity: .85 } }
  @keyframes bp-steam  { 0% { opacity: 0; transform: translateY(12px) } 40% { opacity: .7 } 100% { opacity: 0; transform: translateY(-18px) } }
  @keyframes bp-ember  { 0% { opacity: 0; transform: translateY(0) } 20% { opacity: 1 } 100% { opacity: 0; transform: translateY(-70vh) } }
  @keyframes bp-fill   { 0% { width: 0 } 40% { width: 60% } 70% { width: 80% } 100% { width: 95% } }
  @keyframes bp-text   { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }

  @media (prefers-reduced-motion: reduce) {
    .bp-root * { animation: none !important; }
    .bp-bar { width: 70% !important; }
  }
`;

export default function BurgerPreloader({ brand = "BURGER HOUSE" }) {
  const [message, setMessage] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setMessage((m) => (m + 1) % MESSAGES.length), 1200);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="bp-root fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#101010] text-white"
      role="status"
      aria-label="Loading"
    >
      <style>{css}</style>

      {/* Rising embers */}
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute bottom-0 rounded-full"
          style={{
            left: `${(i * 37 + 7) % 100}%`,
            width: 3 + (i % 3) * 2,
            height: 3 + (i % 3) * 2,
            background: i % 2 ? "#FF7A18" : "#FFC21C",
            opacity: 0,
            animation: `bp-ember ${3 + (i % 5) * 0.6}s linear ${(i % 7) * 0.45}s infinite`,
          }}
        />
      ))}

      <div className="relative" aria-hidden="true">
        {/* Warm glow */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(255,122,24,.45), transparent 68%)",
            animation: "bp-glow 2s ease-in-out infinite",
          }}
        />

        <svg viewBox="0 0 220 210" className="relative w-64 sm:w-80" style={{ overflow: "visible" }}>
          {/* Steam */}
          {[82, 110, 138].map((x, i) => (
            <path
              key={x}
              d={`M${x} 30c-8-8 8-14 0-24`}
              stroke="#fff"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
              style={{ opacity: 0, animation: `bp-steam 1.8s ease-in-out ${i * 0.4}s infinite` }}
            />
          ))}

          <ellipse
            cx="110"
            cy="194"
            rx="66"
            ry="7"
            fill="#000"
            style={{ transformOrigin: "110px 194px", animation: "bp-shadow 1.8s ease-in-out infinite" }}
          />

          <g style={{ animation: "bp-float 1.8s ease-in-out infinite" }}>
            {LAYERS.map((layer, i) => (
              <g key={i} style={{ animation: `bp-drop-${i} 3.2s ease-out infinite both` }}>
                {layer}
              </g>
            ))}
          </g>
        </svg>
      </div>

      <h1 className="relative mt-4 text-3xl font-black tracking-[0.2em] text-[#FFC21C] sm:text-4xl">
        {brand}
      </h1>

      <p
        key={message}
        className="relative mt-2 text-sm text-white/70"
        style={{ animation: "bp-text .35s ease-out" }}
      >
        {MESSAGES[message]}
      </p>

      <div className="relative mt-5 h-2 w-56 overflow-hidden rounded-full bg-white/10">
        <div
          className="bp-bar h-full rounded-full bg-gradient-to-r from-[#E5392B] via-[#FF7A18] to-[#FFC21C]"
          style={{ animation: "bp-fill 3s ease-out forwards" }}
        />
      </div>
    </div>
  );
}
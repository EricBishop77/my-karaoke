type Tent = { x: number; top: number; half: number; fill: string; flag?: string };

const BASE = 300;
const BACK: Tent[] = [
  { x: 250, top: 128, half: 170, fill: "#e43c3c", flag: "#fccc24" },
  { x: 440, top: 74, half: 185, fill: "#6c249c" },
  { x: 610, top: 30, half: 200, fill: "#0cb4e4", flag: "#6c249c" },
  { x: 800, top: 92, half: 185, fill: "#fc840c" },
  { x: 965, top: 140, half: 165, fill: "#e43c3c", flag: "#fc840c" },
];
const FRONT: Tent[] = [
  { x: 130, top: 222, half: 190, fill: "#cce43c" },
  { x: 370, top: 196, half: 190, fill: "#fccc24" },
  { x: 610, top: 172, half: 170, fill: "#111111" },
  { x: 850, top: 196, half: 190, fill: "#fc9c24" },
  { x: 1090, top: 222, half: 190, fill: "#cce43c" },
];

/** ผืนเต็นท์ขอบโค้งเข้าหายอด */
const cloth = ({ x, top, half }: Tent) => {
  const bend = top + (BASE - top) * 0.72;
  return `M${x} ${top}Q${x + half * 0.22} ${bend} ${x + half} ${BASE}H${x - half}Q${x - half * 0.22} ${bend} ${x} ${top}Z`;
};

const shape = (t: Tent) => (
  <g key={t.x}>
    {t.flag && (
      <>
        <path d={`M${t.x} ${t.top + 4}V${t.top - 28}`} stroke="#111" strokeWidth="3" />
        <path d={`M${t.x} ${t.top - 28}l30 8l-30 9z`} fill={t.flag} />
      </>
    )}
    <path d={cloth(t)} fill={t.fill} stroke="var(--silver)" strokeWidth="6" strokeLinejoin="round" />
  </g>
);

export default function Tents() {
  return (
    <svg className="tents" viewBox="0 0 1220 300" aria-hidden="true">
      {BACK.map(shape)}
      {FRONT.map(shape)}
      {/* รูหนามเตยบนผืนฟิล์มตรงกลาง */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} fill="var(--silver)">
          <rect x={574 - i * 13} y={246 + i * 13} width="8" height="7" rx="1.5" />
          <rect x={638 + i * 13} y={246 + i * 13} width="8" height="7" rx="1.5" />
        </g>
      ))}
    </svg>
  );
}

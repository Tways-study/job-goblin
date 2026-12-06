const P: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  jobs: "M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18",
  board: "M4 4h4.5v16H4zM10 4h4.5v10H10zM16 4h4v13h-4z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  x: "M6 6l12 12M18 6 6 18",
  check: "M5 12.5 10 17.5 19 7",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  play: "M7 4.5v15l12-7.5z",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  copy: "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  arrow: "M5 12h14M13 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
};
export function Icon({ name, className = "" }: { name: keyof typeof P | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`icon ${className}`}>
      <path d={P[name] || ""} />
    </svg>
  );
}

export const GOBLIN_PATH = "M12 143 A16 16 0 0 1 28 127 L0 53 L52 93 A56 56 0 0 1 148 93 L200 53 L172 127 A16 16 0 0 1 188 143 L188 187 A16 16 0 0 1 172 203 L28 203 A16 16 0 0 1 12 187 Z M67 109 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z M107 109 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z M40 146 h96 a8 8 0 0 1 0 16 h-96 a8 8 0 0 1 0-16 Z";
export function GoblinMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 53 200 150" aria-hidden="true" className={className}>
      <path fillRule="evenodd" d={GOBLIN_PATH} fill="currentColor" />
    </svg>
  );
}

/** A painted fare plate. The score's magnitude steps the plate's paint and weight at 40 / min / 80, never color alone. */
export function ScoreDisc({ score, min = 60, size = "md" }: { score: number | null; min?: number; size?: "md" | "lg" }) {
  const tier = score == null ? "none" : score >= 80 ? "top" : score >= min ? "good" : score >= 40 ? "mid" : "low";
  return (
    <span className={`fare fare-${tier} fare-${size}`} data-coin role="img"
      aria-label={score == null ? "Not scored yet" : `Match score ${score} out of 100`}>
      <b aria-hidden="true">{score ?? "–"}</b>
    </span>
  );
}

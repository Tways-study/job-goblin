import type { CSSProperties } from "react";

/** A sighting mark: the number in serif, with ten tally ticks filled to the score. Magnitude steps weight and ink at 40 / min / 80, never colour alone. */
export function ScoreDisc({ score, min = 60, size = "md" }: { score: number | null; min?: number; size?: "md" | "lg" }) {
  const tier = score == null ? "none" : score >= 80 ? "top" : score >= min ? "good" : score >= 40 ? "mid" : "low";
  return (
    <span className={`tally tally-${tier} tally-${size}`} data-coin role="img" style={{ "--s": score ?? 0 } as CSSProperties}
      aria-label={score == null ? "Not scored yet" : `Match score ${score} out of 100`}>
      <b aria-hidden="true">{score ?? "–"}</b>
    </span>
  );
}

import "./MatchBadge.css";

/**
 * «92% match» — насколько вакансия подходит соискателю (приходит с сервера как match_percent).
 * Ничего не рисует, если процента нет или он нулевой (0% показывается только с showZero).
 * @param {{ percent?: number, size?: "sm" | "md", showZero?: boolean }} props
 */
function MatchBadge({ percent = 0, size = "sm", showZero = false }) {
  if (!percent && !showZero) return null;

  const level = percent >= 70 ? "high" : percent >= 40 ? "medium" : "low";
  return (
    <span
      className={`match-badge match-badge--${level} match-badge--${size}`}
      title="How well this job matches the category and skills in your profile"
    >
      {percent}% match
    </span>
  );
}

export default MatchBadge;

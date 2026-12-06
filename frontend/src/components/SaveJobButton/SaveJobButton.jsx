import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveJob, unsaveJob } from "../../api/savedJobs.js";
import { useAuth } from "../../context/AuthContext.jsx";
import "./SaveJobButton.css";

/**
 * Закладка «в избранное». Гостя отправляет на вход, работодателю и админу не показывается.
 * @param {{ job: { id: number, is_saved?: boolean }, className?: string,
 *           onChange?: (isSaved: boolean) => void }} props
 */
function SaveJobButton({ job, className = "", onChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(Boolean(job.is_saved));
  const [busy, setBusy] = useState(false);

  if (user && user.role !== "candidate") return null;

  async function handleClick(event) {
    event.preventDefault(); // кнопка внутри карточки-ссылки не должна открывать вакансию
    if (!user) {
      navigate("/login");
      return;
    }

    const next = !isSaved;
    setIsSaved(next); // сразу меняем иконку, при ошибке вернём обратно
    setBusy(true);
    const result = next ? await saveJob(job.id) : await unsaveJob(job.id);
    setBusy(false);
    if (!result.ok) {
      setIsSaved(!next);
      return;
    }
    onChange?.(next);
  }

  const label = isSaved ? "Remove from saved jobs" : "Save job";
  return (
    <button
      type="button"
      className={`save-job-button ${className}${isSaved ? " save-job-button--saved" : ""}`}
      aria-label={label}
      aria-pressed={isSaved}
      title={label}
      disabled={busy}
      onClick={handleClick}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill={isSaved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 3h12v18l-6-4-6 4z" />
      </svg>
    </button>
  );
}

export default SaveJobButton;

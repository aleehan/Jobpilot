import { useState } from "react";
import { updateApplicationStatus } from "../../api/dashboard.js";
import Button from "../../components/Button/Button.jsx";

const MAX_LENGTH = 500;

/**
 * Сообщение соискателю: он увидит его в «Applied Jobs» и получит уведомление.
 * @param {{ application: object, onSaved: (application: object) => void }} props
 */
function ApplicationMessage({ application, onSaved }) {
  const [text, setText] = useState(application.employer_comment ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [isSent, setIsSent] = useState(false);

  const isChanged = text.trim() !== (application.employer_comment ?? "");

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    // Статус тот же: меняется только сообщение
    const result = await updateApplicationStatus(application.id, application.status, text.trim());
    setSaving(false);
    if (!result.ok) {
      setError(result.errors.comment || result.errors.form || "Could not send the message");
      return;
    }
    setIsSent(true);
    onSaved(result.data);
  }

  const id = `message-${application.id}`;
  return (
    <form className="dashboard-applications-page__message" onSubmit={handleSubmit}>
      <label className="input__label" htmlFor={id}>
        Message to the candidate
      </label>
      <textarea
        id={id}
        className="input__field input__field--textarea dashboard-applications-page__message-field"
        placeholder="For example: we would like to invite you to an interview on Monday at 11:00"
        maxLength={MAX_LENGTH}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIsSent(false);
        }}
      />
      {error && <p className="input__error">{error}</p>}
      <div className="dashboard-applications-page__message-actions">
        <span className="dashboard-applications-page__message-count">
          {text.length}/{MAX_LENGTH}
        </span>
        {isSent && !isChanged && (
          <span className="dashboard-applications-page__message-sent" role="status">
            Sent to the candidate
          </span>
        )}
        <Button type="submit" variant="outline" disabled={saving || !isChanged}>
          {saving ? "Sending..." : "Send message"}
        </Button>
      </div>
    </form>
  );
}

export default ApplicationMessage;

import "./Alert.css";

/**
 * Сообщение для пользователя: ошибка, успех или информация.
 * @param {{ type?: "error" | "success" | "info", message?: string, onRetry?: () => void }} props
 * onRetry — необязательно: показывает кнопку «Try again»
 */
function Alert({ type = "info", message = "", onRetry }) {
  if (!message) return null;

  return (
    <div className={`alert alert--${type}`} role={type === "error" ? "alert" : "status"}>
      <p className="alert__message">{message}</p>
      {onRetry && (
        <button type="button" className="alert__retry" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export default Alert;

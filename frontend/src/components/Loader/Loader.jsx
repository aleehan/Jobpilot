import "./Loader.css";

/**
 * Индикатор загрузки.
 * @param {{ label?: string }} props label — текст под индикатором и для скринридеров
 */
function Loader({ label = "Loading..." }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <span className="loader__spinner" aria-hidden="true" />
      <span className="loader__label">{label}</span>
    </div>
  );
}

export default Loader;

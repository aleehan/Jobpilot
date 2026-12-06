import { useState } from "react";
import "./SkillsInput.css";

/**
 * Поле «теги»: навык добавляется по Enter или запятой, удаляется крестиком или Backspace.
 * @param {{ label?: string, name?: string, value: string[], onChange: (skills: string[]) => void,
 *           error?: string, max?: number, placeholder?: string }} props
 */
function SkillsInput({
  label = "",
  name = "skills",
  value = [],
  onChange,
  error = "",
  max = 15,
  placeholder = "Type a skill and press Enter",
}) {
  const [draft, setDraft] = useState("");
  const id = "input-" + name;

  function addSkill(raw) {
    const skill = raw.trim().replace(/\s+/g, " ");
    setDraft("");
    if (skill.length < 2 || value.length >= max) return;
    // Без повторов: «react» и «React» — один навык
    if (value.some((item) => item.toLowerCase() === skill.toLowerCase())) return;
    onChange([...value, skill]);
  }

  function removeSkill(skill) {
    onChange(value.filter((item) => item !== skill));
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault(); // Enter не отправляет всю форму
      addSkill(draft);
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      removeSkill(value[value.length - 1]);
    }
  }

  return (
    <div className="skills-input">
      {label && (
        <label htmlFor={id} className="skills-input__label">
          {label}
        </label>
      )}
      <div className={"skills-input__box" + (error ? " skills-input__box--error" : "")}>
        {value.map((skill) => (
          <span key={skill} className="skills-input__tag">
            {skill}
            <button
              type="button"
              className="skills-input__remove"
              aria-label={"Remove " + skill}
              onClick={() => removeSkill(skill)}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          className="skills-input__field"
          value={draft}
          placeholder={value.length >= max ? `Up to ${max} skills` : placeholder}
          disabled={value.length >= max}
          maxLength={40}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => draft && addSkill(draft)}
        />
      </div>
      {error && <p className="skills-input__error">{error}</p>}
    </div>
  );
}

export default SkillsInput;

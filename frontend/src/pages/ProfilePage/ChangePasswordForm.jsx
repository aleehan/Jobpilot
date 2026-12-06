import { useState } from "react";
import Button from "../../components/Button/Button.jsx";
import Input from "../../components/Input/Input.jsx";
import { changePasswordRequest } from "../../api/profile.js";
import { validatePasswordChange } from "../../utils/validation.js";

const EMPTY_VALUES = { current_password: "", new_password: "", new_password_confirm: "" };

/** Отдельная форма в настройках: смена пароля не смешивается с данными профиля */
function ChangePasswordForm() {
  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState({});
  const [isSaved, setIsSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues({ ...values, [name]: value });
    setIsSaved(false);
    if (errors[name] || errors.form) setErrors({ ...errors, [name]: "", form: "" });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validatePasswordChange(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    const result = await changePasswordRequest(values);
    setSubmitting(false);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setValues(EMPTY_VALUES);
    setErrors({});
    setIsSaved(true);
  }

  return (
    <form className="profile-page__form" onSubmit={handleSubmit} noValidate>
      <div className="profile-page__section">
        <h2 className="profile-page__section-title">Change Password</h2>
        {errors.form && (
          <p className="profile-page__form-error" role="alert">
            {errors.form}
          </p>
        )}
        <div className="profile-page__grid">
          <div className="profile-page__field-full">
            <Input
              label="Current Password"
              name="current_password"
              type="password"
              placeholder="Current password"
              value={values.current_password}
              onChange={handleChange}
              error={errors.current_password}
            />
          </div>
          <Input
            label="New Password"
            name="new_password"
            type="password"
            placeholder="At least 8 characters"
            value={values.new_password}
            onChange={handleChange}
            error={errors.new_password}
          />
          <Input
            label="Confirm New Password"
            name="new_password_confirm"
            type="password"
            placeholder="Repeat the new password"
            value={values.new_password_confirm}
            onChange={handleChange}
            error={errors.new_password_confirm}
          />
        </div>
      </div>

      <div className="profile-page__actions">
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Change Password"}
        </Button>
        {isSaved && (
          <p className="profile-page__success" role="status">
            Password changed
          </p>
        )}
      </div>
    </form>
  );
}

export default ChangePasswordForm;

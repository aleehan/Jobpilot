import { useState } from "react";
import { updateCompany } from "../../api/companies.js";
import Alert from "../../components/Alert/Alert.jsx";
import Button from "../../components/Button/Button.jsx";
import Input from "../../components/Input/Input.jsx";

/**
 * Форма владельца компании: описание и контакты.
 * onSaved(company) — сервер вернул обновлённую компанию; onCancel — закрыть без сохранения.
 */
function CompanyEditForm({ company, onSaved, onCancel }) {
  const [values, setValues] = useState({
    description: company.description,
    location: company.location,
    website: company.website,
    email: company.email,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleChange = (event) => {
    setValues({ ...values, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    const result = await updateCompany(company.id, values);
    setSaving(false);
    if (result.ok) {
      onSaved(result.data);
    } else {
      setErrors(result.errors);
    }
  };

  return (
    <form className="company-page__form" onSubmit={handleSubmit} noValidate>
      <Alert type="error" message={errors.form} />
      <Input
        label="About the company"
        name="description"
        type="textarea"
        value={values.description}
        onChange={handleChange}
        placeholder="What does the company do? Why is it a good place to work?"
        error={errors.description}
      />
      <Input
        label="Location"
        name="location"
        value={values.location}
        onChange={handleChange}
        placeholder="Almaty, Kazakhstan"
        error={errors.location}
      />
      <Input
        label="Website"
        name="website"
        type="url"
        value={values.website}
        onChange={handleChange}
        placeholder="https://example.com"
        error={errors.website}
      />
      <Input
        label="Contact email"
        name="email"
        type="email"
        value={values.email}
        onChange={handleChange}
        placeholder="hr@example.com"
        error={errors.email}
      />
      <div className="company-page__form-actions">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default CompanyEditForm;

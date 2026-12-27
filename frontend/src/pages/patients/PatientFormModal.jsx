import { useState } from "react";
import { Activity, Target, UsersRound } from "lucide-react";

import { CLINICAL_GOALS, PATHOLOGIES } from "../../clinical/options.js";
import { Button } from "../../components/clinical/Button";
import { goalLabel, pathologyLabel, sexLabel, sideLabel } from "../../i18n/clinicalValues.js";
import { Field, FormGroup, SelectInput, TextInput, withCurrentValue } from "./FormFields.jsx";
import { Modal } from "./Modal.jsx";
import { LIMITS, SEXES, SIDES, formFromPatient, patientPayload, validatePatientForm } from "./patientForm.js";

export function PatientFormModal({ t, patient, onSubmit, onClose }) {
  const copy = t.patientsPage.form;
  const [form, setForm] = useState(() => formFromPatient(patient));
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const errors = validatePatientForm(form, copy.validation);
  const visibleErrors = showErrors ? errors : {};
  const update = (field) => (value) => setForm((current) => ({ ...current, [field]: value }));

  const options = (values, label) => values.map((value) => ({ value, label: label(t, value) }));
  const pathologies = withCurrentValue(options(PATHOLOGIES, pathologyLabel), form.pathology, pathologyLabel(t, form.pathology));
  const goals = withCurrentValue(options(CLINICAL_GOALS, goalLabel), form.clinicalGoal, goalLabel(t, form.clinicalGoal));

  const submit = async (event) => {
    event.preventDefault();
    if (Object.keys(errors).length) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(patientPayload(form));
    } catch {
      setSaving(false);
    }
  };

  const fieldProps = (field) => ({ id: `patient-${field}`, value: form[field], onChange: update(field), error: visibleErrors[field] });

  return (
    <Modal labelledBy="patient-form-title" onClose={onClose} className="max-w-4xl">
      <form noValidate onSubmit={submit}>
        <div className="border-b border-line p-5">
          <p className="text-xs text-ink-3">{copy.eyebrow}</p>
          <h2 id="patient-form-title" className="text-lg font-semibold text-ink">
            {patient ? copy.editTitle : copy.addTitle}
          </h2>
          {patient ? null : <p className="mt-2 text-sm text-ink-3">{copy.codeAssigned}</p>}
          <p className="mt-1 text-xs text-ink-3">{copy.requiredHint}</p>
        </div>

        <div className="p-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <FormGroup title={copy.identity} icon={UsersRound} columns="sm:grid-cols-[1.6fr_0.8fr_1fr]">
              <Field id="patient-fullName" label={copy.fullName} required error={visibleErrors.fullName}>
                <TextInput {...fieldProps("fullName")} required autoComplete="off" />
              </Field>
              <Field id="patient-age" label={copy.age} required error={visibleErrors.age}>
                <TextInput {...fieldProps("age")} required type="number" min={LIMITS.age.min} max={LIMITS.age.max} step={1} placeholder={copy.agePlaceholder} />
              </Field>
              <Field id="patient-sex" label={copy.sex} required error={visibleErrors.sex}>
                <SelectInput {...fieldProps("sex")} required placeholder={copy.choose} options={options(SEXES, sexLabel)} />
              </Field>
            </FormGroup>

            <FormGroup title={copy.clinicalProfile} icon={Target} columns="sm:grid-cols-2">
              <Field id="patient-pathology" label={copy.pathology} required error={visibleErrors.pathology} className="sm:col-span-2">
                <SelectInput {...fieldProps("pathology")} required placeholder={copy.choose} options={pathologies} />
              </Field>
              <Field id="patient-clinicalGoal" label={copy.clinicalGoal}>
                <SelectInput {...fieldProps("clinicalGoal")} placeholder={copy.notSpecified} options={goals} />
              </Field>
              <Field id="patient-dominantSide" label={copy.dominantSide}>
                <SelectInput {...fieldProps("dominantSide")} placeholder={copy.notSpecified} options={options(SIDES, sideLabel)} />
              </Field>
            </FormGroup>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <FormGroup title={copy.bodyMeasurements} icon={Activity} columns="sm:grid-cols-2">
              <Field id="patient-heightCm" label={copy.height} error={visibleErrors.heightCm}>
                <TextInput {...fieldProps("heightCm")} type="number" min={LIMITS.heightCm.min} max={LIMITS.heightCm.max} step={1} placeholder={copy.heightPlaceholder} />
              </Field>
              <Field id="patient-weightKg" label={copy.weight} error={visibleErrors.weightKg}>
                <TextInput {...fieldProps("weightKg")} type="number" min={LIMITS.weightKg.min} max={LIMITS.weightKg.max} step={0.5} placeholder={copy.weightPlaceholder} />
              </Field>
            </FormGroup>

            <div className="rounded-xl bg-surface shadow-clinical p-4 text-sm font-semibold text-ink">
              <label htmlFor="patient-clinicalNotes">{copy.clinicalNotes}</label>
              <textarea
                id="patient-clinicalNotes"
                value={form.clinicalNotes}
                placeholder={copy.clinicalNotesPlaceholder}
                onChange={(event) => update("clinicalNotes")(event.target.value)}
                rows={3}
                className="field mt-2"
              />
            </div>
          </div>

          {showErrors && Object.keys(errors).length ? (
            <p role="alert" className="mt-4 rounded-lg bg-status-declining-bg px-4 py-3 text-sm font-medium text-status-declining">
              {copy.validation.fixErrors}
            </p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              {copy.cancel}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? copy.saving : copy.save}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

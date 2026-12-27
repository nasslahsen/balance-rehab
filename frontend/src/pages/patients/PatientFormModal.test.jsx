import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { translations } from "../../i18n/index.js";
import { PatientFormModal } from "./PatientFormModal.jsx";

const t = translations.en;
const copy = t.patientsPage.form;

describe("PatientFormModal", () => {
  it("shows what is missing instead of submitting an incomplete record", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PatientFormModal t={t} onSubmit={onSubmit} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText(new RegExp(copy.age)), "130");
    await user.click(screen.getByRole("button", { name: copy.save }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(copy.validation.fixErrors);
    expect(screen.getByText(copy.validation.fullNameRequired)).toBeInTheDocument();
    expect(screen.getByText("Enter a whole number between 1 and 120.")).toBeInTheDocument();
  });

  it("submits a trimmed payload with empty optional fields as null", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PatientFormModal t={t} onSubmit={onSubmit} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText(new RegExp(copy.fullName)), "  Amina Test ");
    await user.type(screen.getByLabelText(new RegExp(copy.age)), "67");
    await user.selectOptions(screen.getByLabelText(new RegExp(copy.sex)), "Female");
    await user.selectOptions(screen.getByLabelText(new RegExp(copy.pathology)), "Stroke");
    await user.click(screen.getByRole("button", { name: copy.save }));

    expect(onSubmit).toHaveBeenCalledWith({
      fullName: "Amina Test",
      age: 67,
      sex: "Female",
      pathology: "Stroke",
      clinicalGoal: null,
      dominantSide: null,
      heightCm: null,
      weightKg: null,
      clinicalNotes: null,
    });
  });
});

import { readPreference } from "../utils/preferences.js";

export const LANGUAGES = ["en", "fr"];

const modules = import.meta.glob("./locales/*/*.json", { eager: true, import: "default" });

export const translations = Object.fromEntries(
  LANGUAGES.map((language) => [
    language,
    Object.entries(modules)
      .filter(([path]) => path.startsWith(`./locales/${language}/`))
      .reduce((merged, [, messages]) => ({ ...merged, ...messages }), {}),
  ]),
);

export function initialLanguage() {
  const stored = readPreference("language", null);
  if (LANGUAGES.includes(stored)) return stored;
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  const match = preferred.map((code) => String(code).slice(0, 2).toLowerCase()).find((code) => LANGUAGES.includes(code));
  return match ?? "en";
}

export function interpolate(template, values = {}) {
  return String(template).replace(/\{(\w+)\}/g, (placeholder, name) => (name in values ? String(values[name]) : placeholder));
}

export function plural(t, forms, count, values = {}) {
  const category = new Intl.PluralRules(t.localeCode).select(count);
  return interpolate(forms[category] ?? forms.other, { count, ...values });
}

// Checks the locale files and their use in src/: same keys in every language, no key
// defined in two area files, every `t.key` reference defined, and no inline fallback text.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../src/", import.meta.url).pathname;
const localesDir = join(root, "i18n/locales");
const languages = readdirSync(localesDir);
const errors = [];

const merged = {};
for (const language of languages) {
  merged[language] = {};
  for (const file of readdirSync(join(localesDir, language))) {
    const messages = JSON.parse(readFileSync(join(localesDir, language, file), "utf8"));
    for (const key of Object.keys(messages)) {
      if (key in merged[language]) errors.push(`${language}: "${key}" is defined in more than one file (${file})`);
      merged[language][key] = messages[key];
    }
  }
}

const [reference, ...others] = languages;
for (const language of others) {
  for (const path of difference(keyPaths(merged[reference]), keyPaths(merged[language]))) errors.push(`${language}: missing "${path}"`);
  for (const path of difference(keyPaths(merged[language]), keyPaths(merged[reference]))) errors.push(`${reference}: missing "${path}"`);
}

for (const file of sourceFiles(root)) {
  const source = readFileSync(file, "utf8");
  const name = relative(root, file);
  for (const match of source.matchAll(/\bt\.([A-Za-z_]\w*)(?:\.([A-Za-z_]\w*))?/g)) {
    const [, key, child] = match;
    const value = merged[reference][key];
    if (value === undefined) errors.push(`${name}: t.${key} is not defined`);
    else if (child && typeof value === "object" && !(child in value)) errors.push(`${name}: t.${key}.${child} is not defined`);
  }
  for (const match of source.matchAll(/\bt\.[\w.]+\s*\?\?\s*["'`]/g)) {
    errors.push(`${name}: inline fallback text after "${match[0].replace(/\s*\?\?.*/, "")}"`);
  }
}

if (errors.length) {
  console.error([...new Set(errors)].join("\n"));
  console.error(`\n${new Set(errors).size} i18n problem(s).`);
  process.exit(1);
}
console.log(`i18n OK: ${keyPaths(merged[reference]).length} keys in ${languages.join(", ")}.`);

function keyPaths(object, prefix = "") {
  return Object.entries(object).flatMap(([key, value]) =>
    value && typeof value === "object" && !Array.isArray(value) ? keyPaths(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

function difference(left, right) {
  const other = new Set(right);
  return left.filter((item) => !other.has(item));
}

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(jsx?|mjs)$/.test(entry) ? [path] : [];
  });
}

export const DOSSIER_TABS = ["overview", "sessions", "rehabilitation", "reports"];

export function normalizeTab(tab) {
  return DOSSIER_TABS.includes(tab) ? tab : "overview";
}

export function findSession(sessions, id) {
  return sessions.find((session) => session.id === id) ?? null;
}

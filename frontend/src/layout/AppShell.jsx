import { BarChart3, ClipboardCheck, CloudOff, Gamepad2, Home, Info, Settings, UsersRound } from "lucide-react";

import balanceRehabLogo from "../assets/balancerehab-logo.png";
import { BROWSER_DEMO } from "../api/client.js";
import { PageHeader } from "../components/clinical/PageHeader";
import { PAGE_THEMES, PageContext, sectionStyle } from "./pageThemes.js";

const ICONS = {
  dashboard: Home,
  patients: UsersRound,
  balanceAssessment: ClipboardCheck,
  rehabGames: Gamepad2,
  progressAnalytics: BarChart3,
  about: Info,
  settings: Settings,
};

// The daily work, in the sidebar and the phone tab bar; the rest sits below it on desktop and
// behind the clinician button on phones.
const WORK_PAGES = ["dashboard", "patients", "balanceAssessment", "rehabGames", "progressAnalytics"];
const OTHER_PAGES = ["about", "settings"];

/**
 * `focused` hides all navigation while a recording or an exercise runs; those screens carry
 * their own way back. Pages listed in `ownHeader` draw their own PageHeader; the others get one
 * with the page title.
 */
export function AppShell({ activePage, onPageChange, t, clinician, connection, focused, ownHeader = [], children }) {
  // The page keeps the same place in the tree in both modes, so entering or leaving a focused
  // workflow never remounts it (a remount would drop a running recording).
  return (
    <PageContext.Provider value={activePage}>
      <div className="relative min-h-screen bg-canvas text-ink" style={sectionStyle(activePage)}>
        {focused ? null : (
          <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r border-ink/5 bg-surface px-3 pb-4 pt-6 lg:flex">
            <Brand t={t} />
            <nav className="mt-6 flex flex-1 flex-col" aria-label={t.mainNavigation}>
              <ul className="space-y-1">
                {WORK_PAGES.map((page) => (
                  <li key={page}>
                    <SideLink page={page} label={t[page]} active={activePage === page} onClick={() => onPageChange(page)} />
                  </li>
                ))}
              </ul>
              <ul className="mt-auto space-y-1 border-t border-line pt-3">
                {OTHER_PAGES.map((page) => (
                  <li key={page}>
                    <SideLink page={page} label={t[page]} active={activePage === page} onClick={() => onPageChange(page)} />
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-3 px-2 empty:hidden">
              <DemoChip t={t} connection={connection} />
            </div>
            <ClinicianButton t={t} clinician={clinician} onClick={() => onPageChange("settings")} />
          </aside>
        )}

        {focused ? null : (
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-surface/90 px-4 backdrop-blur-xl lg:hidden">
            <div className="flex items-center gap-2">
              <Logo className="h-9 w-9" />
              <span className="text-lg font-bold tracking-tight">{t.appName}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <DemoChip t={t} connection={connection} />
              <InitialsButton t={t} clinician={clinician} active={activePage === "settings"} onClick={() => onPageChange("settings")} />
            </div>
          </header>
        )}

        <main className={focused ? undefined : "lg:pl-60"}>
          <div className={focused ? undefined : "lg:min-h-screen"}>
            <ConnectionLostBar t={t} connection={connection} />
            <div className={focused ? undefined : "mx-auto max-w-[1360px] px-4 pb-28 pt-4 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6"}>
              {focused || ownHeader.includes(activePage) ? null : <PageHeader title={t[activePage]} />}
              {children}
            </div>
          </div>
        </main>

        {focused ? null : (
          <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur lg:hidden" aria-label={t.mainNavigation}>
            <ul className="grid grid-cols-5">
              {WORK_PAGES.map((page) => (
                <li key={page}>
                  <TabLink page={page} label={t.navShort[page]} fullLabel={t[page]} active={activePage === page} onClick={() => onPageChange(page)} />
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </PageContext.Provider>
  );
}

function Logo({ className }) {
  return <img src={balanceRehabLogo} alt="" className={`object-contain ${className}`} />;
}

function Brand({ t }) {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <Logo className="h-11 w-11" />
      <p className="text-xl font-bold tracking-tight">{t.appName}</p>
    </div>
  );
}

/** The icon of a section on a tile in the section's own colour. */
function SectionIcon({ page, size = 28 }) {
  const Icon = ICONS[page];
  return (
    <span className="grid shrink-0 place-items-center" style={{ width: size, height: size, borderRadius: size * 0.29, backgroundColor: PAGE_THEMES[page].fill, color: PAGE_THEMES[page].on }} aria-hidden>
      <Icon size={size * 0.58} />
    </span>
  );
}

function SideLink({ page, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm ${active ? "bg-action font-semibold text-on-action" : "font-medium text-ink-2 hover:bg-surface-muted hover:text-ink"}`}
    >
      <SectionIcon page={page} />
      {label}
    </button>
  );
}

function TabLink({ page, label, fullLabel, active, onClick }) {
  const Icon = ICONS[page];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={fullLabel}
      className={`flex h-16 w-full flex-col items-center justify-center gap-1 text-2xs font-semibold ${active ? "text-ink" : "text-ink-3"}`}
    >
      {active ? <SectionIcon page={page} size={30} /> : <Icon size={22} className="my-1" aria-hidden />}
      {label}
    </button>
  );
}

function initialsOf(name) {
  return name
    .replace(/^(dr\.?|pr\.?)\s+/i, "")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ClinicianButton({ t, clinician, onClick }) {
  return (
    <button type="button" onClick={onClick} title={t.settings} className="mt-3 flex w-full items-center gap-2.5 rounded-2xl px-2 py-2 text-left hover:bg-surface-muted">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white" aria-hidden>
        {initialsOf(clinician.name)}
      </span>
      <span className="min-w-0 leading-4">
        <span className="block text-[13px] font-medium leading-5 tracking-tight text-ink">{clinician.name}</span>
        <span className="block truncate text-xs text-ink-3">{clinician.role}</span>
      </span>
    </button>
  );
}

function InitialsButton({ t, clinician, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${clinician.name}, ${t.settings}`}
      aria-current={active ? "page" : undefined}
      className="grid h-9 w-9 place-items-center rounded-full bg-ink text-xs font-bold text-white"
    >
      {initialsOf(clinician.name)}
    </button>
  );
}

/** Quiet marker for the offline demo snapshot; the full explanation is its tooltip and accessible description. */
function DemoChip({ t, connection }) {
  if (connection !== "snapshot") return null;
  const explanation = BROWSER_DEMO ? t.demoWritableBody : t.offlineSnapshotBody;
  return (
    <span
      role="status"
      title={explanation}
      className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface-muted px-2 text-xs font-medium text-ink-2"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-ink-3" aria-hidden />
      <span>{t.demoModeChip}</span>
      <span className="sr-only">{explanation}</span>
    </span>
  );
}

function ConnectionLostBar({ t, connection }) {
  if (connection !== "disconnected") return null;
  return (
    <div role="status" className="flex items-center gap-2 border-b border-status-follow-up-line bg-status-follow-up-bg px-4 py-1.5 text-xs text-status-follow-up sm:px-6">
      <CloudOff size={14} className="shrink-0" aria-hidden />
      <p>
        <span className="font-semibold">{t.connectionLostTitle}</span> {t.connectionLostBody}
      </p>
    </div>
  );
}

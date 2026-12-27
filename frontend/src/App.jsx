import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { api, BROWSER_DEMO, OfflineError, probeHealth, setOfflineMode } from "./api/client.js";
import { rombergQuotients } from "./assessment/romberg.js";
import { visitBoardTrials } from "./assessment/visitTrials.js";
import { DataStatus } from "./components/DataStatus.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { NotificationProvider, useNotify } from "./components/Notifications.jsx";
import { protocolLabel } from "./i18n/clinicalValues.js";
import { formatDate, setFormatLocale } from "./i18n/format.js";
import { initialLanguage, translations } from "./i18n/index.js";
import { AppShell } from "./layout/AppShell.jsx";
import { useRoute } from "./routing.js";
import { readPreference, writePreference } from "./utils/preferences.js";

// Pages, and the PDF generator below, are loaded when first needed to keep the initial bundle small.
const lazyPage = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const AboutPage = lazyPage(() => import("./pages/About.jsx"), "AboutPage");
const BalanceAssessmentPage = lazyPage(() => import("./pages/BalanceAssessment.jsx"), "BalanceAssessmentPage");
const Dashboard = lazyPage(() => import("./pages/Dashboard.jsx"), "Dashboard");
const PatientsPage = lazyPage(() => import("./pages/Patients.jsx"), "PatientsPage");
const ProgressAnalyticsPage = lazyPage(() => import("./pages/ProgressAnalytics.jsx"), "ProgressAnalyticsPage");
const RehabilitationGamesPage = lazyPage(() => import("./pages/RehabilitationGames.jsx"), "RehabilitationGamesPage");
const ReportViewer = lazyPage(() => import("./report/ReportViewer.jsx"), "ReportViewer");
const SettingsPage = lazyPage(() => import("./pages/Settings.jsx"), "SettingsPage");

const PAGES = ["dashboard", "patients", "balanceAssessment", "rehabGames", "progressAnalytics", "about", "settings"];
const DATA_PAGES = new Set(["dashboard", "patients", "balanceAssessment", "rehabGames", "progressAnalytics"]);
const OWN_HEADER = ["dashboard", "patients", "balanceAssessment", "rehabGames", "progressAnalytics", "settings", "about"];
const HEALTH_POLL_MS = 15_000;
const REVOKE_AFTER_MS = 60_000;

/** A saved session with its sway samples, which the session list does not carry. */
const loadSession = async (id) => (await api.sessionReportData(id)).session;

export default function App() {
  const [language, setLanguage] = useState(initialLanguage);
  const t = translations[language];
  setFormatLocale(t.localeCode);

  return (
    <NotificationProvider closeLabel={t.close}>
      <ClinicWorkspace language={language} onLanguageChange={setLanguage} t={t} />
    </NotificationProvider>
  );
}

function ClinicWorkspace({ language, onLanguageChange, t }) {
  const notify = useNotify();
  const { route, navigate, goBack } = useRoute(PAGES);
  const activePage = route.page;
  const setActivePage = navigate;
  const [connection, setConnection] = useState("checking");
  const [health, setHealth] = useState(null);
  const [data, setData] = useState({ patients: [], sessions: [], reports: [], rehabSessions: [], dashboard: null, loaded: false });
  const [loadFailed, setLoadFailed] = useState(false);
  const [clinicianProfile, setClinicianProfile] = useState(() => readPreference("clinician", { name: "", role: "" }));
  const [webcamMirrored, setWebcamMirrored] = useState(() => readPreference("webcamMirrored", true));
  const [assessmentRequest, setAssessmentRequest] = useState(null);
  const [rehabPatientId, setRehabPatientId] = useState(null);
  const [patientAddRequest, setPatientAddRequest] = useState(0);
  const [report, setReport] = useState(null);
  const [workflowFocus, setWorkflowFocus] = useState(false);

  const clinician = useMemo(
    () => ({ name: clinicianProfile.name || t.defaultClinicianName, role: clinicianProfile.role || t.clinicianRole }),
    [clinicianProfile, t],
  );
  // The published demo keeps changes in the page until it is reloaded; a clinic without its server is read-only.
  const canWrite = connection === "online" || (connection === "snapshot" && BROWSER_DEMO);

  const reportError = useCallback(
    (error) => notify(error instanceof OfflineError ? t.errorBackendOffline : t.errorSaveFailed, "error"),
    [notify, t],
  );

  const loadData = useCallback(async () => {
    const [patients, sessions, reports, rehabSessions, dashboard] = await Promise.all([
      api.patients(),
      api.sessions(),
      api.reports(),
      api.rehabSessions(),
      api.dashboard(),
    ]);
    setData({ patients, sessions, reports, rehabSessions, dashboard, loaded: true });
    setLoadFailed(false);
  }, []);

  const loadDataOrReport = useCallback(() => loadData().catch(() => setLoadFailed(true)), [loadData]);

  const refreshDashboard = useCallback(async () => {
    const dashboard = await api.dashboard();
    setData((current) => ({ ...current, dashboard }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let state = "checking";

    async function checkConnection() {
      const status = await probeHealth();
      if (cancelled) return;
      setHealth(status);
      if (status && state !== "online") {
        const wasDisconnected = state !== "checking";
        state = "online";
        setOfflineMode(false);
        setConnection("online");
        await loadDataOrReport();
        if (wasDisconnected) notify(t.backendReconnected);
      } else if (!status && state === "checking") {
        state = "snapshot";
        setOfflineMode(true);
        setConnection("snapshot");
        await loadDataOrReport();
      } else if (!status && state === "online") {
        state = "disconnected";
        setConnection("disconnected");
      }
    }

    checkConnection();
    const timer = window.setInterval(checkConnection, HEALTH_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // The connection monitor runs once for the lifetime of the app.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeLanguage = (next) => {
    writePreference("language", next);
    onLanguageChange(next);
  };

  const saveClinicianProfile = (profile) => {
    writePreference("clinician", profile);
    setClinicianProfile(profile);
    notify(t.clinicianProfileSaved);
  };

  const changeWebcamMirrored = (mirrored) => {
    writePreference("webcamMirrored", mirrored);
    setWebcamMirrored(mirrored);
  };

  const openPatient = (patientId, tab = "overview") => navigate(patientPath(patientId, tab));

  const startAssessment = (patientId, protocol) => {
    setAssessmentRequest(patientId == null ? null : { patientId, protocol });
    setActivePage("balanceAssessment");
  };

  const startRehabilitation = (patientId) => {
    setRehabPatientId(patientId);
    setActivePage("rehabGames");
  };

  const addPatient = async (patient) => {
    const created = await api.createPatient(patient);
    setData((current) => ({ ...current, patients: [created, ...current.patients] }));
    refreshDashboard().catch(() => {});
    return created;
  };

  const updatePatient = async (id, patient) => {
    const updated = await api.updatePatient(id, patient);
    setData((current) => ({ ...current, patients: current.patients.map((item) => (item.id === id ? updated : item)) }));
    return updated;
  };

  const deletePatient = async (id) => {
    await api.deletePatient(id);
    setData((current) => ({
      ...current,
      patients: current.patients.filter((patient) => patient.id !== id),
      sessions: current.sessions.filter((session) => session.patientId !== id),
      reports: current.reports.filter((report) => report.patientId !== id),
      rehabSessions: current.rehabSessions.filter((session) => session.patientId !== id),
    }));
    refreshDashboard().catch(() => {});
  };

  const saveSession = async (session) => {
    const saved = await api.createSession(session);
    const patients = await api.patients();
    setData((current) => ({ ...current, patients, sessions: [saved, ...current.sessions] }));
    refreshDashboard().catch(() => {});
    return saved;
  };

  const saveRehabSession = async (session) => {
    const saved = await api.createRehabSession(session);
    setData((current) => ({ ...current, rehabSessions: [saved, ...current.rehabSessions] }));
    return saved;
  };

  /** The visit's trials for the report, with their sway samples, which the session list does not carry. */
  const loadVisitTrials = async (session) => {
    const trials = visitBoardTrials(session, data.sessions);
    if (!trials) return null;
    const loaded = Object.entries(trials).map(async ([protocol, trial]) => [protocol, trial === session ? session : (await api.sessionReportData(trial.id)).session]);
    return Object.fromEntries(await Promise.all(loaded));
  };

  const closeReport = useCallback(() => setReport(null), []);

  /** Builds the PDF of a session and shows it; it is saved from there. */
  const openReport = async ({ patient, session }) => {
    let reportPatient = patient;
    let reportSession = session;
    if (Number.isInteger(session.id)) {
      ({ patient: reportPatient, session: reportSession } = await api.sessionReportData(session.id));
    }
    const { buildSessionReport } = await import("./report/index.js");
    const file = await buildSessionReport({
      patient: reportPatient,
      session: reportSession,
      romberg: rombergQuotients(reportSession, data.sessions),
      visitTrials: await loadVisitTrials(reportSession),
      history: data.sessions.filter((item) => item.patientId === reportSession.patientId),
      clinician,
      t,
    });
    const subtitle = [reportPatient.fullName, protocolLabel(t, reportSession), formatDate(reportSession.createdAt ?? new Date())].join(" · ");
    setReport({ ...file, subtitle, sessionId: session.id });
  };

  const saveReport = async () => {
    const url = URL.createObjectURL(report.blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: report.fileName });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
    if (canWrite && Number.isInteger(report.sessionId)) {
      const saved = await api.createReport({ sessionId: report.sessionId, language });
      setData((current) => ({ ...current, reports: [saved, ...current.reports] }));
    }
  };

  const reloadDemoData = async () => {
    await api.seedDemoData(true);
    await loadData();
    notify(t.demoDataReloaded);
  };

  const guard = (action) => async (...args) => {
    try {
      return await action(...args);
    } catch (error) {
      reportError(error);
      throw error;
    }
  };

  const pageProps = { t, canWrite };

  const pages = {
    dashboard: () => (
      <Dashboard
        {...pageProps}
        dashboard={data.dashboard}
        patients={data.patients}
        sessions={data.sessions}
        rehabSessions={data.rehabSessions}
        onStartAssessment={startAssessment}
        onOpenPatient={openPatient}
        onOpenPatients={(status) => navigate(`patients?status=${encodeURIComponent(status)}`)}
        onAddPatient={() => {
          setPatientAddRequest((count) => count + 1);
          setActivePage("patients");
        }}
        onLoadDemoData={guard(reloadDemoData)}
        clinician={clinician}
      />
    ),
    patients: () => (
      <PatientsPage
        {...pageProps}
        patients={data.patients}
        sessions={data.sessions}
        rehabSessions={data.rehabSessions}
        reports={data.reports}
        onAddPatient={guard(addPatient)}
        onUpdatePatient={guard(updatePatient)}
        onDeletePatient={guard(deletePatient)}
        onStartAssessment={startAssessment}
        onStartRehabGame={startRehabilitation}
        onOpenReport={guard(openReport)}
        addRequest={patientAddRequest}
        onAddRequestHandled={() => setPatientAddRequest(0)}
        patientId={route.segments[0] ? Number(route.segments[0]) : null}
        tab={route.segments[1] ?? "overview"}
        onOpenPatient={(patientId) => navigate(patientPath(patientId))}
        onTabChange={(patientId, tab) => navigate(patientPath(patientId, tab), { replace: true })}
        listQuery={route.query}
        onListQueryChange={(query) => navigate(listPath(query), { replace: true })}
        onOpenProgress={(patientId) => navigate(`progressAnalytics/${patientId}`)}
        onBackToList={() => goBack("patients")}
        onPatientDeleted={() => navigate("patients", { replace: true })}
      />
    ),
    balanceAssessment: () => (
      <BalanceAssessmentPage
        {...pageProps}
        patients={data.patients}
        sessions={data.sessions}
        step={route.segments[0]}
        onStepChange={(step, options) => navigate(step === "setup" ? "balanceAssessment" : `balanceAssessment/${step}`, options)}
        onBackToSetup={() => goBack("balanceAssessment")}
        rehabSessions={data.rehabSessions}
        reports={data.reports}
        request={assessmentRequest}
        onRequestHandled={() => setAssessmentRequest(null)}
        onWorkflowFocusChange={setWorkflowFocus}
        webcamMirrored={webcamMirrored}
        onSaveSession={guard(saveSession)}
        onOpenReport={guard(openReport)}
        onOpenPatient={openPatient}
        onStartRehabGame={startRehabilitation}
      />
    ),
    rehabGames: () => (
      <RehabilitationGamesPage
        {...pageProps}
        patients={data.patients}
        sessions={data.sessions}
        rehabilitationSessions={data.rehabSessions}
        stage={route.segments[0]}
        onStageChange={(stage, options) => navigate(stage === "patient" ? "rehabGames" : `rehabGames/${stage}`, options)}
        onBackTo={goBack}
        preselectedPatientId={rehabPatientId}
        onClearPreselectedPatient={() => setRehabPatientId(null)}
        onWorkflowFocusChange={setWorkflowFocus}
        reports={data.reports}
        onOpenPatient={openPatient}
        onStartAssessment={startAssessment}
        onOpenReport={guard(openReport)}
        onOpenPatientRehabilitation={(patientId) => openPatient(patientId, "rehabilitation")}
        onSaveRehabilitationSession={guard(saveRehabSession)}
      />
    ),
    progressAnalytics: () => (
      <ProgressAnalyticsPage
        {...pageProps}
        patients={data.patients}
        sessions={data.sessions}
        patientId={route.segments[0] ? Number(route.segments[0]) : null}
        onSelectPatient={(patientId) => navigate(`progressAnalytics/${patientId}`, { replace: true })}
        onOpenRecord={(patientId) => openPatient(patientId)}
        onLoadSession={loadSession}
        onOpenReport={guard(openReport)}
      />
    ),
    about: () => <AboutPage t={t} />,
    settings: () => (
      <SettingsPage
        t={t}
        canWrite={connection === "online"}
        language={language}
        onLanguageChange={changeLanguage}
        clinicianProfile={clinicianProfile}
        clinician={clinician}
        onSaveClinicianProfile={saveClinicianProfile}
        webcamMirrored={webcamMirrored}
        onWebcamMirroredChange={changeWebcamMirrored}
        connection={connection}
        health={health}
        onReloadDemoData={guard(reloadDemoData)}
        onOpenAbout={() => navigate("about")}
      />
    ),
  };

  return (
    <AppShell
      activePage={activePage}
      onPageChange={setActivePage}
      t={t}
      clinician={clinician}
      connection={connection}
      focused={workflowFocus && (activePage === "balanceAssessment" || activePage === "rehabGames")}
      ownHeader={OWN_HEADER}
    >
      <ErrorBoundary t={t} resetKey={activePage} onReset={() => setActivePage("dashboard")}>
        {DATA_PAGES.has(activePage) && !data.loaded ? (
          <DataStatus
            t={t}
            failed={loadFailed}
            onRetry={() => {
              setLoadFailed(false);
              loadDataOrReport();
            }}
          />
        ) : (
          <Suspense fallback={<DataStatus t={t} />}>{pages[activePage]()}</Suspense>
        )}
      </ErrorBoundary>
      {report ? (
        <Suspense fallback={null}>
          <ReportViewer t={t} report={report} onDownload={() => guard(saveReport)().catch(() => {})} onClose={closeReport} />
        </Suspense>
      ) : null}
    </AppShell>
  );
}

function patientPath(patientId, tab = "overview") {
  return tab === "overview" ? `patients/${patientId}` : `patients/${patientId}/${tab}`;
}

/** The patients list keeps its filter, search and sort in the URL so Back returns to the same view. */
function listPath({ status, q, sort } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  if (sort && sort !== "recent") params.set("sort", sort);
  const search = params.toString();
  return search ? `patients?${search}` : "patients";
}

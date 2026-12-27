import { useEffect, useState } from "react";
import { BrainCircuit, Camera, Database, Globe2, Info, PlugZap, RotateCcw, Server, Usb, Wifi } from "lucide-react";

import { api, ApiError } from "../api/client.js";
import { Button } from "../components/clinical/Button";
import { ClinicalCard } from "../components/clinical/ClinicalCard";
import { PageHeader } from "../components/clinical/PageHeader";
import { round } from "../assessment/metrics.js";
import { TOKENS } from "../clinical/palette.js";
import { StatusBadge } from "../components/clinical/StatusBadge";
import { useNotify } from "../components/Notifications.jsx";
import { formatDateTime, formatNumber } from "../i18n/format.js";
import { interpolate, LANGUAGES } from "../i18n/index.js";
import { readPreference, writePreference } from "../utils/preferences.js";

const ESP32_POLL_MS = 1500;
const ESP32_LIVE_POLL_MS = 400;
const WIFI_SCHEME = "mqtt://";
const DEFAULT_BROKER = "broker.emqx.io:1883";
const DEFAULT_BOARD_ID = "balance-wokwi";
const BOARD_ID_PATTERN = /^[A-Za-z0-9_-]{3,40}$/;
/** How far the tilt dot travels on the drawing per centimetre of tilt, and where it stops. */
const TILT_PIXELS_PER_CM = 7;
const TILT_LIMIT_PIXELS = 34;
const DIRECTIONAL_SENSORS = ["front", "rear", "left", "right"];
const CORNER_SENSORS = ["front_left", "front_right", "rear_left", "rear_right"];

/**
 * Setting up the workstation: who signs the reports, the interface language and camera view,
 * the balance board connection, and the state of the server and its data.
 */
export function SettingsPage({
  t,
  canWrite,
  language,
  onLanguageChange,
  clinicianProfile,
  clinician,
  onSaveClinicianProfile,
  webcamMirrored,
  onWebcamMirroredChange,
  connection,
  health,
  onReloadDemoData,
  onOpenAbout,
}) {
  return (
    <>
      <PageHeader title={t.settings} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <ClinicalCard className="p-5">
            <h2 className="text-lg font-bold tracking-tight text-ink">{t.clinicianProfile}</h2>
            <p className="mt-0.5 text-xs text-ink-3">{t.clinicianProfileDesc}</p>
            <ClinicianProfileForm t={t} profile={clinicianProfile} placeholder={clinician} onSave={onSaveClinicianProfile} />
          </ClinicalCard>

          <ClinicalCard className="p-5">
            <h2 className="text-lg font-bold tracking-tight text-ink">{t.general}</h2>
            <div className="mt-2">
              <SettingRow icon={Globe2} title={t.language}>
                <SegmentedControl options={LANGUAGES.map((code) => ({ value: code, label: t.languageNames[code] }))} active={language} onChange={onLanguageChange} label={t.language} />
              </SettingRow>
              <SettingRow icon={Camera} title={t.webcamView} description={t.webcamViewDesc}>
                <SegmentedControl
                  options={[
                    { value: true, label: t.webcamViewMirrored },
                    { value: false, label: t.webcamViewOriginal },
                  ]}
                  active={webcamMirrored}
                  onChange={onWebcamMirroredChange}
                  label={t.webcamView}
                />
              </SettingRow>
            </div>
          </ClinicalCard>

          <ClinicalCard className="p-5">
            <h2 className="text-lg font-bold tracking-tight text-ink">{t.serverAndData}</h2>
            <div className="mt-2">
              <SettingRow icon={Server} title={t.apiStatus}>
                <StatusBadge tone={connection === "online" ? "connected" : connection === "snapshot" ? "neutral" : "warning"}>{t.connectionStates[connection]}</StatusBadge>
              </SettingRow>
              <SettingRow icon={Database} title={t.databaseStatus}>
                <StatusBadge tone={health?.database === "active" ? "connected" : connection === "snapshot" ? "neutral" : "warning"}>
                  {health?.database === "active" ? t.available : t.unavailable}
                </StatusBadge>
              </SettingRow>
              <ReloadDemoData t={t} canWrite={canWrite} onReload={onReloadDemoData} />
            </div>
          </ClinicalCard>
        </div>

        <div className="space-y-6">
          <Esp32Card t={t} canWrite={canWrite} />
          <InstabilityModelCard t={t} canWrite={canWrite} />
        </div>
      </div>
      <button type="button" onClick={onOpenAbout} className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink hover:underline lg:hidden">
        <Info size={16} aria-hidden /> {t.about}
      </button>
    </>
  );
}

function ClinicianProfileForm({ t, profile, placeholder, onSave }) {
  const [draft, setDraft] = useState(profile);
  const changed = draft.name !== profile.name || draft.role !== profile.role;

  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ name: draft.name.trim(), role: draft.role.trim() });
      }}
    >
      <TextField label={t.clinicianNameLabel} value={draft.name} placeholder={placeholder.name} onChange={(name) => setDraft({ ...draft, name })} width="min-w-0 flex-1 basis-48" />
      <TextField label={t.clinicianRoleLabel} value={draft.role} placeholder={placeholder.role} onChange={(role) => setDraft({ ...draft, role })} width="min-w-0 flex-1 basis-40" />
      <Button type="submit" disabled={!changed}>
        {t.save}
      </Button>
    </form>
  );
}

function ReloadDemoData({ t, canWrite, onReload }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    setBusy(true);
    try {
      await onReload();
      setConfirming(false);
    } catch {
      // The failure has already been reported to the user.
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingRow icon={RotateCcw} title={t.resetDemoData} description={t.resetDemoDataDesc}>
      {confirming ? (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
            {t.cancel}
          </Button>
          <Button variant="danger" onClick={reload} disabled={busy}>
            {busy ? t.resetInProgress : t.confirmReset}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setConfirming(true)} disabled={!canWrite}>
          {t.resetData}
        </Button>
      )}
    </SettingRow>
  );
}

function InstabilityModelCard({ t, canWrite }) {
  const notify = useNotify();
  const [status, setStatus] = useState(null);
  const [training, setTraining] = useState(false);

  useEffect(() => {
    api.fallRiskStatus().then(setStatus).catch(() => setStatus({ trained: false }));
  }, []);

  const train = async () => {
    setTraining(true);
    try {
      setStatus(await api.trainFallRiskModel());
      notify(t.modelTrained);
    } catch (error) {
      notify(error instanceof ApiError && error.status === 422 ? t.modelNotEnoughData : t.errorBackendOffline, "error");
    } finally {
      setTraining(false);
    }
  };

  const importances = status?.feature_importances?.slice(0, 5) ?? [];
  const maxImportance = importances[0]?.importance ?? 1;

  return (
    <ClinicalCard className="p-5">
      <h2 className="text-lg font-bold tracking-tight text-ink">{t.modelTitle}</h2>
      <p className="mt-0.5 text-xs text-ink-3">{t.modelDesc}</p>
      <div className="mt-4 space-y-4">
        <div className="space-y-3 text-sm leading-6 text-ink-3">
          <p>{t.modelExplanation}</p>
          <p className="rounded-lg border border-status-follow-up-line bg-status-follow-up-bg px-3 py-2 text-status-follow-up">{t.modelCaveat}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <StatusBadge tone={status?.trained ? "connected" : "neutral"}>{status?.trained ? t.trained : t.notTrained}</StatusBadge>
            {status?.trained ? <span>{interpolate(t.modelTrainedAt, { date: formatDateTime(status.trained_at) })}</span> : null}
            <Button onClick={train} disabled={!canWrite || training}>
              <BrainCircuit size={16} /> {training ? t.trainingModel : t.trainModel}
            </Button>
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface-muted p-4">
          {status?.trained ? (
            <>
              <dl className="grid grid-cols-3 gap-3 text-center">
                <Stat label={t.modelSessionsUsed} value={status.sessions_used} />
                <Stat label={t.modelSessionsExcluded} value={status.sessions_excluded} />
                <Stat label={interpolate(t.modelBelowThreshold, { threshold: status.label_threshold })} value={`${formatNumber(status.positive_rate * 100, 0)} %`} />
              </dl>
              <p className="mt-4 text-xs font-semibold text-ink-3">{t.modelTopFeatures}</p>
              <ul className="mt-2 space-y-2">
                {importances.map((item) => (
                  <li key={item.feature} className="text-xs">
                    <div className="flex justify-between font-semibold text-ink">
                      <span>{t.modelFeatures[item.feature]}</span>
                      <span className="tabular-nums">{formatNumber(item.importance, 2)}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-surface">
                      <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(item.importance / maxImportance) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-ink-3">{canWrite ? t.modelNotTrainedHint : t.modelOfflineHint}</p>
          )}
        </div>
      </div>
    </ClinicalCard>
  );
}

function Esp32Card({ t, canWrite }) {
  const notify = useNotify();
  const [status, setStatus] = useState(null);
  const [ports, setPorts] = useState([]);
  const [scanned, setScanned] = useState(false);
  const [port, setPort] = useState(() => readPreference("esp32Port", ""));
  const [baudRate, setBaudRate] = useState(() => readPreference("esp32BaudRate", 115200));
  const [preferredLink, setPreferredLink] = useState(() => readPreference("esp32Link", "usb"));
  const [boardId, setBoardId] = useState(() => readPreference("esp32BoardId", DEFAULT_BOARD_ID));
  const [broker, setBroker] = useState(() => readPreference("esp32Broker", DEFAULT_BROKER));
  const [busy, setBusy] = useState(false);

  const connected = Boolean(status?.connected);
  // Over Wi-Fi the app can be listening before the board is switched on.
  const waiting = !connected && status?.status === "waiting";
  const open = connected || waiting;
  const link = open ? (status.port?.startsWith(WIFI_SCHEME) ? "wifi" : "usb") : preferredLink;
  const wifi = link === "wifi";

  useEffect(() => {
    if (!canWrite) return undefined;
    const refresh = () => api.esp32Status().then(setStatus).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, connected ? ESP32_LIVE_POLL_MS : ESP32_POLL_MS);
    return () => window.clearInterval(timer);
  }, [canWrite, connected]);

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notify(error instanceof ApiError ? (wifi ? t.esp32WifiFailed : t.esp32ActionFailed) : t.errorBackendOffline, "error");
    } finally {
      setBusy(false);
    }
  };

  const scan = () =>
    run(async () => {
      const response = await api.esp32Ports();
      setPorts(response.ports);
      setScanned(true);
      if (!port && response.ports.length) setPort(response.ports[0].device);
    });

  const chooseLink = (value) => {
    setPreferredLink(value);
    writePreference("esp32Link", value);
  };

  const connect = () =>
    run(async () => {
      if (wifi) {
        writePreference("esp32BoardId", boardId.trim());
        writePreference("esp32Broker", broker.trim());
        setStatus(await api.esp32Connect({ port: `${WIFI_SCHEME}${broker.trim()}/${boardId.trim()}` }));
        return;
      }
      writePreference("esp32Port", port);
      writePreference("esp32BaudRate", Number(baudRate));
      setStatus(await api.esp32Connect({ port, baudRate: Number(baudRate) }));
    });

  const canConnect = wifi ? BOARD_ID_PATTERN.test(boardId.trim()) && Boolean(broker.trim()) : Boolean(port);
  // The board has front, rear, left and right sensors; the corner layout only shows for a connected older board.
  const reportsCorners = connected && Boolean(status?.latest_packet) && CORNER_SENSORS.every((key) => key in (status.sensor_health ?? {}));
  const sensorKeys = reportsCorners ? CORNER_SENSORS : DIRECTIONAL_SENSORS;

  const hint = () => {
    if (!canWrite) return t.esp32NeedsServer;
    if (status?.error) return wifi ? t.esp32WifiFailed : t.esp32ConnectionError;
    if (waiting) return t.esp32WifiWaiting;
    if (connected) return wifi ? t.esp32WifiReady : t.esp32UsbReady;
    if (wifi) return t.esp32WifiHint;
    return scanned && !ports.length ? t.noPortsFound : t.awaitingBoardData;
  };

  return (
    <ClinicalCard className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight text-ink">{t.boardConnection}</h2>
        <StatusBadge tone={connected ? "connected" : waiting ? "warning" : "neutral"}>{connected ? t.connected : waiting ? t.waitingForBoard : t.notConnected}</StatusBadge>
      </div>
      <div className="mt-3 flex">
        <SegmentedControl
          options={[
            { value: "usb", label: <LinkLabel icon={Usb}>{t.boardLinkUsb}</LinkLabel> },
            { value: "wifi", label: <LinkLabel icon={Wifi}>{t.boardLinkWifi}</LinkLabel> },
          ]}
          active={link}
          onChange={chooseLink}
          disabled={open || busy}
          label={t.boardConnection}
        />
      </div>
      <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          {wifi ? (
            <div className="flex flex-wrap items-end gap-3">
              <TextField label={t.boardId} value={boardId} onChange={setBoardId} disabled={open} width="min-w-0 flex-1 basis-40" />
              <TextField label={t.mqttBroker} value={broker} onChange={setBroker} disabled={open} width="min-w-0 flex-1 basis-44" />
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-0 flex-1 basis-48">
                <span className="field-label">{t.comPort}</span>
                <select value={port} onChange={(event) => setPort(event.target.value)} className="field mt-1 sm:h-9">
                  <option value="">{t.selectPort}</option>
                  {port && !ports.some((item) => item.device === port) ? <option value={port}>{port}</option> : null}
                  {ports.map((item) => (
                    <option key={item.device} value={item.device}>
                      {item.device} · {item.description}
                    </option>
                  ))}
                </select>
              </label>
              <TextField label={t.baudRate} value={String(baudRate)} onChange={setBaudRate} width="w-28" />
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {wifi ? null : (
              <Button variant="secondary" onClick={scan} disabled={!canWrite || busy}>
                <Usb size={16} aria-hidden /> {t.scanPorts}
              </Button>
            )}
            {open ? (
              <Button variant="secondary" onClick={() => run(async () => setStatus(await api.esp32Disconnect()))} disabled={busy}>
                {t.disconnect}
              </Button>
            ) : (
              <Button onClick={connect} disabled={!canWrite || !canConnect || busy}>
                <PlugZap size={16} aria-hidden /> {t.connect}
              </Button>
            )}
            <Button variant="secondary" onClick={() => run(async () => setStatus(await api.esp32Calibrate()))} disabled={!connected || busy}>
              {status?.calibration?.active ? t.calibrating : t.startCalibration}
            </Button>
            <Button variant="secondary" onClick={() => run(async () => setStatus(await api.esp32Zero()))} disabled={!connected || !status?.latest_packet || busy}>
              {t.zeroBaseline}
            </Button>
          </div>
          <p className="mt-4 text-sm text-ink-3">
            {hint()}
          </p>
        </div>
        <BoardDiagram t={t} sensorKeys={sensorKeys} packet={connected ? status.latest_packet : null} zeroed={Object.keys(status?.baseline ?? {}).length > 0} />
      </div>
    </ClinicalCard>
  );
}

function LinkLabel({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <Icon size={15} aria-hidden /> {children}
    </span>
  );
}

/** Where the tilt dot sits, kept inside the dashed circle. */
function tiltTransform(ml, ap) {
  const reach = Math.hypot(ml, ap) * TILT_PIXELS_PER_CM;
  const scale = reach > TILT_LIMIT_PIXELS ? (TILT_PIXELS_PER_CM * TILT_LIMIT_PIXELS) / reach : TILT_PIXELS_PER_CM;
  return `translate(${round(ml * scale, 1)}px, ${round(-ap * scale, 1)}px)`;
}

/**
 * The board from above with its four sensors, each coloured by its last reported health and
 * showing its distance to the floor in cm. Once the baseline is zeroed, a dot leans with the board.
 */
function BoardDiagram({ t, sensorKeys, packet, zeroed }) {
  const health = packet?.quality ?? null;
  const showTilt = zeroed && packet?.anterior_posterior_sway != null;
  const corners = sensorKeys === CORNER_SENSORS;
  const positions = corners
    ? { front_left: [68, 66], front_right: [152, 66], rear_left: [68, 146], rear_right: [152, 146] }
    : { front: [110, 48], rear: [110, 176], left: [50, 108], right: [170, 108] };
  // Front and rear are labelled outside the plate, which keeps its centre free for the tilt dot.
  const labelY = { front: 17, rear: 217 };
  const tone = (key) => (!health ? TOKENS.noDataFill : health[key] === "ok" ? TOKENS.improvingFill : TOKENS.followUpFill);
  return (
    <svg viewBox="0 0 220 224" className="mx-auto w-full max-w-[200px]" role="img" aria-label={t.latestPacket}>
      <circle cx="110" cy="112" r="88" fill={TOKENS.surfaceMuted} stroke={TOKENS.lineStrong} />
      <circle cx="110" cy="112" r={TILT_LIMIT_PIXELS} fill="none" stroke={TOKENS.line} strokeDasharray="4 4" />
      {sensorKeys.map((key) => {
        const [x, y] = positions[key];
        const value = packet?.raw?.[key] != null ? formatNumber(packet.raw[key], 1) : null;
        const outside = labelY[key];
        return (
          <g key={key}>
            <circle cx={x} cy={y} r="11" fill={tone(key)} stroke={TOKENS.surface} strokeWidth="3" />
            <text x={x} y={outside ?? y + 24} textAnchor="middle" fontSize="11.5" fill={TOKENS.ink3}>
              {t.sensorNames[key]}
              {value ? (
                <tspan x={outside ? undefined : x} dx={outside ? 5 : undefined} dy={outside ? undefined : 13} fontWeight="700" fill={TOKENS.ink}>
                  {value}
                </tspan>
              ) : null}
            </text>
            <title>{`${t.sensorNames[key]}: ${health ? (health[key] === "ok" ? t.sensorOk : t.sensorWarning) : t.notConnected}`}</title>
          </g>
        );
      })}
      {/* The side it leans to is closer to the floor, so its distance is shorter; AP is positive to the front, ML to the right. */}
      {showTilt ? (
        <circle
          data-testid="tilt-dot"
          cx="110"
          cy="112"
          r="9"
          fill={TOKENS.accent}
          stroke={TOKENS.surface}
          strokeWidth="2.5"
          style={{ transform: tiltTransform(packet.medial_lateral_sway, packet.anterior_posterior_sway), transition: "transform 350ms ease-out" }}
        />
      ) : null}
    </svg>
  );
}

function SettingRow({ icon, title, description, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-soft py-3 first:border-t-0">
      <div className="flex min-w-0 items-start gap-3">
        <SettingIcon icon={icon} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{title}</p>
          {description ? <p className="mt-0.5 max-w-md text-xs leading-5 text-ink-3">{description}</p> : null}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SettingIcon({ icon: Icon }) {
  return (
    <Icon size={18} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
  );
}

function SegmentedControl({ options, active, onChange, label, disabled = false }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === active}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function TextField({ label, value, placeholder, onChange, disabled = false, width = "w-48" }) {
  return (
    <label className={width}>
      <span className="field-label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="field mt-1"
      />
    </label>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-3">{label}</dt>
      <dd className="mt-1 text-xl font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  );
}

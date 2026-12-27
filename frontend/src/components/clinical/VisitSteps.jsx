import { Check, ClipboardCheck, FileText, Gamepad2 } from "lucide-react";

import { protocolLabel } from "../../i18n/clinicalValues.js";
import { formatNumber } from "../../i18n/format.js";
import { interpolate, plural } from "../../i18n/index.js";
import { PAGE_THEMES } from "../../layout/pageThemes.js";
import { Button } from "./Button";
import { ClinicalCard } from "./ClinicalCard";

/**
 * Today's visit in the order it is worked through: assess, train, report. The same card follows the
 * patient from the record to the end of a trial and of an exercise, so the next step is always the
 * one tile in full colour. `plan` comes from clinical/visitPlan.js.
 */
export function VisitSteps({ t, plan, note, onAssess, onTrain, onReport }) {
  const copy = t.visitSteps;
  const recordable = plan.nextProtocol;
  return (
    <ClinicalCard className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-bold tracking-tight text-ink">{copy.title}</h2>
        {note ? <p className="text-sm text-ink-3">{note}</p> : null}
      </div>
      <ol className="mt-4 grid gap-3 lg:grid-cols-3 lg:gap-4">
        <Step
          number={1}
          theme={PAGE_THEMES.balanceAssessment}
          done={plan.assessed}
          current={plan.next === "assess"}
          title={copy.assess}
          detail={recordable ? interpolate(plan.recordedCount ? copy.assessNext : copy.assessFirst, { protocol: protocolLabel(t, recordable) }) : copy.assessAll}
          action={
            recordable ? (
              <Button variant="secondary" onClick={() => onAssess(recordable)}>
                <ClipboardCheck size={16} aria-hidden /> {plan.recordedCount ? copy.assessContinue : copy.assessStart}
              </Button>
            ) : null
          }
        >
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {plan.conditions.map((condition) => (
              <li key={condition.id} className="flex items-center gap-1.5 text-xs">
                <span className={`h-2 w-2 rounded-full border border-current ${condition.trial ? "bg-current" : ""}`} aria-hidden />
                {protocolLabel(t, condition)}
                {condition.trial ? (
                  <span className="font-bold tabular-nums">
                    {condition.trial.totalScore == null ? "–" : formatNumber(condition.trial.totalScore, 0)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Step>
        <Step
          number={2}
          theme={PAGE_THEMES.rehabGames}
          done={plan.trained}
          current={plan.next === "train"}
          title={copy.train}
          detail={plan.trained ? plural(t, copy.trainDone, plan.runs.length) : copy.trainTodo}
          action={
            <Button variant="secondary" onClick={onTrain}>
              <Gamepad2 size={16} aria-hidden /> {plan.trained ? copy.trainMore : copy.trainStart}
            </Button>
          }
        />
        <Step
          number={3}
          theme={PAGE_THEMES.progressAnalytics}
          done={plan.reported}
          current={plan.next === "report"}
          title={copy.report}
          detail={plan.reported ? copy.reportDone : plan.reportSession ? copy.reportTodo : copy.reportNeedsTrial}
          action={
            <Button variant="secondary" onClick={() => onReport(plan.reportSession)} disabled={!plan.reportSession}>
              <FileText size={16} aria-hidden /> {copy.reportOpen}
            </Button>
          }
        />
      </ol>
    </ClinicalCard>
  );
}

/** One step on a tile in its section's colour: full strength when it is next, pale otherwise. */
function Step({ number, theme, done, current, title, detail, action, children }) {
  return (
    <li aria-current={current ? "step" : undefined} className="flex flex-col items-start gap-3 rounded-2xl p-4 sm:p-5" style={current ? { backgroundColor: theme.fill, color: theme.on } : { backgroundColor: theme.wash }}>
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ backgroundColor: "#FFFFFF", color: theme.ink }}>
          {done ? <Check size={16} strokeWidth={3} aria-hidden /> : number}
        </span>
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      </div>
      <p className="text-sm">{detail}</p>
      {children}
      <div className="mt-auto pt-1">{action}</div>
    </li>
  );
}

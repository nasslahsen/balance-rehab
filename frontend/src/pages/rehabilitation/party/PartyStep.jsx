import { useEffect, useMemo, useState } from "react";
import { Camera, Check, Dices, Play, Save, Shuffle, Trophy } from "lucide-react";

import bliss from "../../../assets/party/cat-bliss.webp";
import hello from "../../../assets/party/cat-hello.webp";
import tongue from "../../../assets/party/cat-tongue.webp";
import { formatNumber } from "../../../i18n/format.js";
import { interpolate, plural } from "../../../i18n/index.js";
import { EXERCISE_IDS, exerciseMeta } from "../exerciseCatalog.js";
import { isSimulated, isUnmeasured } from "../sessionResult.js";
import { exerciseText, goalText } from "../text.js";
import { Toolbar, ToolbarButton } from "../Toolbar.jsx";
import { TrainingStep } from "../TrainingStep.jsx";
import { WorldPicture } from "../WorldPicture.jsx";
import { MIN_GAMES, PARTY_SECONDS, ROUND_CHOICES, YOU, createParty, isLastRound, rivalShares, rollTurn, settleRound, standings, swapGame, turnSeconds } from "./partyGame.js";
import { PartyView } from "./PartyView.jsx";
import { RacerFace } from "./RacerFace.jsx";
import { RaceTrack } from "./RaceTrack.jsx";

const FINISH_MS = 1500;

function BigButton({ tone = "main", className = "", ...props }) {
  const look = tone === "main" ? "bg-accent text-on-accent border-white hover:bg-accent-hover" : "bg-white text-ink border-play-frame hover:bg-surface-muted";
  return <button type="button" className={`game-font inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full border-4 px-7 py-2 text-lg font-black shadow-card transition disabled:opacity-60 ${look} ${className}`} {...props} />;
}

/**
 * Several exercises in a row, played as a board game: roll, move, a mini game, its winners, and a
 * podium at the end. Each mini game is an ordinary run of its exercise at the level suggested for
 * this patient, so it is measured, scored and saved like any other run.
 */
export function PartyStep({ t, patientId, levelFor, canWrite, onSave, onLeave }) {
  const copy = t.rehabExercises;
  const text = copy.party;
  // setup, board, turn, howto, play, scores, podium
  const [phase, setPhase] = useState("setup");
  const [party, setParty] = useState(() => createParty({ games: EXERCISE_IDS, rounds: ROUND_CHOICES[0] }));
  const [simulated, setSimulated] = useState(false);
  const [rivals, setRivals] = useState([]);
  const [finished, setFinished] = useState(false);
  const [run, setRun] = useState(0);
  const [partyNumber, setPartyNumber] = useState(0);
  const game = party.turn?.game;
  const plan = useMemo(() => (game ? { patientId, gameType: game, difficulty: levelFor(game), durationSeconds: PARTY_SECONDS } : null), [game, levelFor, patientId]);
  const name = (id) => text.racers[id];

  // The pieces walk on the clock of the picture; then the mini game is announced.
  useEffect(() => {
    if (phase !== "turn") return undefined;
    const timer = window.setTimeout(() => setPhase("howto"), turnSeconds(party.turn) * 1000);
    return () => window.clearTimeout(timer);
  }, [phase, party.turn]);

  useEffect(() => {
    if (!finished) return undefined;
    const timer = window.setTimeout(() => {
      setFinished(false);
      setPhase("scores");
    }, FINISH_MS);
    return () => window.clearTimeout(timer);
  }, [finished]);

  const begin = ({ games, rounds, simulation }) => {
    setParty(createParty({ games, rounds }));
    setPartyNumber((number) => number + 1);
    setSimulated(simulation);
    setPhase("board");
  };
  const roll = () => {
    setParty((current) => rollTurn(current));
    setRivals(rivalShares());
    setPhase("turn");
  };
  const complete = (result) => {
    setParty((current) => settleRound(current, result, rivals));
    setFinished(true);
  };

  const ranks = standings(party);
  const scene = phase === "setup" ? "board" : phase === "howto" || phase === "play" ? "turn" : phase;
  const covered = phase === "howto" || phase === "play";

  return (
    <div className="game-font relative h-dvh overflow-hidden bg-play-frame text-ink">
      <PartyView key={partyNumber} party={party} phase={scene} sceneKey={`${scene}-${party.round}`} hidden={covered} />

      {phase === "play" ? (
        <div className="absolute inset-0 z-20 overflow-y-auto">
          <TrainingStep
            key={run}
            t={t}
            plan={plan}
            startSimulated={simulated}
            title={text.games[game].name}
            backLabel={text.back}
            aside={(live) => <RaceTrack copy={copy} racers={party.racers} rivals={rivals} live={live} plan={plan} />}
            onBack={() => setPhase("howto")}
            onRestart={() => setRun((number) => number + 1)}
            onComplete={complete}
          />
        </div>
      ) : (
        <Toolbar>
          <ToolbarButton onClick={onLeave}>{text.leave}</ToolbarButton>
        </Toolbar>
      )}

      {finished ? (
        <div className="absolute inset-0 z-40 grid place-items-center bg-play-frame/70" role="status">
          <p className="game-word game-finish px-6 text-center text-7xl font-black sm:text-[140px]">{text.finish}</p>
        </div>
      ) : null}

      {phase === "setup" ? <Setup t={t} levelFor={levelFor} onBegin={begin} /> : null}

      {phase === "board" || phase === "turn" || phase === "scores" ? <Racers party={party} ranks={ranks} name={name} text={text} t={t} moving={phase === "turn"} /> : null}

      {phase === "board" ? (
        <Foot title={interpolate(text.round, { round: party.round + 1, rounds: party.rounds })}>
          <BigButton onClick={roll} autoFocus className="min-h-16 px-10 text-2xl">
            <Dices size={28} aria-hidden /> {text.roll}
          </BigButton>
        </Foot>
      ) : null}

      {phase === "howto" ? (
        <HowTo
          t={t}
          plan={plan}
          party={party}
          onPlay={() => {
            setRun((number) => number + 1);
            setPhase("play");
          }}
          onSwap={party.games.length > party.results.length + 1 ? () => setParty(swapGame) : null}
        />
      ) : null}

      {phase === "scores" ? (
        <Foot title={text.games[game].name}>
          <ol className="grid w-full max-w-3xl grid-cols-4 gap-1.5 sm:gap-3" aria-label={text.resultsLabel}>
            {party.racers.map((racer, index) => (
              <li key={racer.id} className={`game-pop-in rounded-2xl px-1 py-2 text-center ${party.last.ranks[index] === 0 ? "bg-[#FFD95A]" : "bg-surface-muted"}`} style={{ animationDelay: `${0.9 + (3 - party.last.ranks[index]) * 0.35}s` }}>
                <p className="truncate text-sm font-extrabold sm:text-base">{name(racer.id)}</p>
                <p className="text-xl font-black leading-6 tabular-nums sm:text-3xl sm:leading-9">{index === 0 && isUnmeasured(party.results.at(-1)) ? "–" : interpolate(copy.units.percent, { value: formatNumber(party.last.shares[index] * 100, 0) })}</p>
                <p className="text-xs font-extrabold text-ink-2 sm:text-sm">{plural(t, text.gain, party.last.gains[index])}</p>
              </li>
            ))}
          </ol>
          <p className="text-center text-xs font-semibold text-ink-3">{text.rivalsNote}</p>
          <BigButton autoFocus onClick={() => setPhase(isLastRound(party) ? "podium" : "board")}>
            {isLastRound(party) ? <Trophy size={22} aria-hidden /> : <Dices size={22} aria-hidden />} {isLastRound(party) ? text.toPodium : text.nextRound}
          </BigButton>
        </Foot>
      ) : null}

      {phase === "podium" ? <Podium t={t} party={party} ranks={ranks} name={name} canWrite={canWrite} onSave={onSave} onAgain={() => setPhase("setup")} onLeave={onLeave} /> : null}
    </div>
  );
}

/** The panel at the foot of the board and of the results. */
function Foot({ title, children }) {
  return (
    <div className="absolute inset-x-3 bottom-4 z-10 flex justify-center">
      <div className="flex w-full max-w-3xl flex-col items-center gap-2.5 sm:w-auto sm:min-w-[420px]">
        <p className="rounded-full bg-ink px-5 py-1 text-base font-extrabold text-white">{title}</p>
        <div className="flex w-full flex-col items-center gap-2.5 rounded-[28px] border-4 border-play-frame bg-white p-3 shadow-card sm:p-4">{children}</div>
      </div>
    </div>
  );
}

function Racers({ party, ranks, name, text, t, moving }) {
  return (
    <ul className="absolute inset-x-3 top-16 z-10 grid grid-cols-4 gap-1.5 sm:left-auto sm:right-3 sm:top-3 sm:flex sm:gap-2" aria-label={text.standingsLabel}>
      {party.racers.map((racer, index) => (
        <li key={racer.id} className={`flex flex-col items-center rounded-2xl border-4 bg-white px-1 py-1 shadow-card sm:flex-row sm:gap-2 sm:rounded-full sm:py-0.5 sm:pl-0.5 sm:pr-4 ${racer.id === YOU ? "border-accent" : "border-white"}`}>
          <RacerFace id={racer.id} className="h-10 w-10 sm:h-12 sm:w-12" />
          <span className="text-center sm:text-left">
            <span className="block text-xs font-extrabold leading-4 sm:text-sm">{name(racer.id)}</span>
            {/* While the pieces move, the picture tells what changes. */}
            <span className="block text-xs font-bold leading-4 tabular-nums text-ink-2">{moving ? text.rolling : party.round === 0 ? plural(t, text.pancakes, 0) : `${text.places[ranks[index]]} · ${plural(t, text.pancakes, racer.pancakes)}`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Setup({ t, levelFor, onBegin }) {
  const copy = t.rehabExercises;
  const text = copy.party;
  const [games, setGames] = useState(EXERCISE_IDS);
  const [rounds, setRounds] = useState(ROUND_CHOICES[0]);
  const toggle = (id) => setGames((current) => (current.includes(id) ? (current.length > MIN_GAMES ? current.filter((one) => one !== id) : current) : EXERCISE_IDS.filter((one) => one === id || current.includes(one))));
  const begin = (simulation) => onBegin({ games, rounds, simulation });
  return (
    <div className="absolute inset-0 z-10 overflow-y-auto px-3 pb-4 pt-16 sm:p-6 sm:pt-16 lg:flex lg:items-center lg:pt-6">
      <section className="relative rounded-[32px] border-4 border-play-frame bg-white p-4 shadow-card sm:p-6 lg:max-w-[540px]">
        <img src={bliss} alt={text.host} className="float-right -mr-2 -mt-2 h-28 w-auto sm:-mr-3 sm:-mt-3 sm:h-36" />
        <h1 className="text-4xl font-black leading-none sm:text-5xl">{text.title}</h1>
        <p className="mt-2 text-base font-semibold text-ink-2">{text.intro}</p>

        <h2 className="mt-4 clear-both text-lg font-black sm:clear-none">{text.gamesTitle}</h2>
        <p className="text-sm font-semibold text-ink-2">{text.gamesHint}</p>
        <div role="group" aria-label={text.gamesTitle} className="mt-2 grid clear-both grid-cols-3 gap-2">
          {EXERCISE_IDS.map((id) => {
            const on = games.includes(id);
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} className={`relative overflow-hidden rounded-2xl border-4 text-left ${on ? "border-accent" : "border-line"}`}>
                <WorldPicture exerciseId={id} className={`h-16 w-full sm:h-20 ${on ? "" : "opacity-40 grayscale"}`} />
                <span className="block px-2 py-1.5">
                  <span className="block text-xs font-extrabold leading-4 sm:text-sm">{text.games[id].name}</span>
                  <span className="block text-2xs font-bold text-ink-3">{copy.difficultyLevels[levelFor(id)]}</span>
                </span>
                {on ? (
                  <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-accent text-on-accent">
                    <Check size={15} strokeWidth={4} aria-hidden />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={text.length}>
          <span className="mr-1 text-lg font-black">{text.length}</span>
          {ROUND_CHOICES.map((count) => (
            <button key={count} type="button" aria-pressed={rounds === count} onClick={() => setRounds(count)} className={`min-h-11 rounded-full border-4 px-4 text-sm font-extrabold ${rounds === count ? "border-accent bg-accent-subtle" : "border-line"}`}>
              {interpolate(text.roundsCount, { count })}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <BigButton onClick={() => begin(false)} className="flex-auto">
            <Camera size={22} aria-hidden /> {text.start}
          </BigButton>
          <BigButton tone="plain" onClick={() => begin(true)} className="flex-auto">
            {copy.preview.simulate}
          </BigButton>
        </div>
      </section>
    </div>
  );
}

/** The splash before a mini game: its picture, what to do, what it trains, and the goal at this level. */
function HowTo({ t, plan, party, onPlay, onSwap }) {
  const copy = t.rehabExercises;
  const text = copy.party;
  const meta = exerciseMeta(plan.gameType);
  const Icon = meta.icon;
  const game = text.games[plan.gameType];
  return (
    <div key={plan.gameType} className="party-rays absolute inset-0 z-10 overflow-y-auto" style={{ "--from": meta.from, "--to": meta.to }}>
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center gap-5 px-4 pb-6 pt-16 lg:flex-row lg:items-center lg:gap-10 lg:px-8">
        <div className="game-pop-in relative lg:flex-1">
          <WorldPicture exerciseId={plan.gameType} loading="eager" className="aspect-[16/10] max-h-[34dvh] w-full -rotate-2 rounded-[32px] border-8 border-white shadow-card lg:max-h-none" />
          <img src={party.round % 2 ? hello : tongue} alt={text.host} className="absolute -bottom-8 -right-1 h-32 w-auto sm:-right-6 sm:h-52 lg:-bottom-14 lg:h-64" />
        </div>
        <div className="lg:flex-1">
          <p className="inline-block rounded-full bg-white px-4 py-1 text-base font-extrabold">{interpolate(text.miniGame, { round: party.round, rounds: party.rounds })}</p>
          <h1 className="game-word mt-2 pl-2 text-5xl font-black leading-none sm:text-7xl">{game.name}</h1>
          <div className="mt-4 rounded-[28px] bg-white p-5 shadow-card">
            <p className="text-xl font-extrabold leading-7 sm:text-2xl sm:leading-8">{game.how}</p>
            <p className="mt-3 text-sm font-semibold leading-5 text-ink-2">{goalText(copy, plan.gameType, plan.difficulty)}</p>
            <p className="mt-3 flex items-center gap-2 text-sm font-bold text-ink-2">
              <Icon size={18} className="shrink-0" aria-hidden />
              {exerciseText(t, plan.gameType).primaryGoal} · {copy.difficultyLevels[plan.difficulty]}
            </p>
            <p className="mt-1 text-sm font-bold text-ink-2">{text.safety}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <BigButton onClick={onPlay} autoFocus className="min-h-16 flex-auto text-2xl sm:flex-none sm:px-12">
              <Play size={26} fill="currentColor" aria-hidden /> {text.play}
            </BigButton>
            {onSwap ? (
              <BigButton tone="plain" onClick={onSwap} className="flex-auto sm:flex-none">
                <Shuffle size={20} aria-hidden /> {text.swap}
              </BigButton>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function Podium({ t, party, ranks, name, canWrite, onSave, onAgain, onLeave }) {
  const copy = t.rehabExercises;
  const text = copy.party;
  const [saveState, setSaveState] = useState("idle");
  const winner = party.racers[ranks.indexOf(0)];
  const measured = party.results.filter((result) => !isUnmeasured(result));
  const save = async () => {
    setSaveState("saving");
    try {
      await onSave(measured);
      setSaveState("saved");
    } catch {
      setSaveState("idle");
    }
  };
  return (
    <>
      <h1 className="game-word game-finish pointer-events-none absolute inset-x-0 top-16 z-10 text-center text-5xl font-black sm:top-4 sm:text-7xl" style={{ animationDelay: "2s" }}>
        {winner.id === YOU ? text.youWin : interpolate(text.rivalWins, { name: name(winner.id) })}
      </h1>
      <Foot title={text.yourGames}>
        <ul className="w-full divide-y divide-line-soft">
          {party.results.map((result) => (
            <li key={result.gameType} className="flex items-center gap-3 py-1.5">
              <WorldPicture exerciseId={result.gameType} className="h-9 w-14 rounded-lg" />
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-extrabold">{text.games[result.gameType].name}</span>
                <span className="block truncate text-xs font-semibold text-ink-3">{exerciseText(t, result.gameType).title}</span>
              </span>
              <span className="text-base font-black tabular-nums">{isUnmeasured(result) ? text.notMeasured : `${formatNumber(result.score, 0)}${copy.units.outOf100}`}</span>
            </li>
          ))}
        </ul>
        {party.results.some(isSimulated) ? <p className="text-center text-xs font-semibold text-ink-3">{copy.review.simulatedNotice}</p> : null}
        {!canWrite ? <p className="text-center text-xs font-semibold text-ink-3">{copy.review.readOnlyHint}</p> : null}
        <div className="flex w-full flex-wrap justify-center gap-2">
          <BigButton className="w-full sm:w-auto" onClick={save} disabled={saveState !== "idle" || !measured.length || !canWrite}>
            <Save size={20} aria-hidden /> {{ idle: plural(t, text.save, measured.length), saving: copy.review.saving, saved: text.saved }[saveState]}
          </BigButton>
          <BigButton tone="plain" className="flex-auto !px-3 !text-base sm:flex-none sm:!px-6" onClick={onAgain}>
            {text.again}
          </BigButton>
          <BigButton tone="plain" className="flex-auto !px-3 !text-base sm:flex-none sm:!px-6" onClick={onLeave}>
            {text.leave}
          </BigButton>
        </div>
      </Foot>
    </>
  );
}

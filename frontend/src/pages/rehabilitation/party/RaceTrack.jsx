import { liveSuccess } from "../LiveMotionPanel.jsx";
import { RacerFace } from "./RacerFace.jsx";

// Rivals do not climb at an even pace.
const PACE = [0.9, 1.15, 1.02];

/** The mini game as a race: each face climbs with its success so far, the patient's from the live run. */
export function RaceTrack({ copy, racers, rivals, live, plan }) {
  const passed = Math.min(1, live.elapsed / plan.durationSeconds);
  const heights = [((liveSuccess(plan.gameType, live.progress) ?? 0) / 100) * passed, ...rivals.map((share, index) => share * passed ** PACE[index])];
  return (
    <div role="img" aria-label={copy.party.raceLabel} className="absolute bottom-24 left-3 top-16 z-20 w-12 rounded-full border-4 border-white bg-play-frame/60 shadow-card sm:bottom-56 sm:left-4 sm:top-20 sm:w-16">
      <div className="absolute inset-x-0 bottom-9 top-3 sm:bottom-12">
        <span className="absolute inset-x-1 top-0 border-t-4 border-dashed border-white" aria-hidden="true" />
        {racers.map((racer, index) => (
          <div key={racer.id} className="absolute left-1/2 transition-[bottom] duration-300" style={{ bottom: `${heights[index] * 100}%`, zIndex: index ? 1 : 2, transform: `translate(${index ? (index - 2) * 14 - 50 : -50}%, 45%)` }}>
            <RacerFace id={racer.id} className={index ? "h-8 w-8 sm:h-10 sm:w-10" : "h-11 w-11 ring-4 ring-white sm:h-14 sm:w-14"} />
          </div>
        ))}
      </div>
    </div>
  );
}

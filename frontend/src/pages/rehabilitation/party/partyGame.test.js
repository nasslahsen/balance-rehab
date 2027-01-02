import { describe, expect, it } from "vitest";

import { dice } from "../game3d/kit.js";
import { EXERCISE_IDS } from "../exerciseCatalog.js";
import { PRIZES, arrival, boardSpaces, createParty, isLastRound, places, rivalShares, rollTurn, settleRound, standings, swapGame, turnSeconds } from "./partyGame.js";

const run = (gameType, successRate) => ({ gameType, successRate });

describe("the party", () => {
  it("gives every game two spaces", () => {
    const spaces = boardSpaces(EXERCISE_IDS);
    expect(spaces).toHaveLength(18);
    for (const id of EXERCISE_IDS) expect(spaces.filter((space) => space.game === id)).toHaveLength(2);
  });

  it("plays each game once, whatever the dice say", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const random = dice(seed);
      let party = createParty({ games: EXERCISE_IDS, rounds: 5 });
      while (!isLastRound(party)) {
        party = rollTurn(party, random);
        const { roll, from, to } = party.turn.moves[0];
        expect(roll).toBeGreaterThanOrEqual(1);
        expect(roll).toBeLessThanOrEqual(6);
        expect(to).toBe((from + roll) % 18);
        party = settleRound(party, run(party.turn.game, 70), rivalShares(random));
      }
      expect(new Set(party.results.map((result) => result.gameType)).size).toBe(5);
    }
  });

  it("only stops at the games that the clinician left on", () => {
    const games = ["reach_touch", "squat_trainer", "balance_maze"];
    const random = dice(4);
    let party = createParty({ games, rounds: 5 });
    expect(party.rounds).toBe(3);
    while (!isLastRound(party)) party = settleRound(rollTurn(party, random), run("x", 50), [0, 0, 0]);
    expect(games).toContain(party.turn.game);
  });

  it("ranks by success, pays every place, and never takes what is not there", () => {
    const rolled = rollTurn(createParty({ games: EXERCISE_IDS, rounds: 3 }), dice(2));
    rolled.racers.forEach((racer) => expect(racer.pancakes).toBeGreaterThanOrEqual(0));
    const settled = settleRound(rolled, run(rolled.turn.game, 60), [0.7, 0.2, 0.6]);
    expect(settled.last.ranks).toEqual([1, 0, 3, 2]);
    settled.racers.forEach((racer, index) => expect(racer.pancakes).toBe(rolled.racers[index].pancakes + PRIZES[settled.last.ranks[index]]));
    expect(standings(settled)).toHaveLength(4);
    expect(places([5, 5, 9])).toEqual([1, 2, 0]);
  });

  it("counts an unmeasured run as no success instead of failing", () => {
    const rolled = rollTurn(createParty({ games: EXERCISE_IDS, rounds: 3 }), dice(3));
    expect(settleRound(rolled, run(rolled.turn.game, null), [0.5, 0.4, 0.3]).last.ranks[0]).toBe(3);
  });

  it("can swap the game of a stop for one not played yet", () => {
    const rolled = rollTurn(createParty({ games: EXERCISE_IDS, rounds: 3 }), dice(3));
    const swapped = swapGame(rolled);
    expect(swapped.turn.game).not.toBe(rolled.turn.game);
    expect(EXERCISE_IDS).toContain(swapped.turn.game);
  });

  it("lets everyone arrive before the mini game is announced", () => {
    const { turn } = rollTurn(createParty({ games: EXERCISE_IDS, rounds: 3 }), dice(9));
    turn.moves.forEach((move) => expect(arrival(move)).toBeLessThan(turnSeconds(turn)));
  });
});

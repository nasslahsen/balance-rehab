import { describe, expect, it } from "vitest";

import { dice } from "../game3d/kit.js";
import { EXERCISE_IDS } from "../exerciseCatalog.js";
import { FIRST_GAMES, PRIZES, createParty, currentGame, isOver, places, playLater, rivalShares, settleRound, standings } from "./partyGame.js";

const run = (gameType, successRate) => ({ gameType, successRate });

describe("the party", () => {
  it("plays the chosen games once each, in their order", () => {
    const games = ["squat_trainer", "reach_touch", "balance_maze", "balloon_pop"];
    const random = dice(4);
    let party = createParty(games);
    while (!isOver(party)) party = settleRound(party, run(currentGame(party), 70), rivalShares(random));
    expect(party.results.map((result) => result.gameType)).toEqual(games);
    expect(currentGame(party)).toBeUndefined();
  });

  it("starts from games that exist", () => {
    FIRST_GAMES.forEach((id) => expect(EXERCISE_IDS).toContain(id));
  });

  it("can keep a game for later without touching those already played", () => {
    const played = settleRound(createParty(["a", "b", "c", "d"]), run("a", 50), [0, 0, 0]);
    expect(playLater(played).games).toEqual(["a", "c", "d", "b"]);
  });

  it("ranks by success and pays every place", () => {
    const settled = settleRound(createParty(FIRST_GAMES), run("x", 60), [0.7, 0.2, 0.6]);
    expect(settled.last.ranks).toEqual([1, 0, 3, 2]);
    settled.racers.forEach((racer, index) => expect(racer.pancakes).toBe(PRIZES[settled.last.ranks[index]]));
    expect(standings(settled)).toEqual([1, 0, 3, 2]);
    expect(places([5, 5, 9])).toEqual([1, 2, 0]);
  });

  it("counts an unmeasured run as no success instead of failing", () => {
    expect(settleRound(createParty(FIRST_GAMES), run("x", null), [0.5, 0.4, 0.3]).last.ranks[0]).toBe(3);
  });
});

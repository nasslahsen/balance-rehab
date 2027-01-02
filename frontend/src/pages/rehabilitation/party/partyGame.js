// The rules of the party: several exercises in a row, in the order that the clinician chose, each
// one a mini game against three rivals. The prize is pancakes, which everyone carries on the head.
// Nothing here draws or measures: a mini game is an ordinary run of its exercise, and its success
// share is what counts against the rivals.

export const YOU = "you";
/** The rivals are played by the computer; `skill` is the middle of their success shares. */
export const RIVALS = [
  { id: "kiko", skill: 0.62 },
  { id: "mocha", skill: 0.52 },
  { id: "bo", skill: 0.44 },
];
/** What is chosen before the clinician changes it: one standing, one reaching and one stepping game. */
export const FIRST_GAMES = ["stability_challenge", "reach_touch", "obstacle_avoidance"];
export const PARTY_SECONDS = 30;
/** Pancakes for the first to the last place of a mini game: nobody leaves with nothing. */
export const PRIZES = [4, 3, 2, 1];

/** `games` are played in their order. */
export function createParty(games) {
  return { games, racers: [{ id: YOU }, ...RIVALS].map(({ id }) => ({ id, pancakes: 0 })), last: null, results: [] };
}

/** The mini game to play now, until all are played. */
export const currentGame = (party) => party.games[party.results.length];
export const isOver = (party) => party.results.length >= party.games.length;

/** Puts the current game at the end, so that the next one comes first. */
export function playLater(party) {
  const done = party.results.length;
  const [now, ...rest] = party.games.slice(done);
  return { ...party, games: [...party.games.slice(0, done), ...rest, now] };
}

/** How well each rival will do, known from the start of the mini game so that they can be seen playing. */
export function rivalShares(random = Math.random) {
  return RIVALS.map(({ skill }) => Math.min(0.95, Math.max(0.1, skill + (random() - 0.5) * 0.5)));
}

/** Places (0 is first) for a list of values; a tie goes to the one who comes first in the list. */
export function places(values) {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value || a.index - b.index);
  const result = [];
  order.forEach(({ index }, place) => (result[index] = place));
  return result;
}

/** The end of a mini game: `result` is the patient's run, `rivals` the shares of the other three. */
export function settleRound(party, result, rivals) {
  const shares = [(result.successRate ?? 0) / 100, ...rivals];
  const ranks = places(shares);
  const gains = ranks.map((place) => PRIZES[place]);
  return {
    ...party,
    results: [...party.results, result],
    last: { shares, ranks, gains, before: party.racers.map((racer) => racer.pancakes) },
    racers: party.racers.map((racer, index) => ({ ...racer, pancakes: racer.pancakes + gains[index] })),
  };
}

export const standings = (party) => places(party.racers.map((racer) => racer.pancakes));

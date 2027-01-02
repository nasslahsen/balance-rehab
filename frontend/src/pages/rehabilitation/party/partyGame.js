// The rules of the party: four players go round an island, and every stop is a mini game. The
// prize is pancakes, which everyone carries on the head. Nothing here draws or measures: a mini game
// is an ordinary run of its exercise, and its success share is what counts against the rivals.

export const YOU = "you";
/** The rivals are played by the computer; `skill` is the middle of their success shares. */
export const RIVALS = [
  { id: "zuzu", skill: 0.62 },
  { id: "kiko", skill: 0.52 },
  { id: "bo", skill: 0.44 },
];
export const MIN_GAMES = 3;
export const ROUND_CHOICES = [3, 5];
export const PARTY_SECONDS = 30;
/** Pancakes for the first to the last place of a mini game: nobody leaves with nothing. */
export const PRIZES = [4, 3, 2, 1];
const SPACES_PER_GAME = 2;
const FACES = [1, 2, 3, 4, 5, 6];
// The second space of each game gives or takes something.
const EFFECTS = [1, 2, -1];

export function boardSpaces(games) {
  return Array.from({ length: games.length * SPACES_PER_GAME }, (_, index) => {
    const region = Math.floor(index / SPACES_PER_GAME);
    return { game: games[region], region, effect: index % SPACES_PER_GAME ? EFFECTS[region % EFFECTS.length] : 0 };
  });
}

export function createParty({ games, rounds }) {
  const racers = [{ id: YOU }, ...RIVALS].map((racer) => ({ ...racer, space: 0, pancakes: 0 }));
  return { games, rounds: Math.min(rounds, games.length), round: 0, racers, turn: null, last: null, results: [] };
}

const pick = (list, random) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

/** Everyone rolls and moves. The player's die only shows faces that lead to a game not played yet. */
export function rollTurn(party, random = Math.random) {
  const spaces = boardSpaces(party.games);
  const played = new Set(party.results.map((result) => result.gameType));
  const here = party.racers[0].space;
  const fresh = FACES.filter((face) => !played.has(spaces[(here + face) % spaces.length].game));
  const moves = party.racers.map((racer, index) => {
    const roll = pick(index === 0 && fresh.length ? fresh : FACES, random);
    const to = (racer.space + roll) % spaces.length;
    const effect = Math.max(-racer.pancakes, spaces[to].effect);
    return { roll, from: racer.space, to, effect, before: racer.pancakes };
  });
  return {
    ...party,
    round: party.round + 1,
    turn: { moves, game: spaces[moves[0].to].game },
    last: null,
    racers: party.racers.map((racer, index) => ({ ...racer, space: moves[index].to, pancakes: racer.pancakes + moves[index].effect })),
  };
}

/** Another mini game instead of the one of this stop. */
export function swapGame(party) {
  const played = new Set(party.results.map((result) => result.gameType));
  const from = party.games.indexOf(party.turn.game);
  const order = party.games.map((_, index) => party.games[(from + 1 + index) % party.games.length]);
  const game = order.find((id) => id !== party.turn.game && !played.has(id)) ?? order[0];
  return { ...party, turn: { ...party.turn, game } };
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

export const isLastRound = (party) => party.results.length >= party.rounds;
export const standings = (party) => places(party.racers.map((racer) => racer.pancakes));

// The clock of a turn on the board, in seconds.
export const TOSS = 1.5;
export const FIRST_HOP = 2.2;
export const HOP = 0.42;
const SETTLE = 1.9;
export const arrival = (move) => FIRST_HOP + move.roll * HOP;
export const turnSeconds = (turn) => FIRST_HOP + Math.max(...turn.moves.map((move) => move.roll)) * HOP + SETTLE;

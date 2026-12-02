/**
 * Tennis scoring: points (0, 15, 30, 40, deuce, advantage), games, and a short match that is won
 * by the first player to `gamesToWin` games. No tiebreak: a short match is one or two games.
 */

export type Side = 0 | 1;

export interface Score {
  /** Raw points won in the current game, per player. */
  points: readonly [number, number];
  /** Games won, per player. */
  games: readonly [number, number];
  gamesToWin: number;
  /** Set once the match is over. */
  winner: Side | null;
  /** Who served the first game. */
  firstServer: Side;
}

export function newScore(gamesToWin = 2, firstServer: Side = 0): Score {
  return { points: [0, 0], games: [0, 0], gamesToWin, winner: null, firstServer };
}

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** Awards a point; ends the game at four points with a two-point lead, and the match at `gamesToWin`. */
export function addPoint(score: Score, who: Side): Score {
  if (score.winner !== null) return score;
  const points: [number, number] = [score.points[0], score.points[1]];
  points[who] += 1;
  if (points[who] >= 4 && points[who] - points[other(who)] >= 2) {
    const games: [number, number] = [score.games[0], score.games[1]];
    games[who] += 1;
    return { ...score, points: [0, 0], games, winner: games[who] >= score.gamesToWin ? who : null };
  }
  return { ...score, points };
}

/** The server of the current game: they swap every game. */
export function serverOf(score: Score): Side {
  const played = score.games[0] + score.games[1];
  return played % 2 === 0 ? score.firstServer : other(score.firstServer);
}

/** True when the current point is served from the deuce (right) court: an even number of points so far. */
export function deuceCourt(score: Score): boolean {
  return (score.points[0] + score.points[1]) % 2 === 0;
}

const LABELS = ["0", "15", "30", "40"] as const;

/** "40" - "15", "Deuce", "Ad you" style labels for the two players. */
export function pointLabels(score: Score): readonly [string, string] {
  const [a, b] = score.points;
  if (a >= 3 && b >= 3) {
    if (a === b) return ["40", "40"];
    return a > b ? ["Ad", "40"] : ["40", "Ad"];
  }
  return [LABELS[Math.min(3, a)]!, LABELS[Math.min(3, b)]!];
}

export function isDeuce(score: Score): boolean {
  return score.points[0] >= 3 && score.points[0] === score.points[1];
}

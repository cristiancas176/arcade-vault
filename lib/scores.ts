export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  /** DD/MM/AAAA */
  date: string;
};

export type GameStats = { best: number; plays: number };

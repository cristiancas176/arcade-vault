export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  /** Also the URL segment: /games/[id] */
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  /** CSS class that draws the cover, defined in app/arcade-vault.css */
  cover: string;
  color: GameColor;
  /** true = tiene juego real en el reproductor; si no, se muestra la maqueta */
  playable: boolean;
};

export const CATEGORIES: ("TODOS" | GameCategory)[] = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
  "VERSUS",
];

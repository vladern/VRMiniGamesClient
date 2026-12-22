export interface GameQuestion {
  question: string;
  answer: string;
}

/** Text of the page that presents a game. It never names the game, so a rename only touches the game catalog. */
export interface GamePageCopy {
  /** What kind of game it is; completes the heading and the page title. */
  genre: string;
  /** Text under the result in a search engine: up to about 155 characters. */
  metaDescription: string;
  intro: string;
  howToPlay: string[];
  questions: GameQuestion[];
}

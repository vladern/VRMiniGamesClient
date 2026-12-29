export interface Around<T> {
  before: T;
  after: T;
  /** 0 is `before` and 1 is `after`. */
  mix: number;
}

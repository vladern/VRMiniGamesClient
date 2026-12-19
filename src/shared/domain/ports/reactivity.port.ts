/** Read side of an observable value: call it to get the current one. */
export type ReadCell<T> = () => T;

/** Observable value the application layer can change. Angular's `WritableSignal` fits this shape. */
export interface Cell<T> {
  (): T;
  set(value: T): void;
  update(change: (value: T) => T): void;
}

/** Lets `application/` publish reactive state without depending on a UI framework. */
export interface Reactivity {
  cell<T>(initial: T): Cell<T>;
  derived<T>(compute: () => T): ReadCell<T>;
}

import type { Person, PersonName } from './company.types';

/** Who one can be in the cinema, in the order it is offered. */
export const PEOPLE: readonly Person[] = [
  { name: 'cat', label: 'Cat' },
  { name: 'robot', label: 'Robot' },
  { name: 'bulldog', label: 'Bulldog' },
  { name: 'chameleon', label: 'Chameleon' },
  { name: 'wolf', label: 'Wolf' },
  { name: 'alien', label: 'Alien' },
];

/** Who has not chosen is a different one for each place in the room. Others may have a newer version, with somebody this one doesn't know. */
export const personFor = (chosen: PersonName | null | undefined, id: number): PersonName =>
  PEOPLE.find(({ name }) => name === chosen)?.name ?? PEOPLE[id % PEOPLE.length].name;

import { expect, it } from 'vitest';
import { matches } from './search';

it.each([
  ['ete', true],
  ['COEUR alice', true],
  ['l’été', true],
  ['été bruno', false],
  ['', true],
])('« %s »', (query, expected) =>
  expect(matches(query, ["Le cœur de l'Été 🌻", 'Alice', '1 juin 2027'])).toBe(expected),
);

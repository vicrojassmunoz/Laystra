import { likelyReps } from "../src/utils/oddReps";

test("un dedo de más en las reps", () => {
  expect(likelyReps(101, 10)).toBe(10);
  expect(likelyReps(88, 8)).toBe(8);
  expect(likelyReps(122, 12)).toBe(12);
  expect(likelyReps(101)).toBe(10);
});

test("series largas de verdad no preguntan", () => {
  expect(likelyReps(null, 10)).toBeNull();
  expect(likelyReps(25, 8)).toBeNull();
  expect(likelyReps(30, 15)).toBeNull();
  expect(likelyReps(40)).toBeNull();
  // Las que se buscaban, aunque sean muchas.
  expect(likelyReps(60, 60)).toBeNull();
});

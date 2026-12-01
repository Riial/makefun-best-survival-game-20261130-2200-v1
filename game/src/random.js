// A small seeded random number generator (mulberry32): the same seed
// gives the same game, which is what makes the screenshot scenes
// repeatable. The only source of randomness in the game: every system
// that needs a roll takes this function, never Math.random.

export function createRandom(seed) {
  let state = seed | 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mix = Math.imul(state ^ (state >>> 15), 1 | state);
    mix = (mix + Math.imul(mix ^ (mix >>> 7), 61 | mix)) ^ mix;
    return ((mix ^ (mix >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded random function. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one entry of an array from a seeded random function. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

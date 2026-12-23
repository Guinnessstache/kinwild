// Realistic graphics entry point: same functions as ../gfx.js, so the game code does not care which one it uses.
export { createWorld } from './world.js';
export { makeStruct, setCrop, ghostOf, makeCharacter, setHeld, animateCharacter, makeAnimal, animateAnimal, makeCamp, makeLabel, QCOL, NODE_H, ANIMAL_R } from './things.js';
export const HD = true;
export { makeCity } from './city.js';

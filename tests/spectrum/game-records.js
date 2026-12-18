// The game's records as main.asm lays them out, and as tests/spectrum/game-records.asm gives
// their addresses: the names in order, and a JavaScript game's records by name.
import { FLEET_BONUS_SPEED } from '../../js/game/structs.js';

export const FLEET_COMPARED = FLEET_BONUS_SPEED;
export const NAMES = ['state', 'ship', 'laser', 'stats', 'cargo', 'debris', 'asteroids', 'rockets',
  'explosions', 'ore', 'random', 'input', 'visit', 'tally', 'buildings', 'fleet'];

export function parts(game) {
  return {
    state: game.state, ship: game.ship, laser: game.laser, stats: game.stats, cargo: game.cargo,
    debris: game.debris, asteroids: game.asteroids, rockets: game.rockets,
    explosions: game.explosions, ore: game.ore, tally: game.tally, buildings: game.buildings,
    // Only what the Z80 has: not the munitions notches or the plough's flag, until they are ported.
    fleet: { bytes: game.fleet.bytes.subarray(0, FLEET_COMPARED) },
  };
}

// What the mothership screen shows, which JavaScript keeps in the game and the Z80 in `visit`.
export function visitBytes(game) {
  return Uint8Array.of(game.bonusPaid ? 1 : 0, game.paid & 255, (game.paid >> 8) & 255, game.paid >> 16);
}

// Every record of a game, copied, in order. `random` and `input` are the generator and the
// input the game was given, which it does not own.
export function recordsOf(game, generator, input) {
  const all = { ...parts(game), random: generator, input, visit: { bytes: visitBytes(game) } };
  return Object.fromEntries(NAMES.map((name) => [name, Uint8Array.from(all[name].bytes)]));
}

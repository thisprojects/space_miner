// The whole game: its records, and what one update does in each state.
import { GAME_OVER_DELAY, RETURN_SECONDS, UPDATE_HZ } from './constants.js';
import { STATS_FUEL, STATS_HULL, STATS_COUNTDOWN, STATE_TICKS } from './structs.js';
import { ACTION_FIRE, ACTION_MOTHERSHIP } from './input.js';
import {
  State, STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER,
} from './state.js';
import { Ship } from './ship.js';
import { Laser } from './laser.js';
import { Stats } from './stats.js';
import { createAsteroids, updateAsteroids } from './asteroid.js';
import { createRockets, launchRocket, updateRockets, blastRockets } from './rocket.js';
import { createExplosions, updateExplosions, startExplosions, explodeAt } from './explosion.js';
import { createOre, updateOre, collectOre, Cargo } from './ore.js';
import { collideShip, blastShip } from './damage.js';
import { startLevel, nextLevel, levelComplete } from './level.js';
import { deliverCargo } from './mothership.js';
import { spawnWave, updateWaves } from './waves.js';

export class Game {
  // Everything is made here, once.
  constructor(random) {
    this.random = random;
    this.state = new State();
    this.bonusPaid = false; // for the mothership screen
    this.ship = new Ship();
    this.laser = new Laser();
    this.stats = new Stats();
    this.cargo = new Cargo();
    this.asteroids = createAsteroids();
    this.rockets = createRockets();
    this.explosions = createExplosions();
    this.ore = createOre();
    this.start();
  }

  // Puts everything back as it is at the start of a new game.
  start() {
    this.ship.reset();
    this.stats.reset();
    this.cargo.clear();
    this.clearSpace();
  }

  // A fresh sky with a wave in it, and nothing in flight.
  clearSpace() {
    for (let offset = 0; offset < this.laser.bytes.length; offset++) this.laser.set8(offset, 0);
    this.asteroids.clear();
    this.rockets.clear();
    this.explosions.clear();
    this.ore.clear();
    spawnWave(this.asteroids, this.random, this.ship, this.stats);
    this.showShip();
  }

  update(input) {
    const current = this.state.current;
    if (current === STATE_PLAYING) {
      this.play(input, false);
      if (!this.ship.active) this.wreck();
      else if (input.wasPressed(ACTION_MOTHERSHIP)) this.startReturn();
    } else if (current === STATE_RETURNING) {
      this.play(input, true);
      if (!this.ship.active) this.wreck();
      else this.countDown();
    } else if (input.wasPressed(ACTION_FIRE)) {
      if (current === STATE_TITLE) {
        this.start();
        startLevel(this.stats, this.random);
        this.state.change(STATE_PLAYING);
      } else if (current === STATE_MENU) {
        this.launch();
      } else if (current === STATE_OVER) {
        this.state.change(STATE_TITLE);
      }
    }
  }

  // The destroyed ship is shown for a while, then the game is over.
  wreck() {
    this.stats.set8(STATS_COUNTDOWN, 0);
    if (this.state.wait(GAME_OVER_DELAY)) this.state.change(STATE_OVER);
  }

  startReturn() {
    this.stats.set8(STATS_COUNTDOWN, RETURN_SECONDS);
    this.state.change(STATE_RETURNING);
    this.state.set8(STATE_TICKS, 0);
  }

  countDown() {
    const ticks = this.state.u8(STATE_TICKS) + 1;
    this.state.set8(STATE_TICKS, ticks === UPDATE_HZ ? 0 : ticks);
    if (ticks !== UPDATE_HZ) return;
    const seconds = this.stats.u8(STATS_COUNTDOWN) - 1;
    this.stats.set8(STATS_COUNTDOWN, seconds);
    if (seconds !== 0) return;
    this.bonusPaid = deliverCargo(this.stats, this.cargo);
    this.state.change(STATE_MENU);
  }

  // Leaves the mothership, for the next level if this one is done.
  launch() {
    if (levelComplete(this.stats)) nextLevel(this.stats, this.random);
    this.ship.relaunch();
    this.clearSpace();
    this.state.change(STATE_PLAYING);
  }

  // One update of flying and mining. `locked` while returning: the controls do nothing, but
  // the ship drifts on and can still be harmed.
  play(input, locked) {
    const {
      ship, laser, asteroids, rockets, explosions, ore, cargo,
    } = this;
    const alive = ship.active;
    if (!locked) laser.update(input, ship);
    ship.update(input, locked || laser.on);
    updateAsteroids(asteroids);
    collideShip(ship, asteroids, cargo);
    if (!locked && input.wasPressed(ACTION_FIRE)) launchRocket(rockets, ship, laser);
    updateExplosions(explosions);
    updateOre(ore);
    collectOre(ore, ship, cargo);
    updateRockets(rockets, asteroids, ore);
    blastRockets(rockets, asteroids, ore, this.random);
    blastShip(ship, rockets, cargo);
    updateWaves(this.state, asteroids, this.random, ship, this.stats);
    startExplosions(explosions, rockets);
    if (alive && !ship.active) explodeAt(explosions, ship.x, ship.y);
    this.showShip();
  }

  showShip() {
    this.stats.set8(STATS_FUEL, this.ship.fuelBar);
    this.stats.set8(STATS_HULL, this.ship.hull);
  }
}

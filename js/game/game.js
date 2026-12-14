// The whole game: its records, and what one update does in each state.
import { GAME_OVER_DELAY } from './constants.js';
import { STATS_FUEL, STATS_HULL } from './structs.js';
import { ACTION_FIRE } from './input.js';
import { State, STATE_TITLE, STATE_PLAYING, STATE_OVER } from './state.js';
import { Ship } from './ship.js';
import { Laser } from './laser.js';
import { Stats } from './stats.js';
import { createAsteroids, spawnAsteroid, updateAsteroids } from './asteroid.js';
import { createRockets, launchRocket, updateRockets, blastRockets } from './rocket.js';
import { createExplosions, updateExplosions, startExplosions, explodeAt } from './explosion.js';
import { createOre, updateOre, collectOre, Cargo } from './ore.js';
import { collideShip, blastShip } from './damage.js';
import { startLevel } from './level.js';

// Temporary until waves are built: where the first three asteroids start, x, y pairs.
const START_POSITIONS = new Uint8Array([40, 30, 216, 30, 40, 130]);

export class Game {
  // Everything is made here, once.
  constructor(random) {
    this.random = random;
    this.state = new State();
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
    for (let offset = 0; offset < this.laser.bytes.length; offset++) this.laser.set8(offset, 0);
    this.stats.reset();
    this.cargo.clear();
    this.asteroids.clear();
    this.rockets.clear();
    this.explosions.clear();
    this.ore.clear();
    for (let i = 0; i < START_POSITIONS.length; i += 2) {
      spawnAsteroid(this.asteroids, this.random, START_POSITIONS[i], START_POSITIONS[i + 1]);
    }
    this.showShip();
  }

  update(input) {
    const current = this.state.current;
    if (current === STATE_PLAYING) {
      this.play(input);
      if (!this.ship.active && this.state.wait(GAME_OVER_DELAY)) this.state.change(STATE_OVER);
    } else if (input.wasPressed(ACTION_FIRE)) {
      if (current === STATE_TITLE) {
        this.start();
        startLevel(this.stats, this.random);
        this.state.change(STATE_PLAYING);
      } else if (current === STATE_OVER) {
        this.state.change(STATE_TITLE);
      }
    }
  }

  // One update of flying and mining.
  play(input) {
    const {
      ship, laser, asteroids, rockets, explosions, ore, cargo,
    } = this;
    const alive = ship.active;
    laser.update(input, ship);
    ship.update(input, laser.on);
    updateAsteroids(asteroids);
    collideShip(ship, asteroids, cargo);
    if (input.wasPressed(ACTION_FIRE)) launchRocket(rockets, ship, laser);
    updateExplosions(explosions);
    updateOre(ore);
    collectOre(ore, ship, cargo);
    updateRockets(rockets, asteroids, ore);
    blastRockets(rockets, asteroids, ore, this.random);
    blastShip(ship, rockets, cargo);
    startExplosions(explosions, rockets);
    if (alive && !ship.active) explodeAt(explosions, ship.x, ship.y);
    this.showShip();
  }

  showShip() {
    this.stats.set8(STATS_FUEL, this.ship.fuelBar);
    this.stats.set8(STATS_HULL, this.ship.hull);
  }
}

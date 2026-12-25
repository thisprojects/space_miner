// The whole game: its records, and what one update does in each state.
import {
  TURRET_LEVEL, TURRET_LEVEL_LATE, TURRET_ARRIVAL, TURRET_ARMOURED_ZONE,
  GAME_OVER_DELAY, RETURN_SECONDS, UPDATE_HZ, BUILD_FACTORY, PAGE_ZONE, PAGE_CODE, PAGE_WIN,
} from './constants.js';
import {
  STATS_FUEL, STATS_HULL, STATS_COUNTDOWN, STATS_LEVEL, STATS_TURRETS, STATS_TURRET_WAIT, STATS_GOAL, HELD_SIZE, HELD_FLAG, Struct, STATE_TICKS, STATE_CURSOR, BUILD_ZONE, BUILD_CURSOR,
  BUILD_TRAVEL, BUILD_PAGE, PASS_BAD,
} from './structs.js';
import {
  ACTION_FIRE, ACTION_MOTHERSHIP, ACTION_UP, ACTION_DOWN,
} from './input.js';
import {
  Password, encodePassword, decodePassword, updateEntry, holdPassword, recallPassword,
} from './password.js';
import {
  State, STATE_TITLE, STATE_PLAYING, STATE_RETURNING, STATE_MENU, STATE_OVER, STATE_TALLY,
  STATE_BUILD, STATE_MAP,
} from './state.js';
import { Ship } from './ship.js';
import { Fleet } from './shiptype.js';
import { Laser } from './laser.js';
import { Stats } from './stats.js';
import { createAsteroids, updateAsteroids } from './asteroid.js';
import { createRockets, launchRocket, updateRockets, blastRockets } from './rocket.js';
import { createEnemyRockets, updateEnemyRockets } from './enemyrocket.js';
import { arriveTurrets, createTurrets, updateTurrets, blastTurrets, collideTurrets } from './turret.js';
import { createExplosions, updateExplosions, startExplosions, explodeAt } from './explosion.js';
import { createOre, updateOre, collectOre, Cargo } from './ore.js';
import { collideShip, blastShip } from './damage.js';
import { Debris } from './debris.js';
import { startLevel, nextLevel, levelComplete } from './level.js';
import { deliverCargo, giveFreeFuel } from './mothership.js';
import {
  updateMenu, MENU_LAUNCH, MENU_BUILD, MENU_TRAVEL, MENU_SHIPS, MENU_CODE,
} from './menu.js';
import { updateShop } from './shop.js';
import { updateMap } from './map.js';
import { Buildings, updateBuild } from './buildings.js';
import { subtractDigits } from './bcd.js';
import { spawnWave, updateWaves } from './waves.js';
import { Effects } from './effects.js';
import { Heard } from './events.js';
import { Tough, updateTough } from './tough.js';
import { Zone } from './zone.js';
import { MUNITIONS_STEPS } from './tables.js';
import { Music } from './music.js';
import { Tally, startTally, tallyBonus, updateTally } from './tally.js';

export const TITLE_NEW = 0; // STATE_CURSOR on the title
export const TITLE_PASSWORD = 1;
export const TITLE_ENTRY = 2; // typing a password
export const OVER_CONTINUE = 0; // on the game over screen: restore the held password
export const OVER_TITLE = 1;

export class Game {
  // Everything is made here, once.
  constructor(random) {
    this.random = random;
    this.state = new State();
    this.bonusPaid = false; // for the mothership screen
    this.paid = 0; // what the last delivery earned, as decimal digits
    this.tally = new Tally();
    this.password = new Password(); // the letters typed on the title, or shown on the code page
    this.held = new Struct(new Uint8Array(HELD_SIZE), 0); // the latest password, kept while the machine is on (zones/continue.md)
    this.buildings = new Buildings();
    this.ship = new Ship();
    this.fleet = new Fleet(); // the ships owned, the one flown and its figures
    this.laser = new Laser();
    this.stats = new Stats();
    this.cargo = new Cargo();
    this.debris = new Debris();
    this.asteroids = createAsteroids();
    this.rockets = createRockets();
    this.enemyRockets = createEnemyRockets(); // a turret's, steering for the ship
    this.turrets = createTurrets();
    this.explosions = createExplosions();
    this.ore = createOre();
    this.effects = new Effects(); // the sound effects now playing
    this.effects.reset();
    this.zone = new Zone(); // the figures of the zone played, and the level reached in each
    this.tough = new Tough(); // the tough asteroids' cycle (asteroids/tough.md)
    this.heard = new Heard(); // what the sound events saw at the last update
    this.music = new Music(); // the title tune
    this.start();
  }

  // Puts everything back as it is at the start of a new game.
  start() {
    this.ship.reset();
    this.fleet.reset();
    this.tough.reset();
    this.stats.reset();
    this.cargo.clear();
    this.buildings.reset();
    this.zone.reset();
    this.armRockets();
    this.clearSpace();
  }

  // The munitions factory's notches, for the levels built in all, go to the ship's rocket.
  armRockets() {
    const levels = this.buildings.total(BUILD_FACTORY);
    const at = (levels << 1) + levels; // 3 bytes for each
    this.fleet.setNotches(MUNITIONS_STEPS[at], MUNITIONS_STEPS[at + 1], MUNITIONS_STEPS[at + 2]);
  }

  // A fresh sky with a wave in it, and nothing in flight.
  clearSpace() {
    for (let offset = 0; offset < this.laser.bytes.length; offset++) this.laser.set8(offset, 0);
    this.asteroids.clear();
    this.rockets.clear();
    this.enemyRockets.clear();
    this.turrets.clear();
    this.explosions.clear();
    this.debris.clear();
    this.ore.clear();
    spawnWave(this.asteroids, this.random, this.ship, this.stats, this.tough, this.zone);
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
    } else if (current === STATE_TALLY) {
      if (updateTally(this.tally, input, this.zone.pay)) this.state.change(STATE_MENU);
    } else if (current === STATE_MENU) {
      this.mothership(input);
      this.showShip();
    } else if (current === STATE_BUILD) {
      const page = this.buildings.u8(BUILD_PAGE);
      let back;
      if (page === PAGE_WIN) {
        if (input.wasPressed(ACTION_FIRE)) this.buildings.set8(BUILD_PAGE, 0); // back to the buildings
        return;
      }
      if (page === PAGE_CODE) back = input.wasPressed(ACTION_FIRE);
      else if (page !== 0) back = updateShop(this.buildings, this.state, input, this.stats, this.fleet);
      else back = updateBuild(this.buildings, this.state, input);
      if (back) {
        this.state.change(STATE_MENU);
        this.state.set8(STATE_CURSOR, [MENU_BUILD, MENU_SHIPS, 0, MENU_CODE][page]);
      }
    } else if (current === STATE_MAP) {
      if (this.buildings.u8(BUILD_PAGE) === PAGE_ZONE) {
        if (input.wasPressed(ACTION_FIRE)) this.enterZone(); // the zone's screen: Space goes on
      } else if (updateMap(this.buildings, input)) {
        this.pickZone();
      }
    } else if (current === STATE_TITLE) {
      this.title(input);
    } else if (current === STATE_OVER) {
      this.gameOver(input);
    }
  }

  // Game over: with a password held, CONTINUE restores it and TITLE goes back to the title; otherwise Space goes to the title.
  gameOver(input) {
    const held = this.held.u8(HELD_FLAG) !== 0;
    if (held) {
      if (input.wasPressed(ACTION_UP)) this.state.set8(STATE_CURSOR, OVER_CONTINUE);
      if (input.wasPressed(ACTION_DOWN)) this.state.set8(STATE_CURSOR, OVER_TITLE);
    }
    if (!input.wasPressed(ACTION_FIRE)) return;
    if (held && this.state.u8(STATE_CURSOR) === OVER_CONTINUE) {
      recallPassword(this.held, this.password);
      this.start();
      if (decodePassword(this.password, this.buildings, this.fleet, this.stats)) {
        this.openMap(false, this.buildings.zone);
        return;
      }
      this.start(); // nothing of a refused code is kept
    }
    this.state.change(STATE_TITLE);
    this.state.set8(STATE_CURSOR, TITLE_NEW);
  }

  // The title: NEW GAME or PASSWORD, and the entry of a password (the cursor is TITLE_ENTRY).
  title(input) {
    const cursor = this.state.u8(STATE_CURSOR);
    if (cursor === TITLE_ENTRY) {
      const result = updateEntry(this.password, input);
      if (result === 2) {
        this.state.set8(STATE_CURSOR, TITLE_PASSWORD);
      } else if (result === 1) {
        this.start();
        if (decodePassword(this.password, this.buildings, this.fleet, this.stats)) {
          holdPassword(this.password, this.held); // an accepted code is the latest
          this.openMap(false, this.buildings.zone);
        } else {
          this.start(); // nothing of the refused code is kept
          this.password.set8(PASS_BAD, 1);
        }
      }
      return;
    }
    if (input.wasPressed(ACTION_UP)) this.state.set8(STATE_CURSOR, TITLE_NEW);
    if (input.wasPressed(ACTION_DOWN)) this.state.set8(STATE_CURSOR, TITLE_PASSWORD);
    if (!input.wasPressed(ACTION_FIRE)) return;
    if (cursor === TITLE_PASSWORD) {
      recallPassword(this.held, this.password); // starts with the latest password, if there is one
      this.state.set8(STATE_CURSOR, TITLE_ENTRY);
    } else {
      this.start();
      this.openMap(false, 0);
    }
  }

  begin() {
    this.zone.enter(this.buildings.zone, this.stats); // its figures, and the level reached there
    startLevel(this.stats, this.random);
    this.tough.reset();
    this.armRockets();
    this.armTurrets(true);
    this.state.change(STATE_PLAYING);
  }

  // Sets how many turrets are still to come, and when. A new level of TURRET_LEVEL (TURRET_LEVEL_LATE in the late zones) or higher has the
  // zone's; a launch partway through one has those not yet destroyed.
  armTurrets(newLevel) {
    const { stats } = this;
    if (newLevel) {
      const turrets = stats.u8(STATS_LEVEL) >= (this.buildings.zone >= TURRET_ARMOURED_ZONE ? TURRET_LEVEL_LATE : TURRET_LEVEL)
        ? this.zone.turrets : 0;
      stats.set8(STATS_TURRETS, turrets);
      stats.set8(STATS_GOAL, turrets !== 0 && this.buildings.zone >= TURRET_ARMOURED_ZONE ? 1 : 0);
    }
    stats.set8(STATS_TURRET_WAIT, stats.u8(STATS_TURRETS) ? TURRET_ARRIVAL : 0);
  }

  openMap(travel, zone) {
    this.buildings.set8(BUILD_PAGE, 0);
    this.buildings.set8(BUILD_TRAVEL, travel ? 1 : 0);
    this.buildings.set8(BUILD_CURSOR, zone);
    this.state.change(STATE_MAP);
  }

  // The zone picked on the map becomes the zone played, and its screen shows (zones/zone-screens.md).
  pickZone() {
    const picked = this.buildings.u8(BUILD_CURSOR);
    // Travelling to another zone starts a fresh level there, with its figures and the level reached there.
    if (this.buildings.u8(BUILD_TRAVEL) && picked !== this.buildings.zone) {
      this.buildings.set8(BUILD_ZONE, picked);
      this.zone.enter(picked, this.stats);
      startLevel(this.stats, this.random);
      this.tough.reset();
      this.armTurrets(true);
    }
    this.buildings.set8(BUILD_ZONE, picked);
    this.buildings.set8(BUILD_PAGE, PAGE_ZONE);
  }

  // Space on the zone's screen: back to the mothership, or into a new game.
  enterZone() {
    this.buildings.set8(BUILD_PAGE, 0);
    if (this.buildings.u8(BUILD_TRAVEL)) {
      this.state.change(STATE_MENU);
      this.state.set8(STATE_CURSOR, MENU_TRAVEL);
    } else {
      this.begin();
    }
  }

  mothership(input) {
    if (updateMenu(this.state, input, this.stats, this.ship, this.buildings)) {
      this.launch();
    } else if (input.wasPressed(ACTION_FIRE)) {
      const cursor = this.state.u8(STATE_CURSOR);
      if (cursor === MENU_BUILD && this.buildings.locked()) return;
      if (cursor === MENU_BUILD || cursor === MENU_SHIPS) {
        this.state.change(STATE_BUILD);
        this.state.set8(STATE_CURSOR, cursor === MENU_SHIPS ? this.fleet.ship : 0);
        this.buildings.set8(BUILD_PAGE, cursor === MENU_SHIPS ? 1 : 0);
      } else if (cursor === MENU_TRAVEL) {
        this.openMap(true, this.buildings.zone);
      } else if (cursor === MENU_CODE) {
        encodePassword(this.password, this.buildings, this.fleet, this.stats.credits);
        this.state.change(STATE_BUILD);
        this.buildings.set8(BUILD_PAGE, PAGE_CODE);
      }
    }
  }

  // The destroyed ship is shown for a while, then the game is over.
  wreck() {
    this.stats.set8(STATS_COUNTDOWN, 0);
    if (this.state.wait(GAME_OVER_DELAY) && this.state.change(STATE_OVER)) this.state.set8(STATE_CURSOR, OVER_CONTINUE);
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
    this.dock();
  }

  // Delivers, and opens the ore countdown, or with nothing aboard the mothership screen.
  dock() {
    const counting = startTally(this.tally, this.cargo);
    const before = this.stats.credits;
    this.buildings.addStock(this.cargo);
    this.bonusPaid = deliverCargo(this.stats, this.cargo, this.zone.pay);
    if (this.stats.u8(STATS_GOAL) !== 0 && levelComplete(this.stats)) this.buildings.beat();
    this.paid = subtractDigits(this.stats.credits, before);
    giveFreeFuel(this.ship);
    this.showShip();
    if (counting && this.bonusPaid) tallyBonus(this.tally);
    this.state.change(counting ? STATE_TALLY : STATE_MENU);
    this.state.set8(STATE_CURSOR, MENU_LAUNCH);
  }

  // Leaves the mothership, for the next level if this one is done.
  launch() {
    encodePassword(this.password, this.buildings, this.fleet, this.stats.credits);
    holdPassword(this.password, this.held); // what the ship flies out with is the latest password
    if (levelComplete(this.stats)) {
      nextLevel(this.stats, this.random, this.zone.ceiling);
      this.zone.save(this.buildings.zone, this.stats);
      this.tough.reset(); // a new level starts with normal asteroids
      this.armTurrets(true);
    }
    this.armTurrets(false);
    this.armRockets();
    this.ship.relaunch();
    this.clearSpace();
    this.state.change(STATE_PLAYING);
  }

  // One update of flying and mining. `locked` while returning: the controls do nothing, but
  // the ship drifts on and can still be harmed.
  play(input, locked) {
    const {
      ship, laser, asteroids, rockets, explosions, ore, cargo, debris, turrets,
    } = this;
    const alive = ship.active;
    if (!locked) laser.update(input, ship);
    ship.update(input, locked || laser.on, this.fleet);
    updateTough(this.tough, this.buildings.zone);
    updateAsteroids(asteroids);
    debris.update();
    if (collideShip(ship, asteroids, cargo, this.fleet, ore, this.random, this.zone)) debris.start(ship.x, ship.y);
    if (collideTurrets(ship, turrets, cargo)) debris.start(ship.x, ship.y);
    if (!locked && input.wasPressed(ACTION_FIRE)) launchRocket(rockets, ship, laser, this.fleet.rocketRange);
    updateExplosions(explosions, this.fleet.rings);
    updateOre(ore);
    collectOre(ore, ship, cargo, this.fleet.reach);
    updateRockets(rockets, asteroids, ore, this.fleet.rocketSpeed, turrets);
    blastRockets(rockets, asteroids, ore, this.random, this.tough, this.fleet.blastSize, this.zone);
    blastShip(ship, rockets, cargo, this.fleet.blastSize);
    updateEnemyRockets(this.enemyRockets, ship, asteroids, cargo);
    updateWaves(this.state, asteroids, this.random, ship, this.stats, this.tough, this.zone);
    startExplosions(explosions, rockets);
    const wait = this.stats.u8(STATS_TURRET_WAIT);
    if (wait !== 0) {
      this.stats.set8(STATS_TURRET_WAIT, wait - 1);
      if (wait === 1) arriveTurrets(turrets, this.buildings.zone, this.stats.u8(STATS_TURRETS), this.zone, this.random);
    }
    const left = this.stats.u8(STATS_TURRETS) - blastTurrets(turrets, rockets, explosions, this.fleet.blastSize, this.tough);
    this.stats.set8(STATS_TURRETS, left > 0 ? left : 0);
    updateTurrets(turrets, ship, this.enemyRockets, this.random);
    if (alive && !ship.active) explodeAt(explosions, ship.x, ship.y);
    this.showShip();
  }

  showShip() {
    this.stats.set8(STATS_FUEL, this.ship.fuelBar);
    this.stats.set8(STATS_HULL, this.ship.hull);
  }
}

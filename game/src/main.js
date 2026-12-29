// Start point. The street loads first, then the game starts on top of it.
import { world } from './street/street.js';
import { startGame } from './game/index.js';

startGame(world);

// What nobody can walk through in the places of src/landmarks: outlines on the map, with their height in .h
import { citadelBlocks } from './citadel.js';
import { mosqueBlocks } from './mosques.js';
export const landmarkWalls = () => [...citadelBlocks(), ...mosqueBlocks()];

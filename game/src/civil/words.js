// The lines of the Civil Status office that were added later, by their short name: W['abed-hi'] = { ar, en, line }. The text and who says it: content/civil-lines.json, ids that begin with cv-.
import words from '../../content/civil-lines.json';
import { hero } from '../ui/hero.js';
export const W = {}; for (const l of words) if (l.id.startsWith('cv-')) W[l.id.slice(3)] = { en: l.en, line: l, get ar() { return hero.id === 'woman' && l.arF ? l.arF : l.ar; } };

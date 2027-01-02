// Pay and car instalments, with the real numbers of Jordan (content/pay.json).
// One finished work shift stands for one week: it pays a quarter of the real month's salary. Every fourth shift one car instalment (of a month) is taken.
//   payday('rider')      call it once at the end of a shift. Any job in content/pay.json
//   plan(price)          { down, month, months, left } for a car bought in instalments
//   refuse(price, year)  why the bank says no, or '' when it says yes
import data from '../../content/pay.json';
import { wallet } from './wallet.js';
import { garage } from './garage.js';
import { hud } from '../ui/hud.js';
const L = data.loan, NOW = 2026;
let salary = 0; try { salary = parseFloat(localStorage.ammanSalary) || 0; } catch {}
export const shiftPay = (id) => Math.round(data.jobs[id].month / 4); // what a shift pays
let shifts = 0; try { shifts = parseInt(localStorage.ammanShifts, 10) || 0; } catch {}
export const untilDue = () => 4 - (shifts % 4);
export const orderPay = data.order;
export function plan(price) {
  const down = Math.round(price * L.down), left = Math.round((price - down) * (1 + (L.rate * L.months) / 12));
  return { down, months: L.months, month: Math.ceil(left / L.months), left };
}
export const owed = () => garage.cars.reduce((a, c) => a + (c.loan?.left > 0 ? c.loan.month : 0), 0);
export function refuse(price, year) {
  if (year && NOW - year > L.maxAge) return 'Too old for a loan: cash only';
  if (!salary) return 'Finish a work shift first: the bank asks for a salary';
  if (owed() + plan(price).month > salary * L.share) return `Your salary is ${salary} JD. The bank allows ${Math.max(0, Math.floor(salary * L.share - owed()))} JD a month`;
  return '';
}
// who else wants to know that a shift ended: src/jobs
export const onPay = [];
export function payday(id) {
  const j = data.jobs[id]; salary = j.month; try { localStorage.ammanSalary = salary; } catch {}
  wallet.earn(shiftPay(id), `One week as ${j.en.toLowerCase()}`); shifts++; try { localStorage.ammanShifts = shifts; } catch {}
  if (shifts % 4 === 0) for (const c of [...garage.cars]) {
    const l = c.loan; if (!(l?.left > 0)) continue; const due = Math.min(l.month, l.left);
    if (wallet.jd >= due && wallet.pay(due, 'Car instalment')) { l.left -= due; l.missed = 0; if (l.left <= 0) { delete c.loan; hud.toast('Mabrouk! Your car is fully paid', 'good'); } }
    else if ((l.missed = (l.missed ?? 0) + 1) >= L.missed) hud.toast(garage.remove(c.id) ? 'The bank took your car: 3 instalments missed' : 'The bank wants your car: 3 instalments missed', 'bad');
    else hud.toast(`You missed a car instalment. At ${L.missed} the bank takes the car`, 'bad');
  }
  garage.save();
  for (const f of onPay) f(id);
}

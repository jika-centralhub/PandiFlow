// Hanoucca : quel soir de la fête est-ce ? (la hanoukia de la boutique allume autant de bougies que de soirs)
// Le premier soir (au coucher du soleil, veille du 25 Kislev), d'après le calendrier hébraïque.
import { daysBetween, toISODate } from './dates.js';

const FIRST_EVENING = {
  2026: '2026-12-04',
  2027: '2027-12-24',
  2028: '2028-12-12',
  2029: '2029-12-01',
  2030: '2030-12-20',
};

// La date du 8e et dernier soir de Hanoucca si cette date tombe pendant la fête, sinon null : un thème
// Hanoucca lancé en cours de fête s'arrête avec elle (le lendemain soir, il n'y a plus de bougie à allumer)
export function hanouccaEnd(iso) {
  const n = hanouccaNight(iso);
  if (!n) return null;
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + (8 - n));
  return toISODate(d);
}

// Le soir de Hanoucca (1 à 8) de cette soirée (AAAA-MM-JJ, la date du soir), sinon 0. Hanoucca peut
// déborder sur janvier : on regarde aussi l'année d'avant.
export function hanouccaNight(eveningISO) {
  if (!eveningISO) return 0;
  const year = Number(String(eveningISO).slice(0, 4));
  for (const y of [year, year - 1]) {
    const first = FIRST_EVENING[y];
    if (!first) continue;
    const n = daysBetween(first, eveningISO) + 1;
    if (n >= 1 && n <= 8) return n;
  }
  return 0;
}

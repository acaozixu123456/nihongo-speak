import type { Season } from "./light";

// The time where the learner lives. hour: with its minutes, 17.5 for half past five.
export type When = { month: number; day: number; hour: number };
export const nowThere = (d = new Date()): When => {
  const [month, day, h, m] = d.toLocaleString("en-US", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tokyo" }).split(/\D+/).map(Number);
  return { month, day, hour: h + m / 60 };
};
// When the sun rises and sets in Tokyo, to within a few minutes.
export function sunAt(month: number, day: number): [rise: number, set: number] {
  const n = Math.round((month - 1) * 30.44) + day, rad = Math.PI / 180, lat = 35.7 * rad, tilt = -23.44 * rad * Math.cos(((n + 10) / 365) * 2 * Math.PI), b = ((n - 81) / 364) * 2 * Math.PI;
  const noon = 11.68 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const half = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(tilt)) / (Math.cos(lat) * Math.cos(tilt))) / rad / 15;
  return [noon - half, noon + half];
}

// The light of the hour it is.
export function lightAt({ month, day, hour: h }: When): Season {
  const [rise, set] = sunAt(month, day);
  return h < rise - 1.4 ? "tsuki" : h < rise + 0.3 ? "ake" : h < rise + 3 ? "asa" : h < set - 1.7 ? "hiru" : h < set + 0.1 ? "yuu" : h < set + 1.5 ? "yoi" : "tsuki";
}

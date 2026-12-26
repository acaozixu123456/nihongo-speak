import type { Season } from "./light";

// The light of the hour it is.
export const lightAt = (h: number): Season => (h < 4 ? "tsuki" : h < 6 ? "ake" : h < 9 ? "asa" : h < 15 ? "hiru" : h < 17 ? "yuu" : h < 19 ? "yoi" : "tsuki");

// Types shared by the browser and /api/result. Only numbers cross the wire: never the photo, never a season going up.
import type { Lab } from "./color";
import type { Traits } from "./classify";
import type { SeasonId } from "./palettes";

/** Everything the server needs to decide the season: measured numbers plus the quiz answers. */
export interface ResultPayload {
  skin: Lab;
  eyeL: number | null;
  hairL: number | null;
  /** Whether the photo's lighting was fine (it changes how much the quiz counts). */
  lightingOk: boolean;
  /** question id → option index */
  answers: Record<string, number>;
}

/** The unlocked result. Only /api/result produces it, and only for a user who has paid (or in free mode). */
export interface ResultOk {
  season: SeasonId;
  runnerUp: SeasonId;
  confidence: number;
  /** Season the photo alone would give (shown next to the blended one). */
  photoSeason: SeasonId;
  /** Photo traits blended with the quiz. */
  traits: Traits;
  answered: number;
}

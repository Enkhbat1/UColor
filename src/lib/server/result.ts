// Server-side result: validates the numbers the browser sends and decides the season.
// The decision rules (classify) never reach the browser; this is the only path that runs them.
import { QUESTIONS, combineTraits, scoreQuiz } from "../quiz";
import { computeTraits } from "../classify";
import { classify } from "./classify";
import type { ResultOk, ResultPayload } from "../resultTypes";

export const MAX_RESULT_BODY = 4096;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
const nullableNum = (v: unknown, lo: number, hi: number): number | null | undefined => (v === null ? null : num(v, lo, hi) ?? undefined);

/** Strict check of the browser's numbers. Null means the request is malformed. Builds fresh objects (no prototype tricks). */
export function parseResultPayload(raw: unknown): ResultPayload | null {
  if (!isObj(raw)) return null;
  const allowed = ["skin", "eyeL", "hairL", "lightingOk", "answers"];
  if (Object.keys(raw).some((k) => !allowed.includes(k))) return null;

  const s = raw.skin;
  if (!isObj(s) || Object.keys(s).some((k) => k !== "L" && k !== "a" && k !== "b")) return null;
  const L = num(s.L, 0, 100), a = num(s.a, -128, 128), b = num(s.b, -128, 128);
  if (L === null || a === null || b === null) return null;

  const eyeL = nullableNum(raw.eyeL, 0, 100), hairL = nullableNum(raw.hairL, 0, 100);
  if (eyeL === undefined || hairL === undefined) return null;
  if (typeof raw.lightingOk !== "boolean") return null;

  if (!isObj(raw.answers)) return null;
  const answers: Record<string, number> = {};
  const entries = Object.entries(raw.answers);
  if (entries.length > QUESTIONS.length) return null;
  for (const [id, i] of entries) {
    const q = QUESTIONS.find((x) => x.id === id);
    if (!q || typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= q.options.length) return null;
    answers[id] = i;
  }
  return { skin: { L, a, b }, eyeL, hairL, lightingOk: raw.lightingOk, answers };
}

/** The same pipeline the browser used to run: photo traits + quiz → blended traits → season. */
export function computeResult(p: ResultPayload): ResultOk {
  const photo = computeTraits(p.skin, p.eyeL, p.hairL);
  const quiz = scoreQuiz(p.answers);
  const traits = combineTraits(photo, quiz, p.lightingOk);
  const cls = classify(traits);
  return {
    season: cls.season, runnerUp: cls.runnerUp, confidence: cls.confidence,
    photoSeason: classify(photo).season, traits, answered: quiz.answered,
  };
}

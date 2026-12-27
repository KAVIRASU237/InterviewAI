import assert from "node:assert/strict";
import test from "node:test";

import {
    COACH_TTS_MAX_CHARS,
    prepareCoachTtsText,
    sanitizeTtsText,
} from "../src/lib/prep/coach-tts-text";

test("sanitizeTtsText normalizes curly quotes", () => {
  assert.equal(
    sanitizeTtsText("Beauty BA needs \u201cdeep communication\u201d skills"),
    'Beauty BA needs "deep communication" skills',
  );
});

test("prepareCoachTtsText truncates long coach feedback", () => {
  const long = "Clear, structured, and specific. ".repeat(80);
  const out = prepareCoachTtsText(long);
  assert.ok(out.length <= COACH_TTS_MAX_CHARS);
});

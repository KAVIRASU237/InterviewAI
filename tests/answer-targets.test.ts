import assert from "node:assert/strict";
import test from "node:test";

import { buildAnswerTarget } from "../src/lib/prep/answer-targets";

test("does not treat generic OPEN_ENDED questions as intro targets", () => {
  const target = buildAnswerTarget(
    "OPEN_ENDED",
    'Suppose a customer walks into the counter, looks hesitant, and says, "I am just looking." How would you engage her and uncover her needs?',
  );

  assert.equal(target.structure, "Service");
  assert.equal(target.structureLabel, "Service flow");
  assert.deepEqual(target.signals, ["Empathy", "Need probe", "Clear next step"]);
});

test("classifies product knowledge questions separately from service scenarios", () => {
  const target = buildAnswerTarget(
    "OPEN_ENDED",
    "Do you know our brand's core product line? Please name at least 3 series or products you are familiar with, and briefly describe their features and target customer.",
  );

  assert.equal(target.structure, "Knowledge");
  assert.equal(target.structureLabel, "Knowledge map");
  assert.deepEqual(target.signals, [
    "Key categories",
    "Features",
    "Best-fit customer",
  ]);
});

test("keeps true intro prompts on the intro target", () => {
  const target = buildAnswerTarget(
    "OPEN_ENDED",
    "Hello, please introduce yourself briefly and tell us why you are interested in this role.",
  );

  assert.equal(target.structure, "Intro");
  assert.equal(target.structureLabel, "Intro arc");
});

test("classifies choice questions as choice rationale targets", () => {
  const target = buildAnswerTarget(
    "SINGLE_CHOICE",
    "When working in a team, which approach is most effective?",
  );

  assert.equal(target.structure, "Choice");
  assert.equal(target.structureLabel, "Choice rationale");
  assert.deepEqual(target.signals, ["Selected option", "Reason", "Trade-off"]);
});

test("classifies closing prompts separately from behavioral stories", () => {
  const target = buildAnswerTarget(
    "OPEN_ENDED",
    "Is there anything else you would like to share about your leadership style or your approach to working with others that we haven't covered today?",
  );

  assert.equal(target.structure, "WrapUp");
  assert.equal(target.structureLabel, "Closing note");
  assert.deepEqual(target.signals, ["Extra signal", "Role fit", "Concise close"]);
});

test("an ML project walkthrough asking why choices were made uses a story target", () => {
  assert.equal(buildAnswerTarget("OPEN_ENDED", "Walk me through one ML project you owned end to end. Explain your modeling choices and why.").structure, "STAR");
});

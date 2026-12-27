import assert from "node:assert/strict";
import test from "node:test";

import {
    applyPrepScoreGuardrails,
    capPrepContentScore,
    hasScenarioDelivery,
    isCoachEchoOrMetaAnswer,
    isMetaPromptOrUiPlaceholderAnswer,
    overlapsPriorCoachFeedback,
} from "../src/lib/prep/answer-quality";
import { PREP_SUGGESTED_ANSWER_EMPTY_HINT } from "../src/lib/prep/ui-copy";

const situationalQuestion =
  'Suppose a customer walks into the counter, looks hesitant, and says, "I am just looking." How would you engage her and uncover her needs?';

const coachEchoAnswer =
  "Please think through how you would respond in this sales scenario and focus on demonstrating service awareness. Then transform your past customer needs analysis into skincare analysis or product recommendation logic.";

const inRoleAnswer =
  'When the customer walks in, I would greet her warmly and say, "Welcome! Take your time looking around, and let me know if you would like any help." Then I would observe what she lingers near, ask whether it is for herself or a gift, and recommend products based on her skin type.';

test("detects coach-echo meta answers without scenario delivery", () => {
  assert.equal(
    isCoachEchoOrMetaAnswer(coachEchoAnswer, situationalQuestion),
    true,
  );
  assert.equal(hasScenarioDelivery(coachEchoAnswer), false);
  assert.equal(hasScenarioDelivery(inRoleAnswer), true);
  assert.equal(
    isCoachEchoOrMetaAnswer(inRoleAnswer, situationalQuestion),
    false,
  );
});

test("caps inflated score when feedback says answer did not enter role", () => {
  const capped = capPrepContentScore(
    coachEchoAnswer,
    6,
    {
      score: 6,
      verdict: "Answer did not enter the role — give the direct response.",
      summary: "Your answer is still repeating advice.",
      strengths: ["Understood the need to transfer experience"],
    },
    { questionText: situationalQuestion },
  );
  assert.equal(capped, 3);
});

test("applyPrepScoreGuardrails clears strengths for low coach-echo scores", () => {
  const out = applyPrepScoreGuardrails(
    coachEchoAnswer,
    {
      score: 6,
      verdict: "Answer did not enter the role",
      summary: "Repeating advice without practicing it.",
      strengths: ["Understood the need to transfer experience"],
    },
    { questionText: situationalQuestion },
  );
  assert.equal(out.score, 3);
  assert.deepEqual(out.strengths, []);
});

test("detects UI placeholder / generate-sample-answer paste", () => {
  assert.equal(
    isMetaPromptOrUiPlaceholderAnswer(PREP_SUGGESTED_ANSWER_EMPTY_HINT),
    true,
  );
  const capped = applyPrepScoreGuardrails(
    PREP_SUGGESTED_ANSWER_EMPTY_HINT,
    {
      score: 9,
      verdict: "Professional and logically rigorous",
      summary: "You successfully transferred your care experience into beauty BA skills.",
      strengths: ["Accurately maps core needs"],
    },
    { questionText: "Please introduce yourself briefly." },
  );
  assert.equal(capped.score, 1);
  assert.deepEqual(capped.strengths, []);
});

test("detects overlap with prior coach feedback", () => {
  const priorSummary =
    "Think through how you would respond in this sales scenario and focus on demonstrating service awareness";
  assert.equal(
    overlapsPriorCoachFeedback(coachEchoAnswer, [
      {
        answerText: "Just looking.",
        feedbackSummary: priorSummary,
        feedbackImprovements: [
          "Get into role play and give a concrete script",
          "Organize the answer using the STAR method",
        ],
      },
    ]),
    true,
  );
});

test("capPrepContentScore does not penalize retries that reuse prior coach wording", () => {
  const revisedAnswer =
    "I worked with a customer with sensitive skin, analyzed her skin type using my past customer needs analysis, and recommended a hyaluronic acid product that helped close the sale.";
  const capped = capPrepContentScore(
    revisedAnswer,
    7,
    {
      score: 7,
      verdict: "Well-structured with strong transferability",
      summary: "You transferred your experience into the beauty sales scenario well.",
      strengths: ["Shows strong empathy"],
    },
    {
      questionText: "Share a time you closed a successful sale.",
      previousAttempts: [
        {
          answerText: "I helped a customer with allergies choose a product.",
          feedbackSummary:
            "Think through how you would use your customer needs analysis experience to recommend skincare products.",
          feedbackImprovements: ["Add specific product ingredients", "Quantify the sales result"],
        },
      ],
    },
  );
  assert.equal(capped, 7);

  const out = applyPrepScoreGuardrails(
    revisedAnswer,
    {
      score: 7,
      verdict: "Well-structured with strong transferability",
      summary: "You transferred your experience into the beauty sales scenario well.",
      strengths: ["Shows strong empathy"],
    },
    {
      questionText: "Share a time you closed a successful sale.",
      previousAttempts: [
        {
          answerText: "I helped a customer with allergies choose a product.",
          feedbackSummary:
            "Think through how you would use your customer needs analysis experience to recommend skincare products.",
          feedbackImprovements: ["Add specific product ingredients"],
        },
      ],
    },
  );
  assert.equal(out.score, 7);
  assert.deepEqual(out.strengths, ["Shows strong empathy"]);
});

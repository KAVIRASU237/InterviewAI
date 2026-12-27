import assert from "node:assert/strict";
import test from "node:test";

import { PROMPTS, type ResponsePromptParams } from "../server/voice-relay-prompts";

function basePromptParams(overrides: Partial<ResponsePromptParams> = {}): ResponsePromptParams {
  return {
    aiName: "Hiring Manager",
    title: "Beauty Brand BA Sales and Communication Interview",
    qNum: 1,
    totalQs: 8,
    qText: "What do you think is your biggest strength as a beauty BA?",
    qType: "TEXT",
    choiceInstruction: "",
    history: "Hiring Manager: What do you think is your biggest strength as a beauty BA?\nParticipant: Didn't I just list all my strengths? Why are you asking me again?",
    followUpInstruction: "You may ask at most 2 follow-ups.",
    nextToken: "[NEXT]",
    prevToken: "[PREV]",
    userTurns: 2,
    ...overrides,
  };
}

test("normal response prompt carries recent interviewer context and repetition recovery guidance", () => {
  const prompt = PROMPTS.response.normal(basePromptParams({
    recentInterviewerResponses: [
      "Thank you for sharing. So, what do you think is your biggest strength as a beauty BA?",
      "Your enthusiasm and experience are really compelling. So, what do you think is your biggest strength as a beauty BA?",
    ],
  })).en;

  assert.match(prompt, /Recent things you already said or asked/);
  assert.match(prompt, /do NOT repeat or re-ask/);
  assert.match(prompt, /points out that you repeated yourself/);
  assert.match(prompt, /biggest strength as a beauty BA/);
});

test("normal response prompt marks the latest interviewer prompt as answered", () => {
  const prompt = PROMPTS.response.normal(basePromptParams({
    qText: "What are your strengths and qualities in the beauty industry?",
    history: "Hiring Manager: Thank you for sharing. So, what are your strengths and qualities in the beauty industry?\nParticipant: My strengths are strong communication, understanding customer pain points, and converting shoppers.",
    latestInterviewerPrompt: "Thank you for sharing. So, what are your strengths and qualities in the beauty industry?",
    latestParticipantAnswer: "My strengths are strong communication, understanding customer pain points, and converting shoppers.",
  })).en;

  assert.match(prompt, /You just asked/);
  assert.match(prompt, /participant's latest utterance/);
  assert.match(prompt, /already answered the original question/);
  assert.match(prompt, /do not re-ask the same question/);
});

test("the last question tells the interviewer nothing follows it", () => {
  // Q5 of 5 used to close with "let's move forward to the next part of our
  // discussion", promising a question that does not exist.
  const prompt = PROMPTS.response.normal(basePromptParams({
    qNum: 5,
    totalQs: 5,
    isLastQuestion: true,
  })).en;

  assert.match(prompt, /FINAL question \(5 of 5\)/);
  assert.match(prompt, /nothing follows it/);
  assert.match(prompt, /next part of our discussion/);
  assert.match(prompt, /there is no next question/);
  // The relay speaks its own wrap-up and farewell after the question closes.
  assert.match(prompt, /do NOT say the full goodbye yourself/);
});

test("mid-interview questions carry no last-question notice", () => {
  const prompt = PROMPTS.response.normal(basePromptParams({
    qNum: 2,
    totalQs: 5,
    isLastQuestion: false,
  })).en;

  assert.doesNotMatch(prompt, /FINAL question/);
  assert.doesNotMatch(prompt, /nothing follows it/);
});

test("an unspecified position is treated as mid-interview", () => {
  const prompt = PROMPTS.response.normal(basePromptParams()).en;
  assert.doesNotMatch(prompt, /FINAL question/);
});

test("the last-question notice reaches coding and whiteboard questions too", () => {
  const prompt = PROMPTS.response.codingWb(basePromptParams({
    qNum: 3,
    totalQs: 3,
    qType: "CODING",
    isLastQuestion: true,
  })).en;

  assert.match(prompt, /FINAL question \(3 of 3\)/);
  assert.match(prompt, /there is no next question/);
});

test("follow-up budget lines stop implying a next question on the last one", () => {
  const lastQ = { isLastQuestion: true };
  const midQ = { isLastQuestion: false };

  for (const instruction of [
    PROMPTS.followUp.oneLeft("[NEXT]", lastQ),
    PROMPTS.followUp.remaining(2, "[NEXT]", lastQ),
  ]) {
    assert.match(instruction.en, /this is the last question/i);
    assert.match(instruction.en, /not say you are moving on to the next question/);
  }

  for (const instruction of [
    PROMPTS.followUp.oneLeft("[NEXT]", midQ),
    PROMPTS.followUp.remaining(2, "[NEXT]", midQ),
  ]) {
    assert.doesNotMatch(instruction.en, /last question/i);
  }
});

test("skipping the last question does not announce a next question", () => {
  const lastQ = PROMPTS.followUp.skipOverride("[NEXT]", { isLastQuestion: true });
  assert.match(lastQ.en, /LAST question/);
  assert.match(lastQ.en, /Do NOT say you are moving to the next question/);
  assert.match(lastQ.en, /do NOT deliver the full goodbye yourself/);

  const midQ = PROMPTS.followUp.skipOverride("[NEXT]", { isLastQuestion: false });
  assert.match(midQ.en, /move on to the next question/);
  assert.doesNotMatch(midQ.en, /LAST question/);
});

test("awaitingAnswer keeps the interviewer on the question until it is actually answered", () => {
  const en = PROMPTS.followUp.awaitingAnswer("[NEXT]").en;
  assert.match(en, /has not actually answered/);
  assert.match(en, /greeting/);
  assert.match(en, /repeat the question/);
  assert.match(en, /Do NOT add \[NEXT\]/);
});

test("normal response prompt defaults to moving on after a direct answer", () => {
  const prompt = PROMPTS.response.normal(basePromptParams({
    qText: "What are your strengths in beauty product sales and customer communication?",
    history: "Hiring Manager: What are your strengths in beauty product sales and customer communication?\nParticipant: My sales and communication strengths come from two years of experience, product knowledge, honest communication, understanding customer pain points, and converting shoppers.",
    latestInterviewerPrompt: "What are your strengths in beauty product sales and customer communication?",
    latestParticipantAnswer: "My sales and communication strengths come from two years of experience, product knowledge, honest communication, understanding customer pain points, and converting shoppers.",
    userTurns: 4,
  })).en;

  assert.match(prompt, /directly addressed your question/);
  assert.match(prompt, /default to briefly acknowledging and moving to the next question/);
  assert.match(prompt, /only when a key requirement is still clearly missing/);
});

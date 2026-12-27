import assert from "node:assert/strict";
import test from "node:test";

import {
    activeSpeechHoldAction,
    collapseInternalAsrRepetitions,
    countFollowUpsSpent,
    finalizeTurnBudgetResponse,
    hasAnsweredCurrentQuestion,
    isAsrRollingRevision,
    isUserEndRequest,
    isUserSkipRequest,
    mergeAsrSegments,
    playbackAckFallbackMs,
    questionAwaitingSummary,
    responseInvitesUserReply,
    shouldHoldBargeInInterimForFinal,
    shouldSuppressAnsweredAsrFinal,
    trimCrossTurnOverlap,
} from "../server/voice-relay-helpers";
import { maxFollowUpsForDepth } from "../src/lib/follow-up-depth";

/** Replays a question the way the relay sees it: the announcement is untracked,
 *  then user finals and the interviewer replies the participant heard in full. */
function turnBudgetAfter(
  depth: string,
  transcript: Array<{ role: "user" | "assistant"; text: string }>,
  userTurns: number,
): number {
  return (
    maxFollowUpsForDepth(depth) -
    countFollowUpsSpent({ transcript, userTurns })
  );
}

test("explicit interview end requests are not treated as skip-to-next requests", () => {
  const text = "No, I cannot. So we end the interview now.";

  assert.equal(isUserEndRequest(text), true);
  assert.equal(isUserSkipRequest(text), false);
});

test("active speech rotates a stale ASR session instead of committing a partial utterance", () => {
  assert.equal(
    activeSpeechHoldAction({
      micStillActive: true,
      heldForMs: 60_000,
      maxHoldMs: 60_000,
    }),
    "rotate",
  );
  assert.equal(
    activeSpeechHoldAction({
      micStillActive: false,
      heldForMs: 60_000,
      maxHoldMs: 60_000,
    }),
    "release",
  );
});

test("ASR rotation recovery keeps a carried turn open through a brief activity gap", () => {
  assert.equal(
    activeSpeechHoldAction({
      micStillActive: false,
      heldForMs: 600,
      maxHoldMs: 60_000,
      rotationRecoveryActive: true,
    }),
    "hold",
  );
  assert.equal(
    activeSpeechHoldAction({
      micStillActive: false,
      heldForMs: 3_000,
      maxHoldMs: 60_000,
      rotationRecoveryActive: false,
    }),
    "release",
  );
});

test("legacy playback fallback excludes TTS time-to-first-byte", () => {
  const sixteenSecondsOfPcm = 16 * 48_000;

  assert.equal(playbackAckFallbackMs(sixteenSecondsOfPcm, 15_000), 2_000);
  assert.equal(playbackAckFallbackMs(sixteenSecondsOfPcm, 0), 17_000);
  assert.equal(playbackAckFallbackMs(0, 0), 1_500);
});

test("long answers mentioning 'interview' as a topic are not treated as end requests", () => {
  const answers = [
    "Yeah. So i had two challenges. Number one was to reduce latency and number two was to finish the interview process faster.",
    "The main challenge was to end the interview session gracefully when the user disconnects unexpectedly from the platform.",
    "I built a system that can automatically stop the interview if the candidate leaves and then resume it later.",
    "Yes, i recently built a ai interview platform and had some technical challenges. The hard part was to terminate the interview cleanly.",
  ];

  for (const text of answers) {
    assert.equal(isUserEndRequest(text), false, `should not end on: "${text.slice(0, 60)}..."`);
  }
});

test("genuine end requests at the tail of longer utterances are still detected", () => {
  assert.equal(
    isUserEndRequest("I think I covered everything about the latency and NLP challenges. That's all."),
    true,
  );
  assert.equal(
    isUserEndRequest("I discussed the two main issues with the platform architecture. I'm done."),
    true,
  );
});

test("explicit next-question requests still count as skip intent", () => {
  assert.equal(isUserSkipRequest("Let's move on to the next question."), true);
  assert.equal(isUserEndRequest("Let's move on to the next question."), false);
});

test("done with this question is next-question intent, not end interview", () => {
  const text =
    "Ok. I think i'm done with this question. Let's move on to the next one.";

  assert.equal(isUserEndRequest(text), false);
  assert.equal(isUserSkipRequest(text), true);
});

test("done with the interview still ends the session", () => {
  assert.equal(isUserEndRequest("I'm done with the interview."), true);
  assert.equal(isUserSkipRequest("I'm done with the interview."), false);
});

test("indirect English invitations to continue keep the conversational floor open", () => {
  assert.equal(
    responseInvitesUserReply(
      "Thank you for sharing. If you have any other experiences or examples that showcase your communication skills, I would appreciate hearing about them.",
    ),
    true,
  );
});

test("invitation with 'bring it up' or 'if there is anything' is detected", () => {
  assert.equal(
    responseInvitesUserReply(
      "I understand that you've shared all you can about your recent projects. If there's anything else you'd like to discuss regarding your experience or skills, please feel free to bring it up.",
    ),
    true,
  );
});

test("short wrap-up acknowledgements do not look like reply invitations", () => {
  assert.equal(
    responseInvitesUserReply("Thank you for sharing. Let's move on to the next question."),
    false,
  );
});

test("turn budget finalizer replaces over-limit follow-up questions with transition", () => {
  assert.deepEqual(
    finalizeTurnBudgetResponse({
      response: "I see. So what do you know about our beauty products? [NEXT]",
      nextToken: "[NEXT]",
      mustAdvance: true,
      keepsConversationOpen: true,
      transitionResponse: "Thank you for sharing.",
    }),
    {
      response: "Thank you for sharing. [NEXT]",
      changed: true,
    },
  );
});

test("turn budget finalizer leaves normal follow-ups untouched before limit", () => {
  assert.deepEqual(
    finalizeTurnBudgetResponse({
      response: "Could you give me a concrete example?",
      nextToken: "[NEXT]",
      mustAdvance: false,
      keepsConversationOpen: true,
      transitionResponse: "Thank you for sharing.",
    }),
    {
      response: "Could you give me a concrete example?",
      changed: false,
    },
  );
});

test("moderate depth runs out of follow-ups after the second one, not the seventh", () => {
  const transcript: Array<{ role: "user" | "assistant"; text: string }> = [];

  transcript.push({ role: "user", text: "Here is my answer to the first question." });
  assert.equal(turnBudgetAfter("MODERATE", transcript, 1), 2);

  transcript.push({ role: "assistant", text: "Can you give a concrete example?" });
  transcript.push({ role: "user", text: "Sure, at my last company we..." });
  assert.equal(turnBudgetAfter("MODERATE", transcript, 2), 1);

  transcript.push({ role: "assistant", text: "How did you measure the impact?" });
  transcript.push({ role: "user", text: "We tracked adoption weekly." });
  assert.equal(turnBudgetAfter("MODERATE", transcript, 3), 0);
});

test("light depth allows no follow-ups and deep depth allows five", () => {
  assert.equal(maxFollowUpsForDepth("LIGHT"), 0);
  assert.equal(maxFollowUpsForDepth("DEEP"), 5);
});

test("research questions get more headroom but still rank by configured depth", () => {
  assert.ok(
    maxFollowUpsForDepth("MODERATE", "RESEARCH") > maxFollowUpsForDepth("MODERATE"),
  );
  assert.ok(
    maxFollowUpsForDepth("MODERATE", "RESEARCH") <
      maxFollowUpsForDepth("DEEP", "RESEARCH"),
  );
});

test("unrecognized follow-up depths fall back to the column default", () => {
  assert.equal(maxFollowUpsForDepth("medium"), maxFollowUpsForDepth("MODERATE"));
  assert.equal(maxFollowUpsForDepth(undefined), maxFollowUpsForDepth("MODERATE"));
});

test("ASR finals split from one answer do not each burn a follow-up", () => {
  // One spoken answer arriving as three finals, with the interviewer's replies
  // to the first two cut short by the participant continuing to talk.
  const transcript = [
    { role: "user" as const, text: "So the main challenge was latency." },
    { role: "user" as const, text: "Reliability." },
    { role: "user" as const, text: "And graceful degradation when infra is down." },
    { role: "assistant" as const, text: "How did you address the latency?" },
  ];

  assert.equal(countFollowUpsSpent({ transcript, userTurns: 3 }), 1);
});

test("a question still advances when every follow-up gets barged in on", () => {
  const transcript = Array.from({ length: 8 }, () => ({ role: "user" as const }));

  assert.ok(countFollowUpsSpent({ transcript, userTurns: 8 }) >= 2);
});

test("greetings and repeat requests do not count as answering the question", () => {
  assert.equal(
    hasAnsweredCurrentQuestion({
      transcript: [{ role: "user", text: "Hi, can you hear me?" }],
      userTurns: 1,
    }),
    false,
  );

  assert.equal(
    hasAnsweredCurrentQuestion({
      transcript: [
        { role: "user", text: "Hi, can you hear me?" },
        { role: "assistant", text: "Yes, I can hear you clearly." },
        {
          role: "user",
          text: "Great. I led the deployment team at my last company for about three years.",
        },
      ],
      userTurns: 2,
    }),
    true,
  );
});

test("terse answers still let the interview move on after a couple of turns", () => {
  assert.equal(
    hasAnsweredCurrentQuestion({
      transcript: [
        { role: "user", text: "Not really." },
        { role: "user", text: "No." },
        { role: "user", text: "Nope." },
      ],
      userTurns: 3,
    }),
    true,
  );
});

test("ASR merge treats punctuation-only hypothesis revisions as duplicates", () => {
  assert.equal(
    mergeAsrSegments(
      "I deployed a CDN service.",
      "I deployed a c d n service",
    ),
    "I deployed a CDN service.",
  );
});

test("ASR merge replaces overlapping rolling hypotheses instead of appending them", () => {
  assert.equal(
    mergeAsrSegments(
      "So, um, in terms of latency issue, what i did was, um, i, uh, first i hosted all",
      "So um in terms of latency issue what I did was I first hosted all of my services within the US region",
    ),
    "So um in terms of latency issue what I did was I first hosted all of my services within the US region",
  );
});

test("ASR merge appends true continuations", () => {
  assert.equal(
    mergeAsrSegments(
      "I first hosted all of my services",
      "within the US region because most users are there",
    ),
    "I first hosted all of my services within the US region because most users are there",
  );
});

test("ASR merge replaces short rolling revisions instead of accumulating false branches", () => {
  const chunks = [
    "Robot.",
    "Robot and.",
    "Robot and the.",
    "Robot and ai is.",
    "Robot and ai is the same situation.",
    "Robot and ai is the same situation regarding the.",
  ];

  const merged = chunks.reduce((acc, chunk) => mergeAsrSegments(acc, chunk), "");

  assert.equal(merged, "Robot and ai is the same situation regarding the.");
});

test("ASR merge replaces near-identical revisions with inserted article", () => {
  assert.equal(
    mergeAsrSegments(
      "Yes, i recently developed ai interview platform.",
      "Yes, i recently developed a ai interview platform.",
    ),
    "Yes, i recently developed a ai interview platform.",
  );
});

test("ASR merge collapses adjacent repeated sentence revisions", () => {
  assert.equal(
    mergeAsrSegments(
      "",
      "We also deployed c d. We also deployed c d n. Service, which allows our users to download media files faster.",
    ),
    "We also deployed c d n. Service, which allows our users to download media files faster.",
  );
});

test("ASR merge extends rolling hypotheses without repeating prefixes", () => {
  const chunks = [
    "I think a good product first needs to be functional.",
    "That means",
    "That means, for example,",
    "That means, for example, your whole package",
    "That means, for example, your whole package and the texture of the product",
    "That means, for example, your whole package and the texture of the product can give consumers a luxury premium experience, which is great.",
  ];

  const merged = chunks.reduce((acc, chunk) => mergeAsrSegments(acc, chunk), "");

  assert.equal(
    merged,
    "I think a good product first needs to be functional. That means, for example, your whole package and the texture of the product can give consumers a luxury premium experience, which is great.",
  );
});

test("ASR merge collapses repeated spans inside a single final", () => {
  assert.equal(
    mergeAsrSegments(
      "",
      "First, I want to explain that the product is reasonable. Second, I want to appeal to emotion because every customer has her own challenges at every age and should never give up pursuing beauty. Let me be direct: if you do not buy now, this promotion ends. Let me be direct: if you do not buy now, this promotion ends.",
    ),
    "First, I want to explain that the product is reasonable. Second, I want to appeal to emotion because every customer has her own challenges at every age and should never give up pursuing beauty. Let me be direct: if you do not buy now, this promotion ends.",
  );
});

test("ASR rolling revision detects late expansions", () => {
  assert.equal(
    isAsrRollingRevision(
      "I think a good product needs to be functional.",
      "I think a good product needs to be more functional.",
    ),
    true,
  );

  assert.equal(
    isAsrRollingRevision(
      "I think a good product needs to be functional.",
      "My strength in communication and sales is understanding customers.",
    ),
    false,
  );
});

test("ASR rolling revision detects approximate contained tails", () => {
  assert.equal(
    isAsrRollingRevision(
      "We can improve the store layout and promotion activities to attract more traffic into the store and conversion depends on how precisely we control product claims for consumers, and this point can satisfy them and make them want to buy, and cross selling can also increase the bundle sales rate.",
      "promotion activities to attract more traffic into the store and conversion depends on how precisely we control product claims for shoppers, and this point can satisfy them",
    ),
    true,
  );
});

test("answered ASR final suppresses duplicate tail before publishing", () => {
  assert.equal(
    shouldSuppressAnsweredAsrFinal(
      "I think the difference between the local models and the cloud models is how they handle latency when the user is speaking quickly during an interview",
      "the cloud models is how they handle latency when the user is speaking quickly during an interview",
    ),
    true,
  );
});

test("answered ASR final does not suppress additive continuation after barge-in", () => {
  assert.equal(
    shouldSuppressAnsweredAsrFinal(
      "Yes, i tried. The difference. Um, llm services in a such as the ones from openai cloud, minimax, kimi, et cetera, to identify the best models for um. As for llm and then.",
      "Uh, at the same time, i'll also try out fine tuning the prompts, deploying tools for the models in order to improve the performance.",
    ),
    false,
  );
});

test("short answered acknowledgement does not suppress a later full answer with the same prefix", () => {
  const acknowledgement = "Yes.";
  const fullAnswer =
    "Yes. And so I think communication means communicating technical tradeoffs clearly to people.";

  assert.equal(
    shouldSuppressAnsweredAsrFinal(acknowledgement, fullAnswer),
    false,
  );
  assert.equal(
    isAsrRollingRevision(acknowledgement, fullAnswer),
    true,
    "A pending ASR hypothesis should still expand before the assistant has answered",
  );
});

test("short answered acknowledgement still suppresses an exact replay", () => {
  assert.equal(
    shouldSuppressAnsweredAsrFinal("Yes.", "Yes."),
    true,
  );
});

test("barge-in interim is held for a final transcript instead of promoted immediately", () => {
  assert.equal(
    shouldHoldBargeInInterimForFinal({
      text: "This symptom",
      definite: false,
      ttsSpeaking: true,
      endingInterview: false,
    }),
    true,
  );

  assert.equal(
    shouldHoldBargeInInterimForFinal({
      text: "My strength in communication and sales is understanding customers.",
      definite: true,
      ttsSpeaking: true,
      endingInterview: false,
    }),
    false,
  );

  assert.equal(
    shouldHoldBargeInInterimForFinal({
      text: "My strength in communication and sales is understanding customers.",
      definite: false,
      ttsSpeaking: false,
      endingInterview: false,
    }),
    false,
  );
});

test("questionAwaitingSummary returns the question being answered mid-interview", () => {
  const questions = [{ text: "Q1" }, { text: "Q2" }, { text: "Q3" }];

  assert.deepEqual(questionAwaitingSummary(questions, 0, 2), { text: "Q1" });
  assert.deepEqual(questionAwaitingSummary(questions, 2, 4), { text: "Q3" });
});

test("questionAwaitingSummary has nothing to attribute once the wrap-up starts", () => {
  const questions = [{ text: "Q1" }, { text: "Q2" }];

  // After the last question the relay leaves the index one past the end while
  // "anything else to add?" is answered, and Q2's summary is already recorded.
  assert.equal(questionAwaitingSummary(questions, questions.length, 2), null);
  assert.equal(questionAwaitingSummary(questions, 99, 2), null);
});

test("questionAwaitingSummary skips an empty transcript", () => {
  assert.equal(questionAwaitingSummary([{ text: "Q1" }], 0, 0), null);
});

test("ending the interview from the wrap-up window has no question to summarize", () => {
  // Regression: the participant answering "anything else to add?" with a phrase
  // that reads as an end request used to throw on `currentQ.text`, which
  // stranded the farewell and left the session stuck IN_PROGRESS.
  const questions = [{ text: "Tell me about a tough customer." }];
  const closing = "No, that's all from my side.";
  assert.equal(isUserEndRequest(closing), true);

  const wrapUpTranscript = [
    { role: "assistant" as const, text: "Is there anything else you'd like to add?" },
    { role: "user" as const, text: closing },
  ];

  assert.equal(
    questionAwaitingSummary(questions, questions.length, wrapUpTranscript.length),
    null,
  );
});

test("collapseInternalAsrRepetitions removes rolling revisions with changed first word", () => {
  const garbled =
    "Art? Arthur and then second was to improve the natural. Artificial, and then second was to improve the naturalness of the. Arthur, and then second was to improve the naturalness of the.";
  const cleaned = collapseInternalAsrRepetitions(garbled);
  const occurrences = (cleaned.match(/and then second was to improve/g) || []).length;
  assert.equal(occurrences, 1, `Expected single occurrence, got ${occurrences} in: "${cleaned}"`);
  assert.ok(
    cleaned.includes("second was to improve the naturalness"),
    `Expected cleaned text to keep the best revision, got: "${cleaned}"`,
  );
});

test("trimCrossTurnOverlap trims barge-in that overlaps with previous turn tail", () => {
  const prev =
    "Yeah, so regarding the latency issue, i did two things. Number one was to host all services in the us region. And then secondly, i also deployed cdn service which allows our users to.";
  const incoming =
    "And service which allows our users to download the media files at much faster speed.";
  const result = trimCrossTurnOverlap(prev, incoming);
  assert.ok(!result.toLowerCase().includes("allows our users to"), `should trim overlap: "${result}"`);
  assert.ok(result.toLowerCase().includes("download"), `should keep continuation: "${result}"`);
});

test("trimCrossTurnOverlap preserves non-overlapping text", () => {
  const prev = "I worked on reducing latency in the system.";
  const incoming = "The second challenge was improving audio quality.";
  assert.equal(trimCrossTurnOverlap(prev, incoming), incoming);
});

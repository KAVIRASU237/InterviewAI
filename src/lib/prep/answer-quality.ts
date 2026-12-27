import { PREP_UI_PLACEHOLDER_ANSWERS } from "@/lib/prep/ui-copy";

/** Detect whether text contains Latin-script content. */
export function detectAnswerLanguage(text: string): "en" | null {
  const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
  return latin >= 3 ? "en" : null;
}

/** Language for coach feedback / TTS. */
export function resolvePrepResponseLanguage(): string {
  return "en";
}

const NON_SUBSTANTIVE_PATTERNS: RegExp[] = [
  /^(hi|hello|hey)[,.]?\s*(can you hear|are you there|testing)/i,
  /^testing[!.]?$/i,
  /^test[!.]?$/i,
  /can you hear me/i,
  /are you there/i,
  /\b(?:mic|microphone)\s*(?:test|check|testing)\b/i,
  /^(?:testing\s+)?(?:my\s+)?(?:mic|microphone)[!.?]?$/i,
];

/** True when the candidate did not attempt to answer the interview question. */
export function isNonSubstantiveAnswer(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  const normalized = trimmed.replace(/\s+/g, " ");
  if (NON_SUBSTANTIVE_PATTERNS.some((p) => p.test(normalized))) {
    return true;
  }

  // Very short meta / check-in without interview content
  if (trimmed.length <= 24) {
    const metaHints = /hear|test|hello|mic|say something/i;
    const interviewHints = /beauty|role|team|result|experience|project/i;
    if (metaHints.test(trimmed) && !interviewHints.test(trimmed)) {
      return true;
    }
  }

  return false;
}

const COACH_ECHO_PATTERNS: RegExp[] = [
  /please (re)?think (about|through)/i,
  /focus on demonstrating/i,
  /transform.{0,20}into/i,
  /service awareness/i,
  /role[- ]?play/i,
  /instead of (actually )?(practicing|answering)/i,
  /repeating (the )?(suggestion|feedback|coach)/i,
  /did not enter (the )?role/i,
];

const META_PROMPT_ANSWER_PATTERNS: RegExp[] = [
  /^generate\s+(a\s+)?sample\s+answer/i,
  /^write\s+(me\s+)?(a\s+)?sample\s+answer/i,
  /^create\s+(a\s+)?sample\s+answer/i,
  /^show\s+(me\s+)?(the\s+)?suggested\s+answer/i,
  /grounded\s+in\s+your\s+(jd|resume|job\s+description)/i,
  /sample\s+answer\s+(for|based\s+on|grounded)/i,
  /suggested\s+answer\s+(for|based\s+on|please)/i,
  /please\s+generate\s+(a\s+)?(sample\s+)?answer/i,
];

const ANSWER_SUBSTANCE_MARKERS: RegExp[] = [
  /\b(I am|I'm|I have|I worked|my name is|my experience)\b/i,
];

const SITUATIONAL_QUESTION_PATTERNS: RegExp[] = [
  /suppose a customer/i,
  /walks? into (the )?(counter|store)/i,
  /just (looking|browsing)/i,
];

const SCENARIO_DELIVERY_PATTERNS: RegExp[] = [
  /I would (say|start|approach|greet)/i,
  /I('d| will) (tell|ask|offer|say)/i,
  /"[^"]{12,}"/,
];

const POOR_ATTEMPT_FEEDBACK_PATTERNS: RegExp[] = [
  /did not (answer|enter)/i,
  /off[- ]?topic/i,
  /repeating/i,
  /meta\b/i,
  /not a direct/i,
];

export type PriorAttemptForScoring = {
  answerText: string;
  feedbackSummary: string;
  feedbackImprovements?: string[];
};

function normalizeAnswerForMatch(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/** UI placeholder or a request for the AI to write an answer — not the candidate's response. */
export function isMetaPromptOrUiPlaceholderAnswer(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  const norm = normalizeAnswerForMatch(trimmed);
  for (const placeholder of PREP_UI_PLACEHOLDER_ANSWERS) {
    if (norm === normalizeAnswerForMatch(placeholder)) return true;
  }

  if (META_PROMPT_ANSWER_PATTERNS.some((p) => p.test(trimmed))) {
    return true;
  }

  const asksAi =
    /^(generate|write|create|give\s+me|show\s+me|please\s+(generate|write))/i.test(
      trimmed,
    ) &&
    /sample\s+answer|suggested\s+answer|jd|resume|job\s+description/i.test(
      trimmed,
    );
  if (asksAi && !ANSWER_SUBSTANCE_MARKERS.some((p) => p.test(trimmed))) {
    return true;
  }

  return false;
}

/** True when the text is not a genuine self-introduction / scenario response. */
export function lacksInterviewSubstance(answerText: string): boolean {
  if (isMetaPromptOrUiPlaceholderAnswer(answerText)) return true;
  const trimmed = answerText.trim();
  if (trimmed.length < 20) return true;
  if (ANSWER_SUBSTANCE_MARKERS.some((p) => p.test(trimmed))) return false;
  if (
    /generate|sample answer|suggested answer|write me|show me/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  return trimmed.length < 90;
}

export function isSituationalQuestion(questionText?: string): boolean {
  const q = questionText?.trim() ?? "";
  if (!q) return false;
  return SITUATIONAL_QUESTION_PATTERNS.some((p) => p.test(q));
}

/** Candidate spoke in-role with concrete scenario actions or script. */
export function hasScenarioDelivery(answerText: string): boolean {
  const trimmed = answerText.trim();
  if (!trimmed) return false;
  return SCENARIO_DELIVERY_PATTERNS.some((p) => p.test(trimmed));
}

/** Meta commentary or echo of coach tips — not an actual interview answer. */
export function isCoachEchoOrMetaAnswer(
  answerText: string,
  questionText?: string,
): boolean {
  if (isNonSubstantiveAnswer(answerText)) return false;
  if (isMetaPromptOrUiPlaceholderAnswer(answerText)) return true;

  const trimmed = answerText.trim();
  if (hasScenarioDelivery(trimmed)) return false;

  const coachHits = COACH_ECHO_PATTERNS.filter((p) => p.test(trimmed)).length;
  const instructive =
    /please|should|need to|focus|transform|principle|demonstrate|consider|reflect/i.test(trimmed) &&
    !hasScenarioDelivery(trimmed);

  if (coachHits >= 2) return true;
  if (coachHits >= 1 && instructive) return true;

  if (
    isSituationalQuestion(questionText) &&
    instructive &&
    !hasScenarioDelivery(trimmed)
  ) {
    return true;
  }

  return false;
}

function sharesSignificantTextOverlap(
  answerNorm: string,
  otherText: string,
  minLen: number,
): boolean {
  const otherNorm = normalizeForOverlap(otherText);
  if (otherNorm.length < minLen || answerNorm.length < minLen) return false;
  const shorter = answerNorm.length <= otherNorm.length ? answerNorm : otherNorm;
  const longer = answerNorm.length > otherNorm.length ? answerNorm : otherNorm;
  const maxLen = Math.min(shorter.length, 96);
  for (let len = maxLen; len >= minLen; len--) {
    for (let i = 0; i <= shorter.length - len; i++) {
      if (longer.includes(shorter.slice(i, i + len))) return true;
    }
  }
  return false;
}

function normalizeForOverlap(text: string): string {
  return text
    .replace(/\s+/g, "")
    .replace(
      /[,.!?;:'"()\[\]\-·…—]/g,
      "",
    )
    .toLowerCase();
}

/** Answer largely copies prior attempt feedback or improvements. */
export function overlapsPriorCoachFeedback(
  answerText: string,
  previousAttempts?: PriorAttemptForScoring[],
): boolean {
  if (!previousAttempts?.length) return false;
  const answerNorm = normalizeForOverlap(answerText);
  if (answerNorm.length < 16) return false;

  for (const attempt of previousAttempts) {
    const sources = [
      attempt.feedbackSummary,
      ...(attempt.feedbackImprovements ?? []),
      attempt.answerText,
    ].filter(Boolean);

    for (const source of sources) {
      if (sharesSignificantTextOverlap(answerNorm, source, 18)) {
        return true;
      }
    }
  }

  return false;
}

export function feedbackIndicatesPoorAttempt(feedback: {
  verdict?: string;
  summary?: string;
}): boolean {
  const blob = `${feedback.verdict ?? ""} ${feedback.summary ?? ""}`;
  return POOR_ATTEMPT_FEEDBACK_PATTERNS.some((p) => p.test(blob));
}

export type PrepFeedbackScoreFields = {
  score: number;
  verdict: string;
  summary: string;
  strengths: string[];
};

export type PrepScoreGuardrailContext = {
  questionText?: string;
  previousAttempts?: PriorAttemptForScoring[];
};

/** Cap inflated LLM scores for meta / coach-echo answers. */
export function capPrepContentScore(
  answerText: string,
  score: number,
  feedback: PrepFeedbackScoreFields,
  ctx?: PrepScoreGuardrailContext,
): number {
  let cap = 10;

  if (isNonSubstantiveAnswer(answerText)) cap = Math.min(cap, 2);
  if (isMetaPromptOrUiPlaceholderAnswer(answerText)) {
    cap = Math.min(cap, 1);
  } else if (lacksInterviewSubstance(answerText)) {
    cap = Math.min(cap, 2);
  }
  if (isCoachEchoOrMetaAnswer(answerText, ctx?.questionText)) {
    cap = Math.min(cap, 3);
  }
  if (feedbackIndicatesPoorAttempt(feedback)) {
    cap = Math.min(cap, 3);
  }
  if (
    isSituationalQuestion(ctx?.questionText) &&
    !hasScenarioDelivery(answerText) &&
    !isNonSubstantiveAnswer(answerText)
  ) {
    const looksLikePlan =
      /please|should|need to|focus|transform|principle|consider|reflect/i.test(answerText) &&
      !hasScenarioDelivery(answerText);
    if (looksLikePlan) cap = Math.min(cap, 3);
  }

  return Math.min(Math.max(1, score), cap);
}

export function applyPrepScoreGuardrails<
  T extends PrepFeedbackScoreFields,
>(answerText: string, feedback: T, ctx?: PrepScoreGuardrailContext): T {
  const capped = capPrepContentScore(answerText, feedback.score, feedback, ctx);
  const strengths =
    capped <= 3 &&
    (isMetaPromptOrUiPlaceholderAnswer(answerText) ||
      lacksInterviewSubstance(answerText) ||
      isCoachEchoOrMetaAnswer(answerText, ctx?.questionText) ||
      feedbackIndicatesPoorAttempt(feedback))
      ? []
      : feedback.strengths;

  return { ...feedback, score: capped, strengths };
}

/** Rough score when structured LLM JSON is unavailable. */
export function buildMetaPromptFeedback() {
  return {
    score: 1,
    verdict: "Did not answer — pasted a prompt",
    summary:
      "You submitted a prompt asking for a sample answer, not your own response. Answer the interview question in your own words (e.g. intro and motivation)—do not paste sidebar or coach text.",
    strengths: [] as string[],
    improvements: [
      "Read the question and write 3-5 sentences in the first person.",
      "Explain why you want this BA role with one customer-facing example.",
      'Do not paste "Generate a sample answer…" or sidebar placeholder text.',
    ],
    missingSignals: ["Self-introduction", "Motivation", "Real experience details"],
    resumeLeverage: [] as string[],
    structureSuggestion: "Structure: who you are → why this role → one relevant story.",
    followUpQuestion: "",
    sampleAnswer: "",
    needsUserVerification: [] as string[],
  };
}

export function scoreAnswerHeuristically(answerText: string): number {
  if (isNonSubstantiveAnswer(answerText)) return 1;
  if (isMetaPromptOrUiPlaceholderAnswer(answerText)) return 1;
  if (lacksInterviewSubstance(answerText)) return 2;
  if (isCoachEchoOrMetaAnswer(answerText)) return 2;

  const trimmed = answerText.trim();
  const len = trimmed.length;
  if (len < 18) return 2;
  if (len < 40) return 3;

  let score = 4;
  if (/I am|my name|experience|worked/i.test(trimmed)) {
    score += 1;
  }
  if (/why|motivat|passion|beauty|BA/i.test(trimmed)) {
    score += 1;
  }
  if (/for example|customer|result|example/i.test(trimmed)) {
    score += 1;
  }
  if (len >= 120) score += 1;
  if (len >= 220) score += 1;

  return Math.min(9, Math.max(2, score));
}

export function buildCoachEchoFeedback() {
  return {
    score: 2,
    verdict: "Did not answer — repeated coaching tips",
    summary:
      "You repeated coaching tips or described what you should do, without answering the scenario in your own words. Respond in-role with the exact words and actions you would use.",
    strengths: [] as string[],
    improvements: [
      "Do not repeat prior feedback — speak as the BA to the customer.",
      "Give 2-3 complete sentences for the exact scenario in the question.",
      "Optional: one brief resume tie-in, but the core must be the scenario response.",
    ],
    missingSignals: ["Concrete script for the scenario", "Observable service actions", "Direct question alignment"],
    resumeLeverage: [] as string[],
    structureSuggestion: "Structure: opening line to the customer → how you engage → how you surface needs or recommend.",
    followUpQuestion: "",
    sampleAnswer: "",
    needsUserVerification: [] as string[],
  };
}

export function buildHeuristicFeedback(
  answerText: string,
  responseLanguage: string,
  questionText: string,
) {
  const score = scoreAnswerHeuristically(answerText);
  if (isMetaPromptOrUiPlaceholderAnswer(answerText)) return buildMetaPromptFeedback();
  if (isCoachEchoOrMetaAnswer(answerText)) return buildCoachEchoFeedback();
  if (score <= 2) return buildNonSubstantiveFeedback(answerText, responseLanguage, questionText);

  return {
    ...buildNonSubstantiveFeedback(answerText, responseLanguage, questionText),
    score,
    verdict: "Add supporting detail",
    summary: "Explain your reasoning and support your answer with a specific detail.",
  };
}

export function buildNonSubstantiveFeedback(
  _answerText: string,
  _responseLanguage: string,
  questionText: string,
) {
  return {
    score: 1,
    verdict: "Did not answer the question",
    summary: "There is too little detail to assess. Answer the current question directly.",
    strengths: [] as string[],
    improvements: ["Give your answer, then explain it with a reason or example."],
    missingSignals: ["Direct answer", "Supporting detail"],
    resumeLeverage: [] as string[],
    structureSuggestion: "Answer → reason or example",
    followUpQuestion: questionText,
    sampleAnswer: "",
    needsUserVerification: [] as string[],
  };
}

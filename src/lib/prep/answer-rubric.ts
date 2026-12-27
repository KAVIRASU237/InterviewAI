/** Shared coaching criteria for suggested answers and live grading. */

export type PrepStructureLabel =
  | "STAR"
  | "PAR"
  | "Intro"
  | "Technical"
  | "Service"
  | "Knowledge"
  | "Choice"
  | "WrapUp";

export function prepScoringRubricBlock(): string {
  return `Shared scoring criteria (sample answers and grading must match):
- 1-2: Did not answer (greeting, mic test, unrelated chat only). Do not praise relevance.
- 1-3: Repeating coach/prior feedback, meta plans ("you should say…") without delivering the actual answer, or no in-role scenario response. Long text does NOT justify 4+. strengths must be [].
- 3: Minimal attempt, mostly off-topic or empty.
- 4-6: Actually answers the question (concrete actions/script for scenarios) but lacks evidence, structure, or role fit.
- 7-8: Solid and interview-ready with minor refinements.
- 9-10: Crisp, specific, role-aligned, credible, with resume/JD signals and clear structure.

A high-scoring answer must include:
1) Direct answer to the question, 2) Clear 2-3 part structure (STAR for behavioral; problem→approach→tradeoff→outcome for technical),
3) At least one verifiable resume detail (omit if not in resume — never invent), 4) JD/role keywords, 5) Natural spoken tone.`;
}

export function prepSampleAnswerRulesBlock(): string {
  return `Sample answer requirements:
- Write an answer that would score 8-9 on the rubric above (not hollow "10/10" fluff).
- Length: intro/why-role 80-110 words; behavioral 120-160 words; never exceed 180 words.
- Must be a complete answer with a proper ending — never stop mid-sentence.
- Use only resume facts; no [VERIFY] markers or invented metrics.
- Plain text only — no JSON, markdown, or headings.`;
}

export function inferSuggestedAnswerStructure(
  questionType: string | null | undefined,
  text: string,
): PrepStructureLabel {
  const type = (questionType ?? "").toUpperCase();
  if (type.includes("SINGLE_CHOICE") || type.includes("MULTIPLE_CHOICE")) {
    return "Choice";
  }
  if (
    type.includes("BEHAVIOR") ||
    type.includes("SITUATION") ||
    /STAR|tell me about a time|describe a situation|give an example|professional project|project where|time you/i.test(
      text,
    )
  ) {
    return "STAR";
  }
  if (
    type.includes("TECH") ||
    type.includes("SYSTEM") ||
    type.includes("DESIGN") ||
    /architecture|system design|trade.?off|implement/i.test(text)
  ) {
    return "PAR";
  }
  if (
    type.includes("KNOWLEDGE") ||
    /product line|product knowledge|key products|target customer/i.test(
      text,
    )
  ) {
    return "Knowledge";
  }
  if (
    type.includes("ROLEPLAY") ||
    type.includes("SERVICE") ||
    /customer|client|complaint|objection|skeptical|refund|allergy/i.test(
      text,
    )
  ) {
    return "Service";
  }
  if (
    type.includes("INTRO") ||
    /tell me about yourself|introduce yourself|about yourself|walk me through your background|why (?:do you want|are you interested|this (?:role|company)|did you apply)/i.test(
      text,
    )
  ) {
    return "Intro";
  }
  if (
    /anything else|haven't covered|not covered|would like to share/.test(
      text,
    )
  ) {
    return "WrapUp";
  }
  return "STAR";
}

/** User-facing label for the answer structure tag. */
export function structureTagLabel(structure: PrepStructureLabel): {
  label: string;
  hint: string;
} {
  switch (structure) {
    case "STAR":
      return {
        label: "STAR story",
        hint: "Situation → action → result",
      };
    case "PAR":
      return {
        label: "Case walkthrough",
        hint: "Problem → approach → outcome",
      };
    case "Intro":
      return {
        label: "Intro arc",
        hint: "Who you are → why this role → proof point",
      };
    case "Technical":
      return {
        label: "Technical flow",
        hint: "Problem → approach → tradeoffs → outcome",
      };
    case "Service":
      return {
        label: "Service flow",
        hint: "Acknowledge → probe → recommend/resolve",
      };
    case "Knowledge":
      return {
        label: "Knowledge map",
        hint: "Category → features → fit",
      };
    case "Choice":
      return {
        label: "Choice rationale",
        hint: "Pick → explain → qualify",
      };
    case "WrapUp":
      return {
        label: "Closing note",
        hint: "Add signal → summarize fit → invite follow-up",
      };
    default:
      return {
        label: "STAR story",
        hint: "Situation → action → result",
      };
  }
}

/** Count speakable units (Latin words). */
export function countSpeakableUnits(text: string): number {
  const stripped = text.replace(/\s+/g, " ").trim();
  if (!stripped) return 0;
  const latinWords = stripped.match(/[a-zA-Z]+(?:'[a-zA-Z]+)*/g)?.length ?? 0;
  const other = stripped
    .replace(/[a-zA-Z]+(?:'[a-zA-Z]+)*/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return latinWords + other;
}

/** Deliberate interview pace (~120 wpm EN). */
const INTERVIEW_SPEAK_UNITS_PER_MINUTE = 120;

/** Rounded-up minutes so estimates never understate delivery time. */
export function estimateSpeakMinutes(units: number): number {
  if (units <= 0) return 0;
  return Math.max(1, Math.ceil(units / INTERVIEW_SPEAK_UNITS_PER_MINUTE));
}

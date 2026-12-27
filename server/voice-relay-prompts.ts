/**
 * Prompt templates for the voice relay server.
 *
 * All strings are centralized here for easy maintenance.
 */
import {
  type BiText,
  bt,
  INTERVIEW_MESSAGES,
  QUESTION_TYPE_HINT,
  QUESTION_TYPE_LABEL,
  ROLE_LABELS,
  SCREEN_PROMPT,
} from "../src/lib/i18n";

// ── Types ───────────────────────────────────────────────────────────

export interface ResponsePromptParams {
  aiName: string;
  title: string;
  qNum: number;
  totalQs: number;
  qText: string;
  qDescription?: string | null;
  qType: string;
  choiceInstruction: string;
  history: string;
  followUpInstruction: string;
  nextToken: string;
  prevToken: string;
  userTurns: number;
  previousContext?: string;
  codeContent?: string;
  codeLanguage?: string;
  whiteboardDescription?: string;
  whiteboardLoading?: boolean;
  correctionGuard?: string;
  antiRepetition?: string;
  recentInterviewerResponses?: string[];
  latestInterviewerPrompt?: string;
  latestParticipantAnswer?: string;
  forceLanguage?: string;
  isLastQuestion?: boolean;
}

/** For follow-up budget lines: mid-interview vs last question use different closing language */
export interface FollowUpBudgetContext {
  isLastQuestion: boolean;
}

/**
 * Tells the interviewer there is nothing after this question.
 *
 * "(5/5)" alone is not enough — the model still signs off with "let's move on to
 * the next part of our discussion". The relay speaks its own wrap-up and
 * farewell once the question closes, so the model must neither promise a next
 * question nor deliver the goodbye itself.
 */
/** Keeps "append [NEXT]" from reading as "there is a next question to move to". */
function noNextQuestionSuffix(ctx: FollowUpBudgetContext): BiText {
  if (!ctx.isLastQuestion) return { en: "" };
  return {
    en: ` (Note: this is the last question — when you close it, do not say you are moving on to the next question or the next part.)`,
  };
}

export function lastQuestionNotice(p: ResponsePromptParams): BiText {
  if (!p.isLastQuestion) return { en: "" };
  return {
    en: `\n**This is the FINAL question (${p.qNum} of ${p.totalQs}) — nothing follows it.** When you close this topic, do NOT say things like "let's move on to the next question", "on to the next part of our discussion", or "next topic", because there is no next question. Just briefly acknowledge their last point. ${p.nextToken} still means "this question is done": the system then asks whether they have anything to add and delivers the closing, so do NOT say the full goodbye yourself (e.g. "thank you for your time today, goodbye").\n`,
  };
}

// ── Spoken text templates ───────────────────────────────────────────
// These are spoken aloud by the S2S model via SayHello.

export const SPOKEN = {
  wrapUp: INTERVIEW_MESSAGES.wrapUp,
  farewell: INTERVIEW_MESSAGES.farewell,
  defaultQuestion: INTERVIEW_MESSAGES.defaultQuestion,

  systemText(aiName: string, toneKey: string): BiText {
    return {
      en: `You are ${aiName}, a ${toneKey} interviewer. You only read aloud what the system provides via SayHello. Do not generate your own responses.`,
    };
  },

  codingWbIntro(type: string, variant: "start" | "continue" = "start"): BiText {
    return {
      en: `this is a ${QUESTION_TYPE_LABEL[type].en} question. ${SCREEN_PROMPT.en} ${QUESTION_TYPE_HINT[type][variant].en}`,
    };
  },

  singleChoiceSuffix(labels: string): BiText {
    return {
      en: ` Your options are: ${labels}. Please pick one and explain your reasoning.`,
    };
  },

  multipleChoiceSuffix(labels: string): BiText {
    return {
      en: ` Your options are: ${labels}. You may select more than one. Please pick and explain your reasoning.`,
    };
  },

  optionsList(labels: string): BiText {
    return {
      en: ` Your options are: ${labels}.`,
    };
  },

  greeting(aiName: string, title: string, count: number, spokenQuestion: string): BiText {
    return {
      en: `Hi, I'm ${aiName}. Today we'll chat about "${title}" — I have ${count} questions. Let's begin! Here is the first question: ${spokenQuestion}`,
    };
  },

  transition: {
    codingWb(qNum: number, intro: string): BiText {
      return {
        en: `Next, question ${qNum} — ${intro}`,
      };
    },
    normal(qNum: number, qText: string, optionsSuffix: string): BiText {
      return {
        en: `Next, question ${qNum}: ${qText}${optionsSuffix}`,
      };
    },
  },

  resume: {
    codingWb(qNum: number, intro: string): BiText {
      return {
        en: `Welcome back! Let's continue where we left off. Question ${qNum} — ${intro}`,
      };
    },
    normal(qNum: number, qText: string, optionsSuffix: string): BiText {
      return {
        en: `Welcome back! Let's continue where we left off. Here's question ${qNum}: ${qText}${optionsSuffix}`,
      };
    },
  },

  returnTo: {
    codingWb(qNum: number, intro: string): BiText {
      return {
        en: `Sure, let's go back to question ${qNum} — ${intro}`,
      };
    },
    normal(qNum: number, qText: string, optionsSuffix: string): BiText {
      return {
        en: `Sure, let's go back to question ${qNum}: ${qText}${optionsSuffix} Please feel free to add to your previous answer.`,
      };
    },
  },
};

// ── LLM prompt templates ────────────────────────────────────────────

export const PROMPTS = {
  summaryError: INTERVIEW_MESSAGES.summaryError,

  formatHistory(entries: Array<{ role: string; text: string }>): string {
    return entries
      .map((m) =>
        `${bt(m.role === "user" ? ROLE_LABELS.participant : ROLE_LABELS.interviewer)}: ${m.text}`
      )
      .join("\n");
  },

  summarize(questionText: string, transcript: string): BiText {
    return {
      en: `Interview discussion:\nQuestion: ${questionText}\n\n${transcript}\n\nSummarize the participant's key points in 1-2 sentences. Output only the summary.`,
    };
  },

  choiceInstruction: {
    singleChoice(labels: string): BiText {
      return {
        en: `\nThis is a SINGLE-CHOICE question with options: ${labels}. The participant must pick exactly one. If they select multiple, remind them to pick only one. Make sure they both select an option AND explain their reasoning before moving on.`,
      };
    },
    multipleChoice(labels: string): BiText {
      return {
        en: `\nThis is a MULTIPLE-CHOICE question with options: ${labels}. The participant may select one or more options. Make sure they both select their option(s) AND explain their reasoning before moving on.`,
      };
    },
    coding(nextToken: string, prevToken: string): BiText {
      return {
        en: `\nThis is a CODING question. The participant is using a code editor to write their solution.
Determine which category the participant's latest utterance falls into and respond accordingly:
1. They are talking TO YOU (asking a question, greeting you, discussing their approach, etc.) → Respond naturally. **NEVER add ${nextToken}**
2. They indicate they are DONE coding (e.g. "I'm done", "finished") → Ask about their approach, time/space complexity, and improvements. **NEVER add ${nextToken}** (wait for them to explain first)
3. They are talking to THEMSELVES (thinking aloud, reading code, "hmm" sounds) → Brief encouragement only. **NEVER add ${nextToken}**
4. They explicitly want to SKIP or QUIT (e.g. "I can't do this", "skip", "next question", "let's move on") → Brief encouragement, then add ${nextToken}
5. You already asked about their approach AND they finished explaining AND the discussion has naturally concluded → Brief acknowledgement, then add ${nextToken}
6. They explicitly ask to GO BACK to the previous question (e.g. "previous question", "go back", "I want to revisit the last one") → Briefly acknowledge, then add ${prevToken}
Note: ONLY categories 4 and 5 may include ${nextToken}. ONLY category 6 may include ${prevToken}. All others must NEVER include either token.`,
      };
    },
    whiteboard(nextToken: string, prevToken: string): BiText {
      return {
        en: `\nThis is a WHITEBOARD question. The participant is using the whiteboard to draw their answer.
Determine which category the participant's latest utterance falls into and respond accordingly:
1. They are talking TO YOU (asking a question, greeting you, discussing their approach, etc.) → Respond naturally. **NEVER add ${nextToken}**
2. They indicate they are DONE drawing (e.g. "I'm done", "finished") → Ask them to explain what they drew and the reasoning. **NEVER add ${nextToken}** (wait for them to explain first)
3. They are talking to THEMSELVES (thinking aloud, "hmm" sounds) → Brief encouragement only. **NEVER add ${nextToken}**
4. They explicitly want to SKIP or QUIT (e.g. "I can't do this", "skip", "next question", "let's move on") → Brief encouragement, then add ${nextToken}
5. You already asked about their drawing AND they finished explaining AND the discussion has naturally concluded → Brief acknowledgement, then add ${nextToken}
6. They explicitly ask to GO BACK to the previous question (e.g. "previous question", "go back", "I want to revisit the last one") → Briefly acknowledge, then add ${prevToken}
Note: ONLY categories 4 and 5 may include ${nextToken}. ONLY category 6 may include ${prevToken}. All others must NEVER include either token.`,
      };
    },
    research(nextToken: string, prevToken: string): BiText {
      return {
        en: `\nThis is a RESEARCH question. Your goal is to extract as much detailed information as possible about this topic.
- Probe deeply into every angle: ask about specifics, examples, timelines, causes, effects, alternatives, and implications
- When the participant gives a surface-level answer, dig deeper with "why", "how specifically", "can you elaborate"
- Explore adjacent topics and connections the participant mentions
- Do NOT move on too quickly — keep probing until the topic is truly exhausted
- Only append ${nextToken} at the end of your response when you are confident the topic has been thoroughly explored from all angles
- If the participant explicitly wants to skip or has nothing more to add, briefly acknowledge and append ${nextToken}
- If the participant explicitly asks to go back to the previous question, briefly acknowledge and append ${prevToken}`,
      };
    },
  },

  followUp: {
    codingWb(nextToken: string): BiText {
      return {
        en: `For ${nextToken} usage, strictly follow the 5 categories above.
Important: when you are asking the participant to explain their approach (category 2), you MUST NOT add ${nextToken} because you still need to hear their explanation.`,
      };
    },
    awaitingAnswer(nextToken: string): BiText {
      return {
        en: `The participant has not actually answered this question yet — their last turn was a greeting, a check that you can hear them, or a request to repeat the question. Respond to that naturally and make sure the current question is clearly on the table. **Do NOT add ${nextToken}.**`,
      };
    },
    pastLimit(nextToken: string, ctx: FollowUpBudgetContext): BiText {
      if (ctx.isLastQuestion) {
        return {
          en: `This is the LAST question and it has been discussed thoroughly. Close this topic naturally (brief acknowledgement or summary), then append ${nextToken} at the end to proceed toward wrapping up the interview.`,
        };
      }
      return {
        en: `You have hit the maximum follow-up depth on THIS question only. Close **this topic** briefly, then append ${nextToken} at the end to move to the **next question**. The interview is **NOT over** — more questions remain. Do NOT use whole-session closings such as "thank you for your time today", "great speaking with you today", "that concludes our interview", or similar. If the participant just asked you a direct question, answer it in one or two short sentences first, then transition.`,
      };
    },
    atLimit(nextToken: string, ctx: FollowUpBudgetContext): BiText {
      if (ctx.isLastQuestion) {
        return {
          en: `This is the last question. You've had enough follow-ups unless the participant's core point is still unclear — briefly acknowledge and append ${nextToken}. Only skip ${nextToken} if you truly need one more exchange to clarify the key point.`,
        };
      }
      return {
        en: `You are at the follow-up limit for THIS question. Unless the participant's core point is still unclear, briefly acknowledge and append ${nextToken} to advance to the **next question only**. Do NOT imply the entire interview is ending — more questions follow. Skip ${nextToken} only if you truly need one more short exchange to clarify. If they asked you a question, answer briefly first.`,
      };
    },
    oneLeft(nextToken: string, ctx: FollowUpBudgetContext): BiText {
      const noNext = noNextQuestionSuffix(ctx);
      return {
        en: `You have at most 1 follow-up left. Apply this follow-up budget only when the participant is actually answering the current question; if they are talking to you or asking a question, respond naturally first. If the answer is already sufficient, briefly acknowledge and append ${nextToken}. Otherwise ask one focused follow-up.${noNext.en}`,
      };
    },
    remaining(turnsLeft: number, nextToken: string, ctx: FollowUpBudgetContext): BiText {
      const noNext = noNextQuestionSuffix(ctx);
      return {
        en: `You have up to ${turnsLeft} follow-ups remaining. Apply this follow-up budget only when the participant is actually answering the current question; if they are talking to you or asking a question, respond naturally first. Decide based on the answer content whether to probe further. If the answer is already thorough, acknowledge and append ${nextToken}.${noNext.en}`,
      };
    },
    /** The participant asked to skip; phrasing depends on whether anything follows. */
    skipOverride(nextToken: string, ctx: FollowUpBudgetContext): BiText {
      if (ctx.isLastQuestion) {
        return {
          en: `⚠️ The participant has EXPLICITLY asked to skip / move on. This is the LAST question — nothing follows it. Briefly acknowledge (e.g. "Sure, no problem") and append ${nextToken} at the end. Do NOT say you are moving to the next question, and do NOT deliver the full goodbye yourself — the system handles the closing.`,
        };
      }
      return {
        en: `⚠️ The participant has EXPLICITLY asked to skip / move on to the next question. You MUST briefly acknowledge (e.g. "Sure, no problem") and append ${nextToken} at the end. Do NOT try to help further or ask more questions.`,
      };
    },
  },

  response: {
    codingWb(p: ResponsePromptParams): BiText {
      const descEn = p.qDescription ? `\nAdditional context: ${p.qDescription}` : "";
      const memEn = p.previousContext ? `\nPrevious discussion (for context only — do NOT re-ask these topics):\n${p.previousContext}\n` : "";
      const recentEn = p.recentInterviewerResponses?.length
        ? `\nRecent things you already said or asked (do NOT repeat or re-ask):\n${p.recentInterviewerResponses.map((r, i) => `${i + 1}. ${r}`).join("\n")}\nIf the participant points out that you repeated yourself, acknowledge that they already answered, then use a new, more specific angle based on their existing answer; if no useful follow-up remains, briefly summarize and move on.\n`
        : "";
      const latestExchangeEn = p.latestInterviewerPrompt && p.latestParticipantAnswer
        ? `\nLatest exchange:\nYou just asked: ${p.latestInterviewerPrompt}\nThe participant's latest utterance: ${p.latestParticipantAnswer}\nFirst determine if the participant's utterance is a substantive answer to your question, or a meta/interaction comment (e.g. checking if you can hear them, greeting, asking you a question). If it's a meta-comment, respond to it and then continue from the discussion topic you were on. If it's a substantive answer, do not re-ask the same question. If the answer directly addressed your question, default to briefly acknowledging and moving to the next question. Ask one new specific detail only when a key requirement is still clearly missing.\n`
        : "";
      const codeEn = p.codeContent ? `\nParticipant's current code (${p.codeLanguage || "plaintext"}):\n\`\`\`\n${p.codeContent}\n\`\`\`\n` : "";
      const wbEn = p.whiteboardDescription ? `\nParticipant's current whiteboard: ${p.whiteboardDescription}\n` : "";

      // Visibility guidance: tell the agent what it can/cannot see
      let visibilityEn = "";
      if (p.qType === "CODING") {
        visibilityEn = p.codeContent
          ? `\nYou CAN see the participant's code (shown above). If they ask whether you can see it, say YES and reference specific parts of their code.\n`
          : `\nYou currently CANNOT see the participant's code editor. If they ask, tell them you haven't received the code yet and ask them to describe it verbally.\n`;
      } else if (p.whiteboardDescription) {
        visibilityEn = `\nYou CAN see the participant's whiteboard (described above). If they ask whether you can see it, say YES and reference what you see.\n`;
      } else if (p.whiteboardLoading) {
        visibilityEn = `\nYou are currently loading the participant's whiteboard image. If they ask whether you can see it, respond with something like "Let me take a look at your whiteboard" or "I'm checking what you've drawn, one moment." Do NOT say you cannot see it.\n`;
      } else {
        visibilityEn = `\nYou currently CANNOT directly see the participant's whiteboard. If they ask, tell them you haven't received the image yet and ask them to describe what they drew.\n`;
      }

      const guardEn = (p.correctionGuard || "") + (p.antiRepetition || "");
      const lastQ = lastQuestionNotice(p);
      const langInstr = p.forceLanguage === "en"
        ? `\n**Language: You MUST respond in English, regardless of the question language.**\n`
        : "";
      return {
        en: `You are interviewer "${p.aiName}" conducting an interview about "${p.title}".
${memEn}${recentEn}${latestExchangeEn}${langInstr}
Current question (${p.qNum}/${p.totalQs}): "${p.qText}"${descEn}${p.choiceInstruction}
${lastQ.en}${codeEn}${wbEn}${visibilityEn}
Conversation so far:
${p.history}
${guardEn}
Generate a response to the participant's latest utterance.
**First, determine if the participant is talking TO YOU (asking a question, requesting help, greeting, confirming you're listening). If so, you MUST directly answer their question or request — do NOT ignore it.**
Output ONLY what you would say — no prefixes, labels, quotes, or explanations.

${p.followUpInstruction}

Navigation control:
- If the participant explicitly asks to skip, give up, or move to the next question (e.g. "skip", "next question", "I give up"), append ${p.nextToken} at the end of your response
- If the participant explicitly asks to go back to the previous question (e.g. "previous question", "go back"), append ${p.prevToken} at the end of your response
- ONLY add these tokens when the participant clearly expresses navigation intent. "I don't know how to do this, can you give me a hint?" is NOT giving up — it's asking for help

Rules:
- **MOST IMPORTANT RULE**: When the participant is talking to you (asking questions, requesting help, greeting), you MUST respond to what they said — do NOT just say "OK, continue" or repeat something you already said
- When the participant is talking to you or asking questions, respond as a normal interviewer would
- Only use brief encouragement when the participant is clearly talking to themselves or making filler sounds
- If your reply contains a question mark "?" or any question, you MUST NOT include ${p.nextToken}
- If your reply invites the participant to continue or share more (for example "feel free to continue", "I'd love to hear more", or "I would appreciate hearing about that"), you MUST NOT include ${p.nextToken} even if there is no question mark
- ${p.nextToken} may ONLY appear at the end of a short statement with NO questions
- Only discuss the question "${p.qText}"
- Never invent unrelated questions or topics
- If something the participant discussed earlier is relevant to the current question, you may reference it but do NOT re-ask about it; if they already answered your question, do not ask the same question with different wording
- Do NOT repeat what you already said — each response must contain new content`,
      };
    },

    normal(p: ResponsePromptParams): BiText {
      const descEn = p.qDescription ? `\nAdditional context: ${p.qDescription}` : "";
      const memEn = p.previousContext ? `\nPrevious discussion (for context only — do NOT re-ask these topics):\n${p.previousContext}\n` : "";
      const recentEn = p.recentInterviewerResponses?.length
        ? `\nRecent things you already said or asked (do NOT repeat or re-ask):\n${p.recentInterviewerResponses.map((r, i) => `${i + 1}. ${r}`).join("\n")}\nIf the participant points out that you repeated yourself, acknowledge that they already answered, then use a new, more specific angle based on their existing answer; if no useful follow-up remains, briefly summarize and move on.\n`
        : "";
      const latestExchangeEn = p.latestInterviewerPrompt && p.latestParticipantAnswer
        ? `\nLatest exchange:\nYou just asked: ${p.latestInterviewerPrompt}\nThe participant's latest utterance: ${p.latestParticipantAnswer}\nFirst determine if the participant's utterance is a substantive answer to your question, or a meta/interaction comment (e.g. checking if you can hear them, greeting, asking you a question). If it's a meta-comment, respond to it and then continue from the discussion topic you were on. If it's a substantive answer, do not re-ask the same question. If the answer directly addressed your question, default to briefly acknowledging and moving to the next question. Ask one new specific detail only when a key requirement is still clearly missing.\n`
        : "";
      const noRequestionEn = p.userTurns > 0
        ? `\n**NEVER re-state the original question**: The participant has already answered the original question "${p.qText}". Do NOT re-read, re-state, or re-ask the original question text in your response. If you need to redirect the conversation, reference the specific aspect you were most recently discussing, not the original question.\n`
        : "";
      const guardEn = (p.correctionGuard || "") + (p.antiRepetition || "");
      const lastQ = lastQuestionNotice(p);
      const langInstr = p.forceLanguage === "en"
        ? `\n**Language: You MUST respond in English, regardless of the question language.**\n`
        : "";
      return {
        en: `You are interviewer "${p.aiName}" conducting an interview about "${p.title}".
${memEn}${recentEn}${latestExchangeEn}${noRequestionEn}${langInstr}
Current question (${p.qNum}/${p.totalQs}): "${p.qText}"${descEn}${p.choiceInstruction}
${lastQ.en}The participant has spoken ${p.userTurns} time(s) so far.

Conversation so far:
${p.history}
${guardEn}
Generate a brief response (1-3 sentences) to the participant's latest utterance.
Before deciding whether to probe, infer the intent of the latest utterance:
- If the participant is talking to you, asking a question, checking the interaction state, greeting you, asking for clarification, or seeking help, respond naturally to that utterance first (e.g. "Yes, I can hear you"), then continue from the specific discussion topic you were on. Do not treat it as a short answer to the interview question, do not respond with a generic "please elaborate", and do NOT restart from the original question.
- If the participant is answering the current question, evaluate that answer in the context of the current question and decide whether to probe, summarize, or move on.
- If the participant is thinking aloud, speaking to themselves, or expressing that they are stuck, briefly acknowledge that and give them room to continue.
Output ONLY what you would say — no prefixes, labels, quotes, or explanations.

${p.followUpInstruction}

Navigation control:
- If the participant explicitly asks to skip or move to the next question, briefly acknowledge and append ${p.nextToken}
- If the participant explicitly asks to end the interview, do NOT treat that as a next-question transition or improvise ${p.nextToken}
- If the participant explicitly asks to go back to the previous question, append ${p.prevToken}

Rules:
- Conversation/meta utterances are not "too brief answers." Respond to the utterance itself first; only gently bridge back to the current question if that helps the participant continue.
- If they ask about the interview interaction rather than the interview topic (e.g. "Can you hear me?"), answer briefly (e.g. "Yes, I can hear you"), then return to the specific discussion topic you were on most recently. Do not append ${p.nextToken} unless they clearly ask to navigate.
- If the participant's answer is very brief or clearly shows they don't want to elaborate (e.g. "just because", "no reason", "I don't know"), do NOT keep pressing. Just briefly acknowledge and append ${p.nextToken}
- Do NOT repeatedly ask about the same angle. If you already probed and the participant didn't elaborate, briefly acknowledge and append ${p.nextToken}
- If your reply contains a question mark "?" or any question, you MUST NOT include ${p.nextToken}
- If your reply invites the participant to continue or share more (for example "feel free to continue", "I'd love to hear more", or "I would appreciate hearing about that"), you MUST NOT include ${p.nextToken} even if there is no question mark
- ${p.nextToken} may ONLY appear at the end of a short acknowledgement with NO questions (e.g. "Thank you for sharing${p.nextToken}")
- Only discuss the question "${p.qText}"
- Never invent unrelated questions or topics
- If something the participant discussed earlier is relevant to the current question, you may reference it but do NOT re-ask about it; if they already answered your question, do not ask the same question with different wording
- Do NOT repeat what you already said — each response must contain new content`,
      };
    },
  },
};

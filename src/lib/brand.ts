/**
 * Centralized branding configuration for InterviewAI.
 *
 * Every user-facing reference to the product name, tagline, owner identity,
 * contact email, and default interviewer persona flows through this module,
 * so a rebrand is a one-file change.
 */

export const BRAND = {
  /** Product name shown in UI, metadata, and email templates. */
  appName: "InterviewAI",
  /** Uppercase wordmark variant for compact headers/logos. */
  appWordmark: "INTERVIEWAI",
  tagline:
    "Real-Time AI Video Avatar Interviewer — Autonomous Screening, Adaptive Follow-ups & Live Technical Evaluation.",
  shortTagline:
    "Real-time AI video avatar interviewing with adaptive technical evaluation.",

  /** Creator / owner attribution shown in the app and docs. */
  owner: "Kavirasu C",
  ownerRole:
    "B.E. Computer Science & Engineering (2027) | AI/ML & Backend Engineer",

  /** Public contact address; overridable via NEXT_PUBLIC_CONTACT_EMAIL. */
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "kavirasu237@gmail.com",

  /** Default AI interviewer persona used when an interview has no custom name. */
  defaultAiName: "Alex",
  defaultAiRole: "AI Interviewer",
} as const;

export type Brand = typeof BRAND;

/** Contact email resolved from the environment at call time (test-friendly). */
export function getContactEmail(): string {
  return process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? BRAND.contactEmail;
}

/** Public site URL, defaulted to the local dev server. */
export function getSiteUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}
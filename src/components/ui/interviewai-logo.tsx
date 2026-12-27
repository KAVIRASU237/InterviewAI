interface InterviewAILogoProps {
  size?: number;
  className?: string;
}

/**
 * InterviewAI brand mark.
 *
 * A rounded video-frame containing a stylized "IV" monogram with a live
 * indicator dot, rendered with the theme's primary (cyan) and accent (indigo)
 * tokens so it follows the active color scheme.
 */
export function InterviewAILogo({ size = 32, className }: InterviewAILogoProps) {
  return (
    <svg
      viewBox="0 0 256 256"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="InterviewAI logo"
    >
      {/* Outer video frame */}
      <rect
        x="24"
        y="40"
        width="208"
        height="176"
        rx="40"
        style={{
          fill: "hsl(var(--primary) / 0.12)",
          stroke: "hsl(var(--primary))",
          strokeWidth: 10,
        }}
      />
      {/* "I" stem */}
      <rect
        x="76"
        y="88"
        width="18"
        height="80"
        rx="9"
        style={{ fill: "hsl(var(--primary))" }}
      />
      {/* "V" */}
      <path
        d="M116 88 L146 168 L176 88"
        fill="none"
        style={{
          stroke: "hsl(var(--accent))",
          strokeWidth: 16,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        }}
      />
      {/* Live indicator dot */}
      <circle
        cx="200"
        cy="72"
        r="14"
        style={{ fill: "hsl(var(--primary))" }}
        className="motion-safe:animate-pulse"
      />
    </svg>
  );
}
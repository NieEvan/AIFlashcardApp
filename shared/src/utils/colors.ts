// ── Discord / Notion Design Tokens ─────────────────────────────

export const colors = {
  sidebar: "#2b2d31",
  main: "#1e1f22",
  card: "#313338",
  hover: "#35373c",
  input: "#383a40",
  userBubble: "#383a40",
  border: "#3f4147",
  textPrimary: "#dbdee1",
  textSecondary: "#949ba4",
  textTertiary: "#6d6f78",
  accent: "#5865f2",
  accentHover: "#4752c4",
  danger: "#da373c",
  green: "#23a55a",
  amber: "#f0b232",
} as const;

export type ColorKey = keyof typeof colors;

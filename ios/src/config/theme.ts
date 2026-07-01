// Exact design tokens from the web app (index.css + inline styles)

export const C = {
  bg: "#1e1f22",
  sidebar: "#2b2d31",
  card: "#2b2d31",
  cardAlt: "#313338",
  hover: "#35373c",
  input: "#383a40",
  border: "#3f4147",
  text: "#dbdee1",
  muted: "#949ba4",
  tertiary: "#6d6f78",
  accent: "#5865f2",
  accentHover: "#4752c4",
  danger: "#da373c",
  green: "#23a55a",
  amber: "#f0b232",
} as const;

// Shared text styles matching the web app
export const heading = (size: number) => ({
  color: C.text,
  fontSize: size,
  fontWeight: "800" as const,
  letterSpacing: -0.3,
});

export const sectionHeader = {
  color: C.muted,
  fontSize: 11,
  fontWeight: "700" as const,
  textTransform: "uppercase" as const,
  letterSpacing: 0.8,
  marginBottom: 10,
};

export const cardStyle = {
  backgroundColor: C.card,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: C.border,
};

export const inputStyle = {
  backgroundColor: C.input,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: C.border,
  color: C.text,
  fontSize: 13,
  paddingHorizontal: 14,
  paddingVertical: 10,
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "sidebar-bg": "#2b2d31",
        "main-bg": "#1e1f22",
        "card-bg": "#313338",
        "hover-bg": "#35373c",
        "input-bg": "#383a40",
        "border-color": "#3f4147",
        "text-primary": "#dbdee1",
        "text-secondary": "#949ba4",
        "text-tertiary": "#6d6f78",
        accent: "#5865f2",
        "accent-hover": "#4752c4",
        danger: "#da373c",
        green: "#23a55a",
        amber: "#f0b232",
      },
    },
  },
  plugins: [],
};

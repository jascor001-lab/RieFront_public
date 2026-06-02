import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      keyframes: {
        "tab-in": {
          "0%": { opacity: "0", transform: "translateY(10px) scale(0.985)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "tab-slide-forward": {
          "0%": { opacity: "0", transform: "translateX(20px) scale(0.99)" },
          "100%": { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        "tab-slide-back": {
          "0%": { opacity: "0", transform: "translateX(-20px) scale(0.99)" },
          "100%": { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        "tab-crossfade": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "soft-float": {
          "0%, 100%": { transform: "translate3d(0, 0, 0)" },
          "50%": { transform: "translate3d(0, -10px, 0)" },
        },
        "page-enter": {
          "0%": {
            opacity: "0",
            transform: "translateY(18px) scale(0.985)",
            filter: "blur(6px)",
          },
          "60%": { filter: "blur(0)" },
          "100%": {
            opacity: "1",
            transform: "translateY(0) scale(1)",
            filter: "blur(0)",
          },
        },
        "nav-pop": {
          "0%": { transform: "scale(0.92)", opacity: "0.6" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "shimmer-line": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(220%)" },
        },
        blob: {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(24px, -36px) scale(1.05)" },
          "66%": { transform: "translate(-16px, 16px) scale(0.95)" },
        },
        "accordion-item-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "accordion-panel-in": {
          "0%": { opacity: "0", transform: "translateY(-6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "tab-in": "tab-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "tab-slide-forward": "tab-slide-forward 480ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "tab-slide-back": "tab-slide-back 480ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "tab-crossfade": "tab-crossfade 420ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "soft-float": "soft-float 5s ease-in-out infinite",
        "page-enter": "page-enter 480ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "nav-pop": "nav-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) both",
        "shimmer-line": "shimmer-line 1.2s ease-in-out infinite",
        blob: "blob 8s ease-in-out infinite",
        "accordion-item-in": "accordion-item-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "accordion-panel-in": "accordion-panel-in 320ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animationDelay: {
        2000: "2s",
        4000: "4s",
      },
      fontFamily: {
        sans: [
          "var(--font-geist-sans)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;

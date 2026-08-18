import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "0.4", transform: "scale(1)" },
          "50%": { opacity: "0.8", transform: "scale(1.08)" },
        },
        ripple: {
          "0%": { transform: "scale(0.95)", opacity: "0.8" },
          "100%": { transform: "scale(1.4)", opacity: "0" },
        },
        soundWave: {
          "0%, 100%": { height: "6px" },
          "50%": { height: "24px" },
        },
      },
      animation: {
        "pulse-glow": "pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        ripple: "ripple 1.5s cubic-bezier(0, 0.2, 0.8, 1) infinite",
        "sound-wave-1": "soundWave 1.2s ease-in-out infinite 0.1s",
        "sound-wave-2": "soundWave 1.2s ease-in-out infinite 0.3s",
        "sound-wave-3": "soundWave 1.2s ease-in-out infinite 0.2s",
        "sound-wave-4": "soundWave 1.2s ease-in-out infinite 0.4s",
      },
    },
  },
  plugins: [],
};
export default config;

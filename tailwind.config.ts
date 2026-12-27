import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        sage: {
          50: "#f4f7f4",
          100: "#e4ece4",
          200: "#cadacb",
          300: "#a4bfa6",
          400: "#789f7c",
          500: "#56825b",
          600: "#426847",
          700: "#35533a",
          800: "#2c4330",
          900: "#253829",
          950: "#111e14",
        },
        canvas: "#f7f8f6",
        ink: "#1c2420",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28, 36, 32, 0.04), 0 4px 16px rgba(28, 36, 32, 0.03)",
        modal: "0 20px 60px rgba(28, 36, 32, 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;

import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sand: "#f5efe3",
        graphite: "#1d2d2a",
        coral: "#e56b55",
        mint: "#a3d9c9",
        slateblue: "#496a81"
      },
      boxShadow: {
        panel: "0 18px 60px rgba(17, 27, 24, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;

// Thèmes de l'interface. Les couleurs complètes sont dans globals.css ; ici, juste de quoi dessiner les vignettes.

export type Theme = { id: string; name: string; bg: string; surface: string; fg: string; accent: string };

export const THEMES: Theme[] = [
  { id: "dark", name: "Nuit", bg: "#181818", surface: "#212121", fg: "#f5f5f5", accent: "#ff3d81" },
  { id: "midnight", name: "Minuit", bg: "#0d1117", surface: "#151b24", fg: "#e8edf5", accent: "#4cc2ff" },
  { id: "forest", name: "Forêt", bg: "#101612", surface: "#17201a", fg: "#eef4ee", accent: "#2fd08f" },
  { id: "aurora", name: "Aurore", bg: "#15121c", surface: "#1d1927", fg: "#f3effa", accent: "#a78bfa" },
  { id: "light", name: "Clair", bg: "#f7f7f4", surface: "#ffffff", fg: "#19191b", accent: "#e11d6a" },
  { id: "sand", name: "Sable", bg: "#f6f1e8", surface: "#fffdf8", fg: "#2a241b", accent: "#4f7a3a" },
];

export const THEME_KEY = "castix-theme";
export const DEFAULT_THEME = "dark";

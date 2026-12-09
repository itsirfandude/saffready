export type Theme = "classic" | "dark" | "sepia" | "night-blue" | "emerald" | "contrast";

export const THEME_OPTIONS: [Theme, string][] = [["classic", "Classic Paper"], ["dark", "OLED Black"], ["sepia", "Sepia"], ["night-blue", "Night Blue"], ["emerald", "Emerald"], ["contrast", "High Contrast"]];

export function isTheme(value: string | null): value is Theme {
  return THEME_OPTIONS.some(([theme]) => theme === value);
}

export const THEME_COLORS: Record<Theme, string> = {
  classic: "#2b4c7e",
  dark: "#000000",
  sepia: "#3b2a1a",
  "night-blue": "#060d1c",
  emerald: "#06130e",
  contrast: "#000000",
};

export function isDarkTheme(theme: string): boolean {
  return theme === "dark" || theme === "night-blue" || theme === "emerald" || theme === "contrast";
}

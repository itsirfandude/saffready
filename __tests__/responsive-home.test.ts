import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isTheme, THEME_OPTIONS } from "@/src/shared/design/theme";

describe("home layout constraints", () => {
  it("keeps the hero and full-width cards in one centered responsive column", () => {
    const home = readFileSync("components/ClientHome.tsx", "utf8");
    const list = readFileSync("components/MasjidList.tsx", "utf8");
    const hero = readFileSync("components/NextIqamahHero.tsx", "utf8");
    const styles = readFileSync("app/globals.css", "utf8");
    const themeStyles = readFileSync("src/shared/design/theme.css", "utf8");
    const preferences = readFileSync("components/PreferencesProvider.tsx", "utf8");
    expect(home).toContain("w-full max-w-[760px] px-4");
    expect(home).toContain("{heroItem && <div className=\"w-full\">");
    expect(home).toContain("<MasjidList items={nextItems}");
    expect(hero).toContain("flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1");
    expect(list).toContain("min-h-11");
    expect((list.match(/jamaat-grid grid grid-cols-1 gap-3/g) ?? []).length).toBe(3);
    expect(styles).toContain('@import "../src/shared/design/theme.css";');
    expect(styles).toContain("overflow-wrap:anywhere");
    expect(styles).toContain(".identity-tag");
    for (const [theme] of THEME_OPTIONS) {
      expect(isTheme(theme)).toBe(true);
      const rule = theme === "classic"
        ? /:root,\s*\[data-theme="classic"\]\s*\{([^}]+)\}/
        : new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]+)\\}`);
      expect(themeStyles.match(rule)?.[1], `theme ${theme} defines its tokens`).toContain("--bg:");
    }
    expect(themeStyles.match(/:root,\s*\[data-theme="classic"\]\s*\{([^}]+)\}/)?.[1]).toContain("--bg:#f2ecdc");
    expect(themeStyles.match(/\[data-theme="dark"\]\s*\{([^}]+)\}/)?.[1]).toContain("--bg:#000");
    expect(preferences).toContain('document.documentElement.dataset.theme = theme');
    expect(preferences).toContain('localStorage.setItem("masjid-theme", theme)');
    expect(preferences).toContain("isTheme(savedTheme)");
    expect(hero).toContain("sm:p-5");
  });
});

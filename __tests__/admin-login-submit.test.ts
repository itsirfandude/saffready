import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("admin login submission wiring", () => {
  it("keeps authentication exclusively on form submission", () => {
    const source = readFileSync(new URL("../components/AdminPanel.tsx", import.meta.url), "utf8");
    expect(source).toMatch(/<form onSubmit=\{login\}>/);
    expect(source).toMatch(/<input type="password"[^>]*onChange=\{e=>\{explicitLoginSubmit\.current=false;setPassword\(e\.target\.value\);\}\}/);
    expect(source).not.toMatch(/onChange=\{[^}]*login\s*\(/);
    expect(source).not.toMatch(/useEffect\(\(\)=>\s*\{[^}]*login\s*\(/);
    expect(source).toMatch(/async function login\(e:React\.FormEvent<HTMLFormElement>\)\{e\.preventDefault\(\)/);
  });
});

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { apiBase } from "./config";

const root = process.cwd();

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("office look (DS-001, revised 2026-12-18)", () => {
  it("colors live only in the tokens of src/styles/office.css; no other source has a color literal or color function", () => {
    const files = walk(join(root, "src")).filter((f) => /\.(css|tsx?)$/.test(f) && !/\.test\.|schema\.d\.ts/.test(f));
    for (const f of files) {
      let text = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/href="#[^"]*"/g, "").replace(/`#\/[^`]*`/g, "");
      // The token block is the one place a color is written; white and the toast shadow are allowed in the stylesheet only.
      if (f.endsWith("office.css")) text = text.replace(/:root\s*\{[^}]*\}/, "").replace(/#fff\b/g, "").replace(/rgba\(0, 0, 0, 0\.12\)/g, "");
      expect(/#[0-9a-fA-F]{3,8}\b/.test(text), `${f} has a color literal`).toBe(false);
      expect(/\b(rgb|rgba|hsl|hsla)\(/.test(text), `${f} uses a color function`).toBe(false);
    }
  });

  it("the console no longer depends on the portfolio's design system", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })).not.toContain("colagem-ui");
  });
});

describe("API base (FE-002)", () => {
  it("defaults to the same-origin proxy used by the nginx image", () => {
    expect(apiBase({ oidcIssuer: "x", oidcClientId: "y" }, "https://console.test")).toBe("https://console.test/api");
  });

  it("uses the configured Fly API origin on Cloudflare Pages", () => {
    expect(apiBase({ oidcIssuer: "x", oidcClientId: "y", apiBaseUrl: "https://supportops-lab-p05.fly.dev/" }, "https://console.pages.dev")).toBe("https://supportops-lab-p05.fly.dev");
  });
});

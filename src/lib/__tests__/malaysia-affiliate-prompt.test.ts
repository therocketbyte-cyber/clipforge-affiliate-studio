import { describe, expect, it } from "vitest";
import { buildUserPrompt, type ScriptGenerationInput } from "../script-engine/prompts";

const baseInput: ScriptGenerationInput = {
  productName: "botol air stainless",
  category: "home",
  styleType: "custom",
  targetDuration: 30,
};

describe("Malaysia TikTok affiliate prompt", () => {
  it("uses the five fixed retention beats and natural Malaysian Malay", () => {
    const prompt = buildUserPrompt({ ...baseInput, malaysiaAffiliate: true });

    expect(prompt).toContain("Bahasa Melayu Malaysia");
    expect(prompt).toContain("HOOK 00:00–00:03");
    expect(prompt).toContain("TENSION 00:03–00:12");
    expect(prompt).toContain("DEVELOPMENT 00:12–00:22");
    expect(prompt).toContain("PAYOFF 00:22–00:27");
    expect(prompt).toContain("LOOP / CTA 00:27–00:30");
    expect(prompt).toContain('type "hook", duration 3');
    expect(prompt).toContain('type "pain_point", duration 9');
    expect(prompt).toContain('type "product_reveal", duration 10');
    expect(prompt).toContain('type "demo", duration 5');
    expect(prompt).toContain('type "cta", duration 3');
  });

  it("does not force the Malaysia framework onto legacy generation requests", () => {
    const prompt = buildUserPrompt(baseInput);

    expect(prompt).not.toContain("MALAYSIA TIKTOK AFFILIATE");
    expect(prompt).not.toContain("LOOP / CTA 00:27–00:30");
  });
});

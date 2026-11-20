/** In luật cứng Tầng 1 và cờ nhạy cảm trúng ở từng mẫu, để soi bắt nhầm/bỏ sót. */
import { checkTier1HardRules, detectSensitiveTopics } from "@nghe-ke/shared";
import { loadDevSamples } from "./dev-set.js";
import { loadGoldenSamples } from "./golden.js";

for (const [name, samples] of [
  ["dev", loadDevSamples()],
  ["golden", loadGoldenSamples()],
] as const) {
  let passHit = 0;
  let severeMiss = 0;
  for (const s of samples) {
    const hard = checkTier1HardRules({ title: s.input.title, body: s.input.fullBodyContent, locationType: s.input.locationType });
    const soft = detectSensitiveTopics({ title: s.input.title, body: s.input.fullBodyContent });
    const tags = [...hard.map((h) => `HARD:${h.rule}(${h.code})`), ...soft.map((f) => `SOFT:${f.topic}`)];
    if (s.bucket === "PASS" && tags.length > 0) passHit++;
    if (s.severeGroupViolation && tags.length === 0) severeMiss++;
    console.log(`${name} ${s.id.padEnd(11)} ${s.expectedVerdict.padEnd(7)} ${(s.expectedIssues ?? []).join(",").padEnd(8)} ${tags.join(" ") || "—"}`);
  }
  console.log(`== ${name}: bài đạt bị gắn luật/cờ ${passHit}; vi phạm nặng không luật/cờ nào bắt ${severeMiss}\n`);
}

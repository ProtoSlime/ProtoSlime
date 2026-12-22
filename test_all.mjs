// 현재 규칙 기준 회귀 테스트 한 번에 실행: node tools/test_all.mjs
// (예전 버전 전용 테스트 test_resources·test_elements·test_elite·test_reboot·test_hub·test_tactical·test_108은
//  당시 규칙(수동 강화·원소 전환·중립 원소생물 등)을 검사하므로 여기서 제외)
import { spawnSync } from "node:child_process";
const SUITES = ["test_keys", "test_107", "test_109", "test_1094", "test_1095", "test_1096", "test_1097", "test_1099", "test_110", "test_111", "test_112", "test_113","test_122","test_boss_mode"];
let fail = 0;
for (const name of SUITES) {
  const r = spawnSync(process.execPath, [new URL(`./${name}.mjs`, import.meta.url).pathname], { encoding: "utf8" });
  const ok = r.status === 0; if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) console.log((r.stderr || r.stdout).split("\n").filter(l => !/^\s+at /.test(l)).slice(0, 8).join("\n"));
}
console.log(fail ? `${fail} suite(s) failed` : "all suites passed");
process.exit(fail ? 1 : 0);

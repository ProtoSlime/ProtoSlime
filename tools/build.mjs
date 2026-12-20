// 단일 파일 빌드: dev.html + js/*.js(ES 모듈) → index.html 한 장 (GitHub Pages·폴더 구조가 깨져도 동작)
// 사용: node tools/build.mjs   (의존성 없음)
import { readFileSync, writeFileSync } from "node:fs";
const ORDER = ["bossArt","lobbyArt", "rebootArt", "forageArt", "elementArt", "eliteArt", "pngArt", "data", "resources", "atlas", "pixelui", "forage", "elements", "elite", "bosses", "core", "render", "input", "sfx", "juice", "meta", "i18n", "main"];
const mods = ORDER.map(name => {
  let src = readFileSync(`js/${name}.js`, "utf8"), names = [];
  src = src.replace(/^import \* as (\w+) from "\.\/(\w+)\.js";$/gm, (_, a, m) => `const ${a} = __M.${m};`)
           .replace(/^import \{([^}]+)\} from "\.\/(\w+)\.js";$/gm, (_, list, m) => `const {${list.replace(/ as /g, ": ")}} = __M.${m};`)
           .replace(/^export (async function|function|const|let|class) (\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
  if (/^\s*(import|export)\b/m.test(src)) throw new Error(`${name}.js: 변환 못 한 import/export`);
  return `__M.${name} = (() => {\n${src}\nreturn { ${names.map(n => `get ${n}() { return ${n}; }`).join(", ")} };\n})();`;
});
const js = `"use strict";\nconst __M = {};\n${mods.join("\n")}\n`.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("dev.html", "utf8").replace("url(assets/font/ProtoPondBold.woff)", "url(data:font/woff;base64,"+readFileSync("assets/font/ProtoPondBold.woff").toString("base64")+")");
const tag = '<script type="module" src="js/main.js"></script>';
if (!html.includes(tag)) throw new Error("dev.html에 main.js 스크립트 태그 없음");
writeFileSync("index.html", html.replace(tag, () => `<script>\n${js}</script>`));
console.log(`index.html 생성 (${(Buffer.byteLength(readFileSync("index.html")) / 1024).toFixed(1)} KB)`);

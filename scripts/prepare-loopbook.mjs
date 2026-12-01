import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
await copyFile(
  require.resolve("sql.js/dist/sql-asm.js"),
  new URL("../public/interview-practice/sql/vendor/sql-asm.js", import.meta.url),
);

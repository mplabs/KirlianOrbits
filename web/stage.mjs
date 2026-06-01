// Copies the pygbag build output into the Vite project:
//   spike/build/web/index.html   -> web/index.html      (Vite entry)
//   spike/build/web/spike.apk    -> web/public/spike.apk
//   spike/build/web/spike.tar.gz -> web/public/spike.tar.gz
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const built = join(here, "..", "spike", "build", "web");

if (!existsSync(join(built, "index.html"))) {
  console.error(`No pygbag build found at ${built}\nRun the pygbag build first (see web/README.md).`);
  process.exit(1);
}

mkdirSync(join(here, "public"), { recursive: true });
copyFileSync(join(built, "index.html"), join(here, "index.html"));
for (const f of ["spike.apk", "spike.tar.gz"]) {
  copyFileSync(join(built, f), join(here, "public", f));
}
console.log("Staged pygbag artifacts -> web/index.html + web/public/");

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const py = spawnSync("python", [join(root, "scripts", "export_rag_chunks.py")], {
  cwd: root,
  stdio: "inherit",
  shell: true,
});
if (py.status !== 0) {
  console.error("Failed to export RAG chunks for Cloud Functions.");
  process.exit(py.status ?? 1);
}

const rootEnv = join(root, ".env");
const fnEnv = join(root, "functions", ".env");
mkdirSync(join(root, "functions"), { recursive: true });
if (existsSync(rootEnv)) {
  const groq = readFileSync(rootEnv, "utf8")
    .split(/\r?\n/)
    .find((line) => /^\s*GROQ_API_KEY\s*=/.test(line) && !line.trim().startsWith("#"));
  if (groq) {
    const value = groq.split("=").slice(1).join("=").trim().replace(/^['"]|['"]$/g, "");
    writeFileSync(fnEnv, `GROQ_API_KEY=${value}\n`);
    console.log("Synced GROQ_API_KEY into functions/.env (gitignored).");
  }
}

#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const run = (command, args) => {
  execFileSync(command, args, {
    cwd: projectRoot,
    stdio: "inherit",
  });
};

const args = process.argv.slice(2);
let message = "chore: release";

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "-m" && i + 1 < args.length) {
    message = args[i + 1];
    break;
  }
}

try {
  // Stage all changes
  run("git", ["add", "--all"]);

  // Bump version
  run("npm", ["version", "patch", "--no-git-tag-version"]);

  const pkg = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "package.json"), "utf8")
  );
  const commitMessage = message.includes("%s")
    ? message.replace("%s", pkg.version)
    : `${message} ${pkg.version}`;
  const tagName = `v${pkg.version}`;

  // Commit and tag
  run("git", ["commit", "-m", commitMessage]);
  run("git", ["tag", tagName]);

  // Push to GitHub
  run("git", ["push", "origin", "HEAD"]);
  run("git", ["push", "origin", tagName]);

  // Publish to npm
  console.log("\nPublishing to npm...");
  run("npm", ["publish"]);

  console.log(`\n✓ Release ${tagName} published successfully!`);
  console.log(`  - Git: pushed to origin`);
  console.log(`  - npm: published @pamfilico/javascript-utils@${pkg.version}`);
} catch (error) {
  console.error("Release script failed:", error.message);
  process.exit(1);
}

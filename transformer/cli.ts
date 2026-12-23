#!/usr/bin/env node
import { program } from "commander";
import { readFile } from "./lib/fs/fslib.js";
import {  transformToAudio, transformToVideo } from "./transformer.js";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const templatesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "templates");

function detectPackageManager(dir: string): string {
    if (existsSync(path.join(dir, "pnpm-lock.yaml"))) return "pnpm";
    if (existsSync(path.join(dir, "yarn.lock"))) return "yarn";
    if (existsSync(path.join(dir, "bun.lockb")) || existsSync(path.join(dir, "bun.lock"))) return "bun";
    return "npm";
}

function runInstall(dir: string): Promise<boolean> {
    const pm = detectPackageManager(dir);
    return new Promise((resolve) => {
        console.log(`\nInstalling dependencies with ${pm}...`);
        const child = spawn(pm, ["install"], {
            cwd: dir,
            stdio: "inherit",
            shell: process.platform === "win32"
        });
        child.on("close", (code) => resolve(code === 0));
        child.on("error", () => resolve(false));
    });
}

program
    .name("markdown-to-media")
    .description("Create videos, audios, dialogues using Markdown");

program
    .command("init")
    .description("Scaffold a new project (package.json, index.md, config.yml, services/, .env.template) and install its dependencies")
    .argument("[dir]", "Project directory to create (default: current directory)")
    .option("-f, --force", "Overwrite existing files")
    .option("--no-install", "Skip installing dependencies")
    .action(async (dir, options) => {
        const targetDir = dir ? path.resolve(dir) : process.cwd();
        await fs.mkdir(targetDir, { recursive: true });

        const files = ["package.json", ".env.template", "index.md", "config.yml", "services/example.mjs"];

        for (const name of files) {
            const target = path.resolve(targetDir, name);
            const exists = await fs
                .access(target)
                .then(() => true)
                .catch(() => false);
            if (exists && !options.force) {
                console.log(`Skip ${name}: already exists (use --force to overwrite)`);
                continue;
            }
            const template = await readFile(path.join(templatesDir, name));
            if (template.isEmpty()) {
                console.error(`Template not found: ${name}`);
                continue;
            }
            await fs.mkdir(path.dirname(target), { recursive: true });

            let content = template.get();
            if (name === "package.json" && dir) {
                // Name the manifest after the project folder, like create-vite does.
                content = content.replace('"name": "mi-podcast"', `"name": ${JSON.stringify(path.basename(targetDir))}`);
            }
            await fs.writeFile(target, content);
            console.log(`Created ${path.relative(process.cwd(), target) || name}`);
        }

        let installed = false;
        if (options.install) {
            installed = await runInstall(targetDir);
            if (!installed) console.warn("Dependency installation failed — run it manually inside the project.");
        }

        const cd = dir ? `cd ${dir}\n  ` : "";
        if (installed) {
            console.log(`\nDone! Try:\n  ${cd}npm run audio`);
        } else {
            console.log(`\nNext steps:\n  ${cd}npm install\n  npm run audio`);
        }
    });

program
    .command("audio")
    .option("-f, --file <string>", "Markdown file path")
    .action(async (options) => {
        const filePath = path.resolve(options.file);

        const file = await readFile(filePath);

        if (file.isEmpty()) {
            console.error("Error: make sure the file exists");
            return;
        }

        console.log("Reading:", filePath);

        transformToAudio(file.get(), { baseDir: path.dirname(filePath) });
    });

program
    .command("video")
    .option("-f, --file <string>", "Markdown file path")
    .action(async (options) => {
        const filePath = path.resolve(options.file);

        const file = await readFile(filePath);

        if (file.isEmpty()) {
            console.error("Error: make sure the file exists");
            return;
        }

        console.log("Reading:", filePath);

        console.log(await transformToVideo(file.get(), { baseDir: path.dirname(filePath) }));
    });


program.parse();
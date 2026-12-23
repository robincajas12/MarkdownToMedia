#!/usr/bin/env node
import { program } from "commander";
import { readFile } from "./lib/fs/fslib.js";
import {  transformToAudio, transformToVideo } from "./transformer.js";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const templatesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "templates");

program
    .name("markdown-to-media")
    .description("Create videos, audios, dialogues using Markdown");

program
    .command("init")
    .description("Scaffold a new project (package.json, index.md, config.yml, services/, .env.template)")
    .argument("[dir]", "Project directory to create (default: current directory)")
    .option("-f, --force", "Overwrite existing files")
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

        console.log(`
Next steps:
  ${dir ? `cd ${dir}\n  ` : ""}npm install        # install markdown-to-media locally
  npm run audio      # generate audio from index.md`);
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
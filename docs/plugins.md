# Custom voices — writing your own TTS service

`md2media` ships with two built-in services (`loquendo` and `voicevox`), but you can plug in **any** TTS engine — Google Gemini, ElevenLabs, Azure, a local model, your own API… — by dropping a file into the **`services/`** folder.

---

## 1. Quick start

```bash
npx md2media init mi-podcast   # scaffold a complete project
cd mi-podcast
npm install                    # installs markdown-to-media locally
```

Your project ends up looking like this:

```
mi-podcast/
├── package.json         # scripts: npm run audio / npm run video
├── index.md
├── config.yml
├── .env                  # your API keys (from .env.template)
└── services/
    └── example.mjs       # a working Gemini TTS implementation — copy and adapt it
```

Any character whose `service:` matches your handler's `getServiceName()` is routed to it:

```yaml
characters:
  - name: Narrador
    voice: Kore           # voice passed straight to your implementation
    service: gemini       # must match getServiceName()
```

### Installing a plugin from npm

Third-party services are npm packages, like plugins in any framework:

```bash
npm install md2media-plugin-gemini
```

Packages named `md2media-plugin-*` listed in your `package.json` are **auto-discovered** — nothing else to configure. See [where implementations are loaded from](#2-where-implementations-are-loaded-from) for all the options.

---

## 2. Where implementations are loaded from

Three mechanisms, combined (in this order — local files win on name collisions):

| Source | How |
|--------|-----|
| **`services/` folder** | Every `*.js`, `*.mjs`, `*.cjs`, `*.ts`, `*.mts`, `*.cts` file next to your Markdown script is loaded automatically (sorted by name). |
| **npm packages (auto)** | Every dependency named `md2media-plugin-*` in your project's `package.json` is loaded — `npm install md2media-plugin-gemini` and it's ready. |
| **`services:` config key** | Extra entries: file/folder **paths** (relative to the Markdown file) or **npm package names** (any name, e.g. `my-tts-sdk`). |

```markdown
---
services:
  - md2media-plugin-elevenlabs   # npm package (any name)
  - ./my-plugins/azure.ts        # local file
  - ./vendor/tts                 # local folder
---
```

- Files starting with `.` and `*.d.ts` files are ignored.
- **TypeScript works out of the box** for local files — no build step, no config. `tsx` (bundled as a dependency) compiles your plugin on the fly. npm plugin packages should ship compiled JS, as any npm package does.
- Custom handlers run **before** the built-ins, so a custom service named `voicevox` overrides the built-in one.
- Load order: your `services/` files first (alphabetical), then npm packages (alphabetical), then built-ins.

Paths (`use:`, `services:`, plugin-relative files) resolve against the folder of the Markdown file passed with `-f`.

---

## 3. The contract

A plugin file default-exports a **class extending `ServiceHandler`**:

```js
export default class MyHandler extends ServiceHandler {
  getServiceName() {
    return "my-service";          // ← the `service:` value used in characters
  }

  async generateVoice(parsedMarkdown) {
    const { text, character, output_dir } = parsedMarkdown;

    const fileName = this.generateHashForFileName(parsedMarkdown) + ".wav";
    const outputFilePath = path.join(path.resolve(output_dir), fileName);

    if (this.checkIfFileExist(outputFilePath)) return Optional.of(fileName); // cache hit

    // ... call your TTS engine, write the clip to outputFilePath ...

    return Optional.of(fileName);
  }
}
```

You may also default-export a **factory function** `(ctx) => handler` or an **already-instantiated handler**.

### What you get

**From the base class (`ServiceHandler`):**

| Member | Purpose |
|--------|---------|
| `getServiceName()` | *Abstract.* The `service:` name this handler claims. |
| `generateVoice(parsedMarkdown)` | *Abstract.* Generate one clip and return `Optional.of(fileName)`. |
| `generateHashForFileName(parsedMarkdown)` | MD5 of `service:voice:text` — use it for the cache-aware file name. |
| `checkIfFileExist(path)` | Cache lookup helper (`fs.existsSync`). |
| `next(handler)` / `getNext()` | Chain wiring (handled for you by the loader). |

**`parsedMarkdown` (`ParsedMarkdown`) fields:**

| Field | Type | Description |
|-------|------|-------------|
| `text` | `string` | The line to speak (after `replacements`). |
| `character` | `Character` | `{ name, voice, service }` from your config. |
| `output_dir` | `string` | Absolute directory for the per-line clips. |

**Plugin context (constructor/factory argument):**

```ts
interface PluginContext {
  env: NodeJS.ProcessEnv;   // .env already loaded
  apiUrl?: string;          // api_url from the front matter, if any
  baseDir: string;          // folder of the Markdown script
}
```

**Getting `ServiceHandler` and `Optional`:**

Import them by name — the plugin is a regular module:

```js
import { ServiceHandler, Optional } from "markdown-to-media";
```

> This requires `markdown-to-media` to be resolvable from your project (`npm install markdown-to-media`). If you installed md2media globally, install it locally too — your plugins already need a local `node_modules` for their own dependencies anyway. If the import fails, the loader prints this exact hint.

### Rules

- The clip file **must be a `.wav`** (the final join runs through ffmpeg).
- Return `Optional.of(fileName)` — just the file name, not the full path.
- The cache key is `service:voice:text`, so your service name is part of the cache: switching engines never reuses wrong clips. Delete `output_dir` to force regeneration.
- Throwing is fine — the error surfaces with your plugin's file name.

---

## 4. Full example: Google Gemini TTS (JavaScript)

`services/gemini.mjs` — no npm dependencies needed (plain `fetch`):

```js
import fs from "node:fs/promises";
import path from "node:path";
import { ServiceHandler, Optional } from "markdown-to-media";

const MODEL = "gemini-3.8-flash-tts";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export default class GeminiHandler extends ServiceHandler {
  getServiceName() {
    return "gemini";
  }

  async generateVoice(parsedMarkdown) {
    const fileName = this.generateHashForFileName(parsedMarkdown) + ".wav";
    const outputFilePath = path.join(path.resolve(parsedMarkdown.output_dir), fileName);
    if (this.checkIfFileExist(outputFilePath)) return Optional.of(fileName);

    const response = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: parsedMarkdown.text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { voice: parsedMarkdown.character.voice } }
        }
      })
    });
    if (!response.ok) throw new Error(`Gemini TTS failed (${response.status}): ${await response.text()}`);

    const result = await response.json();
    const audio = result?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audio) throw new Error("Gemini TTS returned no audio");

    await fs.writeFile(outputFilePath, Buffer.from(audio, "base64"));
    return Optional.of(fileName);
  }
}
```

```bash
echo "GEMINI_API_KEY=your-key" >> .env
```

```yaml
characters:
  - name: Narrador
    voice: Kore            # https://ai.google.dev/gemini-api/docs/speech-generation#prebuilt-voices
    service: gemini
```

---

## 5. Full example: TypeScript + your own dependency

TypeScript plugins need no build step. If you prefer an SDK over `fetch`, install it **in your project** — plugins resolve their imports from your project's `node_modules`:

```bash
npm install @google/genai
```

`services/gemini.ts`:

```ts
import fs from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { ServiceHandler, Optional, type ParsedMarkdown } from "markdown-to-media";

export default class GeminiHandler extends ServiceHandler {
  private ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
    httpOptions: { apiVersion: "v1beta" }   // TTS requires v1beta
  });

  getServiceName(): string {
    return "gemini";
  }

  async generateVoice(parsedMarkdown: ParsedMarkdown) {
    const fileName = this.generateHashForFileName(parsedMarkdown) + ".wav";
    const outputFilePath = path.join(path.resolve(parsedMarkdown.output_dir), fileName);
    if (this.checkIfFileExist(outputFilePath)) return Optional.of(fileName);

    const response = await this.ai.models.generateContent({
      model: "gemini-3.8-flash-tts",
      contents: [{ role: "user", parts: [{ text: parsedMarkdown.text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { voice: parsedMarkdown.character.voice } }
      }
    });

    const audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audio) throw new Error("Gemini TTS returned no audio");

    await fs.writeFile(outputFilePath, Buffer.from(audio, "base64"));
    return Optional.of(fileName);
  }
}
```

The `ServiceHandler` import gives you full type checking, and `extends ServiceHandler` works directly — no casts needed.

---

## 6. Factory form

Useful when your implementation needs setup (SDK clients, validation) at load time:

```js
export default (ctx) => {
  if (!ctx.env.MY_API_KEY) {
    throw new Error("MY_API_KEY is required — add it to your .env");
  }
  return new MyHandler({ apiKey: ctx.env.MY_API_KEY, apiUrl: ctx.apiUrl });
};
```

---

## 6.1 Publishing your own plugin as an npm package

A plugin is just an npm package. Conventions:

```json
{
  "name": "md2media-plugin-gemini",
  "type": "module",
  "main": "index.js",
  "exports": "./index.js",
  "peerDependencies": {
    "markdown-to-media": "^1.0.0"
  },
  "devDependencies": {
    "markdown-to-media": "^1.0.0"
  }
}
```

- **Name it `md2media-plugin-*`** so users get auto-discovery: `npm install md2media-plugin-gemini` and it just works.
- Declare `markdown-to-media` as a **peerDependency** (the host provides it) and as a **devDependency** (so it resolves while you develop and test locally — including when the package is symlinked with `npm link`).
- Ship compiled JS (ESM or CJS), as any npm package does — the consumer runs it directly.

Users then simply:

```bash
npm install md2media-plugin-gemini
npm run audio
```

---

## 7. Troubleshooting

| Problem | Fix |
|---------|-----|
| `Cannot find package 'markdown-to-media'` (in a plugin) | Install md2media **in your project**: `npm install markdown-to-media`. Plugins import it by name. |
| `Failed to load plugin ... Cannot find package 'x'` | Install the dependency in **your project**: `npm install x`. |
| `must default-export a class extending ServiceHandler` | Check the export: `export default class ... extends ServiceHandler`. |
| `No service handler matched "x"` | The `service:` value doesn't match any `getServiceName()`. Check spelling (case-sensitive). |
| Plugin not loaded | File must be in `services/` next to the script (or listed under `services:`), with a supported extension, not starting with `.`, not a `.d.ts`. |
| TypeScript plugin not loaded | Ensure the file ends in `.ts`/`.mts`/`.cts` and has no syntax errors — errors surface with the file path. |
| Wrong/old clip returned | Cache key is `service:voice:text`. Delete `output_dir` to force regeneration. |
| `GEMINI_API_KEY is not set` | Add it to `.env` in the directory where you run `md2media`. |

See also: [Usage guide](usage.md) • [Manual](manual.md)

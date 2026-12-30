# Custom voices — using and writing TTS services

`md2media` speaks with two built-in engines (`loquendo` and `voicevox`), plus **any** engine you add: Google Gemini, ElevenLabs, Azure, a local model, your own API.

There are two ways to get a new voice:

1. **Use an existing implementation** — drop a file into `services/`, or install an npm plugin. No code to write.
2. **Write your own** — a small file that receives each line of text and returns a `.wav` clip.

---

## 1. Using a custom voice

### 1.1 Install a plugin from npm

```bash
npm install md2media-plugin-gemini
```

Packages named `md2media-plugin-*` listed in your project's `package.json` are **loaded automatically** — nothing else to configure.

Any other package name works too, if you list it explicitly:

```markdown
---
services:
  - md2media-plugin-elevenlabs
  - ./services/my-local-implementation.ts
---
```

(`services` also accepts the alias `plugins`.)

### 1.2 Use a local file

Every `*.js`, `*.mjs`, `*.cjs`, `*.ts`, `*.mts`, `*.cts` file in the `services/` folder **next to your script** is loaded automatically (files starting with `.` and `*.d.ts` are ignored). TypeScript works with no build step.

`md2media init` already ships a complete Google Gemini implementation in `services/example.mjs`. To use it:

1. Copy it to your own file if you want to adapt it (or use it as-is).
2. Add your API key:

   ```bash
   echo "GEMINI_API_KEY=your-key" >> .env
   ```

3. Point a character at it:

   ```yaml
   characters:
     - name: Narrador
       voice: Kore        # voice passed to the engine
       service: gemini    # must match the name the file declares
   ```

When the script runs you'll see:

```
[md2media] Loaded custom service "gemini" from services/example.mjs
```

### 1.3 Where implementations come from

| Source | How to use it |
|--------|---------------|
| `services/` folder next to the script | Automatic. |
| `md2media-plugin-*` packages in your `package.json` | Automatic after `npm install`. |
| `services:` (or `plugins:`) config key | File/folder paths (relative to the script) or npm package names. |

If two implementations declare the same service name, **local files win**, then npm packages, then the built-ins (`loquendo`, `voicevox`). So a local `services/voicevox.ts` overrides the built-in VOICEVOX service.

A `service:` value that matches nothing is reported and the line is skipped:

```
[md2media] No service handler matched "gemini". Check characters[].service in your config. Line skipped.
```

---

## 2. Writing your own

A service file default-exports a **class extending `ServiceHandler`** with two methods:

```js
import { ServiceHandler } from "markdown-to-media";

export default class MyHandler extends ServiceHandler {
  getServiceName() {
    return "my-service";          // ← the `service:` value characters use
  }

  async generateVoice(parsedMarkdown) {
    // 1. Reuse the clip when this exact line was generated before
    const cached = this.getCachedVoiceFile(parsedMarkdown);
    if (cached.isPresent()) return cached;

    // 2. Ask your engine for the audio
    const audio = await myTts.generate(parsedMarkdown.text);

    // 3. Write the clip to the cache folder and return its name
    return this.saveVoiceFile(parsedMarkdown, audio);
  }
}
```

Put the file in `services/` (or list it under `services:`) and use it:

```yaml
characters:
  - name: Narrador
    voice: anything-your-engine-expects
    service: my-service
```

### What you receive in `generateVoice`

| Field | Description |
|-------|-------------|
| `parsedMarkdown.text` | The line to speak (after `replacements`). |
| `parsedMarkdown.character` | `{ name, voice, service }` from your config. |
| `parsedMarkdown.output_dir` | Absolute folder where clips live. |

### Helpers available on `this`

| Member | Purpose |
|--------|---------|
| `getServiceName()` | *Required.* The `service:` name this handler claims. |
| `generateVoice(parsedMarkdown)` | *Required.* Generate one clip and return `Optional.of(fileName)`. |
| `getCachedVoiceFile(parsedMarkdown, ext?)` | Returns the cached clip if it exists — call it first. |
| `saveVoiceFile(parsedMarkdown, data, ext?)` | Writes the audio to the cache and returns `Optional.of(fileName)` — call it last. |
| `getOutputFilePath(parsedMarkdown, fileName?)` | Full path of a clip inside `output_dir`. |
| `getOutputFileName(parsedMarkdown, ext?)` | The cache-aware clip name. |

Rules:

- The clip must be a **`.wav`** (the final join runs through ffmpeg).
- Return just the **file name**, not the full path (`Optional.of(fileName)`).
- The cache key is `service:voice:text`, so switching engines never reuses the wrong clips. Delete `output_dir` to force regeneration.
- Throwing is fine — the error surfaces together with your file's name.

### Alternative exports

Instead of a class you can default-export:

- a **factory function** `(ctx) => handler`, useful for setup/validation at load time:

  ```js
  export default (ctx) => {
    if (!ctx.env.MY_API_KEY) {
      throw new Error("MY_API_KEY is required — add it to your .env");
    }
    return new MyHandler({ apiKey: ctx.env.MY_API_KEY, apiUrl: ctx.apiUrl });
  };
  ```

- or an **already-instantiated handler**.

The context object gives you:

```ts
{
  env: NodeJS.ProcessEnv;   // .env already loaded
  apiUrl?: string;          // api_url from the front matter, if any
  baseDir: string;          // folder of the Markdown script
}
```

### Full example: Google Gemini (JavaScript, no dependencies)

`services/gemini.mjs` — uses plain `fetch`:

```js
import { ServiceHandler } from "markdown-to-media";

const MODEL = "gemini-3.8-flash-tts";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export default class GeminiHandler extends ServiceHandler {
  getServiceName() {
    return "gemini";
  }

  async generateVoice(parsedMarkdown) {
    const cached = this.getCachedVoiceFile(parsedMarkdown);
    if (cached.isPresent()) return cached;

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

    return this.saveVoiceFile(parsedMarkdown, Buffer.from(audio, "base64"));
  }
}
```

```bash
echo "GEMINI_API_KEY=your-key" >> .env
```

```yaml
characters:
  - name: Narrador
    voice: Kore   # https://ai.google.dev/gemini-api/docs/speech-generation#prebuilt-voices
    service: gemini
```

### Full example: TypeScript + your own dependency

TypeScript files run with no build step. If your service needs an SDK, install it **in your project** (plugins resolve imports from your project's `node_modules`):

```bash
npm install @google/genai
```

`services/gemini.ts`:

```ts
import { GoogleGenAI } from "@google/genai";
import { ServiceHandler, type ParsedMarkdown } from "markdown-to-media";

export default class GeminiHandler extends ServiceHandler {
  private ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
    httpOptions: { apiVersion: "v1beta" }   // TTS requires v1beta
  });

  getServiceName(): string {
    return "gemini";
  }

  async generateVoice(parsedMarkdown: ParsedMarkdown) {
    const cached = this.getCachedVoiceFile(parsedMarkdown);
    if (cached.isPresent()) return cached;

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

    return this.saveVoiceFile(parsedMarkdown, Buffer.from(audio, "base64"));
  }
}
```

---

## 3. Publishing your own plugin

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

- Name it **`md2media-plugin-*`** so users get auto-discovery: `npm install md2media-plugin-gemini` and it just works.
- Declare `markdown-to-media` as a **peerDependency** (the host provides it) and as a **devDependency** (so it resolves while you develop and test).
- Ship compiled JavaScript, as any npm package does.

Users then simply:

```bash
npm install md2media-plugin-gemini
npm run audio
```

---

## 4. Troubleshooting

| Problem | Fix |
|---------|-----|
| `Cannot find package 'markdown-to-media'` (inside a plugin) | Install md2media **in your project**: `npm install markdown-to-media`. |
| `Failed to load plugin ... Cannot find package 'x'` | Install the dependency in **your project**: `npm install x`. |
| `must default-export a class extending ServiceHandler` | Check the export: `export default class ... extends ServiceHandler`. |
| `No service handler matched "x"` | The `service:` value doesn't match any `getServiceName()` — check spelling (case-sensitive). |
| Plugin not loaded | It must be in `services/` next to the script (or listed under `services:`), with a supported extension, not starting with `.`, not a `.d.ts`. |
| TypeScript plugin not loaded | The file must end in `.ts`/`.mts`/`.cts` and parse without errors — errors surface with the file path. |
| Wrong/old clip returned | The cache key is `service:voice:text`. Delete `output_dir` to force regeneration. |
| `GEMINI_API_KEY is not set` | Add it to `.env` in the directory where you run `md2media`. |

See also: [Usage guide](usage.md) • [Manual](manual.md)

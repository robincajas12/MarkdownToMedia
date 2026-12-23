<div align="center">

# md2media

> Turn Markdown scripts into spoken audio or video — a dialogue-to-podcast and video generator.

**Write your podcast or video as a Markdown dialogue. Let TTS voices act it out. Get audio or video files.**

[Quick start](#quick-start) • [Your first project](#your-first-project) • [Writing a script](#writing-a-script) • [Configuration](#configuration) • [Commands](#commands) • [Videos](#videos) • [Custom voices](#custom-voices) • [Docs](#docs)

</div>




https://github.com/user-attachments/assets/1e236fdd-a6e0-4cbf-bd6f-363f0e9e237d


---

## Quick start

Requirements: **Node.js 18+**, **ffmpeg** in your `PATH`, and at least one TTS engine ([Loquendo](docs/setup/loquendo.md), [VOICEVOX](docs/setup/voicevox.md), or [your own](#custom-voices)).

```bash
npx markdown-to-media init mi-podcast   # create the project + install everything
cd mi-podcast
npm run audio                           # speak index.md → result.wav
```

That's it — `result.wav` appears in your project folder.

---

## Your first project

`npx markdown-to-media init mi-podcast` generates a ready-to-run project:

```
mi-podcast/
├── package.json          # the npm scripts (audio, video)
├── index.md              # ← your script
├── config.yml            # characters and voices
├── .env.template         # copy to .env and add your TTS paths / API keys
└── services/
    └── example.mjs       # a working custom voice (Google Gemini) — copy & adapt
```

Open `index.md` and write your dialogue:

```markdown
---
use:
  - ./config.yml
---

# En el bar
@Narrador: ¿Y al final qué, fuisteis a la playa el domingo?
@Carlos: Ni de broma. Mira cómo está el cielo.
@Leonor: Yo os lo dije, mejor ver la peli en casa.
```

Then generate the audio:

```bash
npm run audio
```

```
./result.wav
```

To change who speaks with which voice, edit `config.yml` (see [Configuration](#configuration)).

---

## Writing a script

A script is a normal Markdown file: an optional YAML **front matter** block at the top, then the **dialogue**.

### Dialogue rules

- Every spoken line starts with `@Name:` — the name must **exactly match** a character defined in your config (case-sensitive).
- Lines after a `@Name:` without a new `@Name:` are appended to the same spoken line — handy for long paragraphs:

  ```
  @Carlos: Primera parte del dialogo.
  Segunda parte que se agrega a la misma linea hablada.
  ```

- `#` headings and blank lines are ignored — use them to organize scenes.
- A `@Name:` with empty text is skipped.

### Characters and services

Each character is declared once, with the voice and the TTS service to use:

```yaml
characters:
  - name: Narrador
    voice: Jorge         # the voice id/name for that service
    service: loquendo    # which engine speaks this character
  - name: Zundamon
    voice: 5             # VOICEVOX speaker/style id, or a name like "Zundamon (ノーマル)"
    service: voicevox
```

Lines of different characters can mix engines freely — every line goes to the service of its character.

### Putting everything in the front matter

No extra files needed if you prefer one file:

```markdown
---
output_dir: ./cache
output_file: ./guion.wav
characters:
  - name: Narrador
    voice: Jorge
    service: loquendo
---

# En el bar
@Narrador: ¿Y al final qué, fuisteis a la playa el domingo?
```

### Sharing config between scripts with `use:`

List YAML files under `use:` and they are merged over the front matter (later files win). Handy when several scripts share the same characters:

```markdown
---
use:
  - ./config.yml
  - ./characters.config.yml
---
```

Any key from the front matter can live in those files (`characters`, `output_dir`, `output_file`, `replacements`, `services`…). There is no rule about how to split them: one file, several files, or just the front matter all work.

---

## Configuration

### Front matter / config keys

| Key | Type | Description |
|-----|------|-------------|
| `use` | `string[]` | YAML files to load and merge (relative to the script). |
| `characters` | `object[]` | Who speaks: `name`, `voice`, `service`. |
| `output_dir` | `string` | Where the per-line clips are cached (default `./cache`). |
| `output_file` | `string` | Final file (default `./result.wav` for audio, `./result.mp4` for video). |
| `services` | `string[]` | Extra custom voices: file paths or npm package names (see [Custom voices](#custom-voices)). |
| `replacements` | `object` | Text substitutions applied before speaking. |

Example `config.yml`:

```yaml
output_dir: ./cache
output_file: ./result.wav

replacements:
  "ñ": "ni"
  "¡": ""

characters:
  - name: Narrador
    voice: Jorge
    service: loquendo
  - name: Zundamon
    voice: 5
    service: voicevox
```

> Replacements are simple string substitutions (not regex). Each key is replaced by its value in every line.

### Environment variables (`.env`)

Copy `.env.template` to `.env` and fill in what you need:

| Variable | Used for | Default |
|----------|----------|---------|
| `LOQUENDO_PATH` | Path to `TTSFileGenerator.exe` (Loquendo) | `""` |
| `OS` | `LINUX` triggers `wine` for Loquendo | `LINUX` |
| `VOICEVOX_URL` | Base URL of your VOICEVOX server | `http://127.0.0.1:50021` |
| `GEMINI_API_KEY` | Only if you use the Gemini example voice | — |

---

## Commands

```bash
md2media init [dir]        # scaffold a project (installs dependencies too)
md2media init --no-install # scaffold without installing
md2media audio -f <file>   # generate audio from a script
md2media video -f <file>   # generate video from a script (needs <image> blocks)
md2media --help            # all options
```

Inside a scaffolded project you don't need the CLI directly — the npm scripts wrap it:

```bash
npm run audio    # md2media audio -f index.md
npm run video    # md2media video -f index.md
```

If you prefer a global command instead of `npx`:

```bash
npm install -g markdown-to-media
md2media --help
```

---

## Videos

Videos are made of `<image>` blocks. Each block is one segment: a background image plus the narration spoken over it.

```markdown
---
use:
  - ./config.yml
---

<image source="./cat1.jpg">
  @Narrador: Los gatos duermen entre 12 y 16 horas al día.
</image>
<image source="./cat2.jpg">
  @Narrador: Pueden rotar sus orejas 180 grados.
</image>
```

```bash
npm run video
# -> ./result.mp4
```

---

## Caching

Per-line clips are cached in `output_dir` using a hash of `service:voice:text`:

- Rerunning a script only generates the lines that changed.
- Delete the `cache/` folder to force everything to regenerate.

---

## Custom voices

Besides the built-in `loquendo` and `voicevox`, you can speak with **any** TTS engine — Google Gemini, ElevenLabs, Azure, your own API:

**Option A — drop a file in `services/`** (JavaScript or TypeScript, no build step). `md2media init` already ships a complete Google Gemini implementation in `services/example.mjs`:

```js
import { ServiceHandler } from "markdown-to-media";

export default class GeminiHandler extends ServiceHandler {
  getServiceName() { return "gemini"; }          // the `service:` value

  async generateVoice(pm) {
    const cached = this.getCachedVoiceFile(pm);  // reuse cached clip
    if (cached.isPresent()) return cached;

    const audio = await myTts.generate(pm.text); // your engine here

    return this.saveVoiceFile(pm, audio);        // write clip + return its name
  }
}
```

Then use it like any other character:

```yaml
characters:
  - name: Narrador
    voice: Kore            # whatever your engine expects
    service: gemini        # matches getServiceName()
```

**Option B — install a plugin from npm:**

```bash
npm install md2media-plugin-gemini
```

Packages named `md2media-plugin-*` are picked up automatically from your `package.json`. Any other package can be listed explicitly:

```markdown
---
services:
  - md2media-plugin-elevenlabs
  - ./services/my-local-implementation.ts
---
```

Full guide (helpers, factory form, publishing your own plugin): **[docs/plugins.md](docs/plugins.md)**.

---

## Docs

| Doc | Description |
|-----|-------------|
| [`docs/usage.md`](docs/usage.md) | Complete usage guide: syntax, config, caching, troubleshooting |
| [`docs/plugins.md`](docs/plugins.md) | Custom voices: write your own TTS service (JS/TS, Gemini example) |
| [`docs/setup/node.md`](docs/setup/node.md) | Install Node.js |
| [`docs/setup/ffmpeg.md`](docs/setup/ffmpeg.md) | Install ffmpeg |
| [`docs/setup/env.md`](docs/setup/env.md) | Set up the `.env` file |
| [`docs/setup/voicevox.md`](docs/setup/voicevox.md) | Set up VOICEVOX |
| [`docs/setup/loquendo.md`](docs/setup/loquendo.md) | Set up Loquendo |
| [`docs/manual.md`](docs/manual.md) | Dependency overview |

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you'd like to change.

```bash
npm test        # run the test suite
npm run build   # compile to dist/
```

---

## License

[ISC](LICENSE)

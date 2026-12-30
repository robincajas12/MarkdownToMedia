<div align="center">

# md2media

> Turn Markdown scripts into spoken audio or video — a dialogue-to-podcast and video generator.

**Write your podcast or video as a Markdown dialogue. Let TTS voices act it out. Get audio or video files.**

[Requirements](#requirements) • [Install](#install) • [First steps](#first-steps) • [Writing a script](#writing-a-script) • [Configuration](#configuration) • [Commands](#commands) • [Videos](#videos) • [Custom voices](#custom-voices) • [Troubleshooting](#troubleshooting)

</div>

https://github.com/user-attachments/assets/1e236fdd-a6e0-4cbf-bd6f-363f0e9e237d

---

## Requirements

| What | Why | Install |
|------|-----|---------|
| **Node.js 18+** (includes `npm`) | Runs the CLI | https://nodejs.org or [docs/setup/node.md](docs/setup/node.md) |
| **ffmpeg** | Joins the clips into the final audio/video file | [docs/setup/ffmpeg.md](docs/setup/ffmpeg.md) |
| **At least one TTS engine** | Actually speaks the lines | [Loquendo](docs/setup/loquendo.md) · [VOICEVOX](docs/setup/voicevox.md) · [your own / a plugin](#custom-voices) |

You need **one** TTS engine, not all of them. Check the two basics:

```bash
node -v        # v18 or higher
ffmpeg -version
```

---

## Install

You don't install anything globally to get started — `npx` runs the package on demand:

```bash
npx markdown-to-media init mi-podcast
```

This creates the project **and installs its dependencies** (see [First steps](#first-steps)).

If you prefer a global `md2media` command:

```bash
npm install -g markdown-to-media
md2media --help
```

Inside a scaffolded project you never need the CLI directly — npm scripts wrap it:

```bash
npm run audio    # md2media audio -f index.md
npm run video    # md2media video -f index.md
```

---

## First steps

### 1. Create the project

```bash
npx markdown-to-media init mi-podcast
cd mi-podcast
```

`init` generates a ready-to-run project:

```
mi-podcast/
├── package.json          # npm scripts: audio, video
├── index.md              # ← your script
├── config.yml            # characters and voices
├── .env.template         # copy to .env and add your TTS paths / API keys
└── services/
    └── example.mjs       # a working custom voice (Google Gemini) — copy & adapt
```

It also runs the dependency install for you (npm, or pnpm/yarn/bun if it finds their lockfile). Use `md2media init --no-install` to skip that step, and `md2media init --force` to overwrite existing files.

### 2. Set up one TTS engine

The template `config.yml` speaks with `service: loquendo`. Pick an engine and configure it:

- **VOICEVOX** — start the VOICEVOX server, then point `config.yml` at it: [docs/setup/voicevox.md](docs/setup/voicevox.md)
- **Loquendo** — install it under wine and set `LOQUENDO_PATH` in `.env`: [docs/setup/loquendo.md](docs/setup/loquendo.md)
- **Google Gemini** (shipped example) — copy `.env.template` to `.env` and set `GEMINI_API_KEY`: [docs/plugins.md](docs/plugins.md)

```bash
cp .env.template .env     # then edit .env
```

### 3. Write your script

Open `index.md`:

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

### 4. Generate the audio

```bash
npm run audio
```

Result: `result.wav` appears in your project folder, and the per-line clips are cached in `cache/`.

Run it again and it finishes almost instantly — only lines you changed are regenerated.

---

## Writing a script

A script is a normal Markdown file: a YAML **front matter** block at the top, then the **dialogue**.

> The front matter block (`---` … `---`) must be the very first thing in the file — it is how the script declares its configuration. A script without it fails with `No value present`. Even if you keep all settings in external files, list them there, e.g. `use: [./config.yml]`.

### Dialogue rules

- Every spoken line starts with `@Name:` — the name must **exactly match** a character defined in your config (case-sensitive). Unmatched lines are skipped with a warning:
  ```
  character(Nombre) not found in yml props, please verify
  ```
- Continuation lines are appended to the same spoken line — handy for long paragraphs:

  ```
  @Carlos: Primera parte del dialogo.
  Segunda parte que se agrega a la misma linea hablada.
  ```

- `#` headings and blank lines are ignored — use them to organize scenes (they also end the current spoken line).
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

Paths are resolved **relative to the script file**. A listed file that does not exist stops the run with an error, so check the spelling.

Any key from the front matter can live in those files (`characters`, `output_dir`, `output_file`, `replacements`, `services`…). There is no rule about how to split them: one file, several files, or just the front matter all work.

---

## Configuration

### Config keys (front matter or any `use:` file)

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `use` | `string[]` | — | YAML files to load and merge (relative to the script). |
| `characters` | `object[]` | `[]` | Who speaks: `name`, `voice`, `service`. |
| `output_dir` | `string` | `./cache` | Where the per-line clips are cached. |
| `output_file` | `string` | `./result.wav` (audio) · `./result.mp4` (video) | Final file. For video, the extension is forced to `.mp4`. |
| `services` | `string[]` | — | Extra custom voices: file paths or npm package names (see [Custom voices](#custom-voices)). |
| `replacements` | `object` | `{}` | Text substitutions applied before speaking. |
| `api_url` | `string` | — | Endpoint passed to custom services that need one (also accepts `apiUrl` / `url`). |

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

> Replacements are simple string substitutions (not regex). Each key is replaced by its value in every line, before the text is sent to the TTS engine.

### Environment variables (`.env`)

Copy `.env.template` to `.env` and fill in what you need:

```bash
cp .env.template .env
```

The file is read from the **directory where you run the command**, so run `md2media` (or `npm run audio`) from the folder that contains `.env`.

| Variable | Used for | Default |
|----------|----------|---------|
| `LOQUENDO_PATH` | Path to `TTSFileGenerator.exe` (Loquendo) | `""` |
| `OS` | `LINUX` runs Loquendo through `wine` — the only supported value | `LINUX` |
| `VOICEVOX_URL` | Base URL of your VOICEVOX server | `http://127.0.0.1:50021` |
| `GEMINI_API_KEY` | Only if you use the Gemini example voice | — |

Only set the variables for the engines you actually use.

---

## Commands

```bash
md2media init [dir]         # scaffold a project (installs dependencies too)
md2media init --no-install  # scaffold without installing
md2media init --force       # overwrite existing files
md2media audio -f <file>    # generate audio from a script
md2media video -f <file>    # generate video from a script (needs <image> blocks)
md2media --help             # all options
md2media <command> --help   # options for one command
```

`-f` is required for `audio` and `video`. Full reference: [docs/manual.md](docs/manual.md).

Run commands **from the project folder**: `.env` and `<image source>` paths are resolved from your working directory, while `use:`/`services:` paths are relative to the script file.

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
```

Result: `result.mp4` in the project folder (the command prints its full path). Each segment is cached in `cache/`, so reruns only rebuild what changed.

Notes:

- `source` paths are resolved **from the directory where you run the command**, so keep the images next to the script and run from there (or use absolute paths).
- A script needs at least one `<image>` block to produce a video.
- The final video is always `.mp4`, whatever `output_file` says.

---

## Caching

Per-line clips are cached in `output_dir` using a hash of `service:voice:text`:

- Rerunning a script only generates the lines that changed.
- Changing the voice or the service produces a different clip (no stale audio).
- Delete the `cache/` folder to force everything to regenerate.
- Video segments (and their joined audio) are cached there too, keyed by image content + narration.

---

## Custom voices

Besides the built-in `loquendo` and `voicevox`, you can speak with **any** TTS engine — Google Gemini, ElevenLabs, Azure, your own API.

**Option A — use a ready implementation.** `md2media init` ships a complete Google Gemini implementation in `services/example.mjs`: copy it, put your API key in `.env`, and point a character at it:

```yaml
characters:
  - name: Narrador
    voice: Kore            # a Gemini voice name
    service: gemini        # matches the name declared in the file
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

Files in the `services/` folder next to your script are loaded automatically (JavaScript or TypeScript, no build step).

Full guide (what a service must do, the bundled example, writing your own): **[docs/plugins.md](docs/plugins.md)**.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `Error: make sure the file exists` | The path given to `-f` does not exist. |
| `ERR_INVALID_ARG_TYPE` on `path` | You ran `audio`/`video` without `-f <file>`. |
| `No value present` | The script has no front matter — start the file with `---`. |
| `character(X) not found in yml props, please verify` | The `@X:` name doesn't match any `characters[].name` exactly (case-sensitive). |
| `[md2media] No service handler matched "X"` | `service:` doesn't match any known engine — check spelling, or add the plugin that provides it. |
| `spawn ffmpeg ENOENT` / no final file | ffmpeg is not installed or not in `PATH` — see [docs/setup/ffmpeg.md](docs/setup/ffmpeg.md). |
| Loquendo fails | `LOQUENDO_PATH` set, `OS=LINUX`, wine installed — see [docs/setup/loquendo.md](docs/setup/loquendo.md). |
| VOICEVOX fails or sounds wrong | The server must be running; check `VOICEVOX_URL`. An unknown voice name falls back to style id `3`, so verify names/ids in `curl http://127.0.0.1:50021/speakers`. |
| `ENOENT` on a `use:` file | The YAML file listed under `use:` doesn't exist — paths are relative to the script. |
| `ENOENT` on an image | `<image source>` paths resolve from the folder where you run the command. |
| Changes to text didn't reach the audio | Delete `cache/` — clips are keyed by `service:voice:text`. |
| `replacements` have no effect | Keys are exact strings, not regex; they are case-sensitive. |

More: [docs/usage.md](docs/usage.md) • [docs/plugins.md](docs/plugins.md)

---

## Docs

| Doc | Description |
|-----|-------------|
| [`docs/usage.md`](docs/usage.md) | Complete usage guide: install, syntax, config, caching, workflows, troubleshooting |
| [`docs/plugins.md`](docs/plugins.md) | Custom voices: use a plugin or write your own TTS service |
| [`docs/manual.md`](docs/manual.md) | Quick reference: commands, config keys, requirements |
| [`docs/setup/node.md`](docs/setup/node.md) | Install Node.js |
| [`docs/setup/ffmpeg.md`](docs/setup/ffmpeg.md) | Install ffmpeg |
| [`docs/setup/env.md`](docs/setup/env.md) | Set up the `.env` file |
| [`docs/setup/voicevox.md`](docs/setup/voicevox.md) | Set up VOICEVOX |
| [`docs/setup/loquendo.md`](docs/setup/loquendo.md) | Set up Loquendo |

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you'd like to change.

---

## License

[ISC](LICENSE)

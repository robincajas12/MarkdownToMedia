# md2media — Usage Guide

`md2media` turns a Markdown **script** (a dialogue between named characters) into a single **audio file** (WAV) or a **video file** (MP4). Every spoken line is converted to speech by a TTS service, and the clips are joined into one final file.

This guide covers everything you need as a user: requirements, installation, the script format, every configuration option, common workflows and troubleshooting.

---

## 1. Requirements

| Dependency | Needed for | Notes |
|------------|-----------|-------|
| **Node.js 18+** (with `npm`) | Running the CLI | https://nodejs.org — see [setup/node.md](setup/node.md) |
| **ffmpeg** | Joining the clips into the final file | Must be available in `PATH` — see [setup/ffmpeg.md](setup/ffmpeg.md) |
| **One TTS engine** | Speaking the lines | Loquendo, VOICEVOX, a plugin, or your own service (see [§7](#7-tts-services)) |
| **wine** *(optional)* | Loquendo only | Linux only — see [setup/loquendo.md](setup/loquendo.md) |
| **VOICEVOX server** *(optional)* | VOICEVOX only | A running instance — see [setup/voicevox.md](setup/voicevox.md) |

You need **one** TTS engine, not all of them. Verify the basics:

```bash
node -v            # v18 or higher
ffmpeg -version    # prints version info
```

---

## 2. Installation

Two ways to get the `md2media` command:

### Option A — run it on demand with `npx` (no install)

```bash
npx markdown-to-media --help
```

### Option B — install it globally

```bash
npm install -g markdown-to-media
md2media --help
```

Both run the same CLI. Inside a scaffolded project you normally use the npm scripts instead (`npm run audio`, `npm run video`), which call the CLI for you.

---

## 3. First run (from a clean machine)

```bash
# 1. Scaffold a project (creates files AND installs dependencies)
npx markdown-to-media init mi-podcast

# 2. Enter the project
cd mi-podcast

# 3. Configure at least one TTS engine (see §7)
cp .env.template .env
#    then edit .env with your engine settings

# 4. Generate the audio
npm run audio
```

**Expected result:** `result.wav` in the project folder, plus the per-line clips in `cache/`.

`init` creates:

```
mi-podcast/
├── package.json          # npm scripts: audio, video
├── index.md              # your script
├── config.yml            # characters and voices
├── .env.template         # copy to .env
└── services/
    └── example.mjs       # working Google Gemini voice (optional)
```

Useful `init` flags:

```bash
npx markdown-to-media init mi-podcast --no-install   # create files, skip npm install
npx markdown-to-media init mi-podcast --force        # overwrite existing files
npx markdown-to-media init .                         # scaffold into the current folder
```

`init` installs with npm by default; if the folder already has a `pnpm-lock.yaml`, `yarn.lock` or `bun.lock` file, it uses that package manager instead.

---

## 4. The Markdown script format

A script has two parts:

1. A **YAML front matter** block at the top, wrapped in `---` lines.
2. The **dialogue**, written as `@CharacterName: text`.

> The front matter must be the first thing in the file. Without it the run stops with `No value present`.

### 4.1 Front matter

Everything can live directly in the script — no extra files required:

```markdown
---
output_dir: ./cache
output_file: ./result.wav
characters:
  - name: Narrador
    voice: Jorge
    service: loquendo
---

# En el bar
@Narrador: ¿Y al final qué, fuisteis a la playa el domingo?
```

Or you can load external YAML files with `use:` (see [§5](#5-external-config-files-use)):

```markdown
---
use:
  - ./config.yml
  - ./characters.config.yml
---
```

### 4.2 Dialogue

Each spoken line starts with `@Name:` followed by the text:

```markdown
# Escena 1: Intro
@Narrador: Hola a todos y bienvenidos a un nuevo episodio.
@Carlos: Muy bien, con muchas ganas de hablar.
@Leonor: Claro que si. Y es que la noticia de hoy da para mucho.
```

Rules:

- The name must **exactly match** a `name` in `characters` (case-sensitive). If it doesn't, the line is skipped and this warning appears:
  ```
  character(Nombre) not found in yml props, please verify
  ```
- Lines after a `@Name:` without a new `@Name:` are **appended to the same spoken line** — useful for long paragraphs:

  ```
  @Carlos: Primera parte del dialogo.
  Segunda parte que se agrega a la misma linea hablada.
  ```

  Both lines are spoken as one clip.
- `#` headings and blank lines are ignored (they separate scenes and end the current spoken line).
- A `@Name:` with empty text is skipped.

Full example:

````markdown
---
use:
  - ./config.yml
---
# Escena 1: Intro
@Narrador: Hola a todos y bienvenidos a un nuevo episodio de nuestro podcast de tecnologia.
@Carlos: Muy bien, con muchas ganas de hablar.
@Leonor: Claro que si. Y es que la noticia de hoy da para mucho.
# Escena 2: Que ofrece
@Narrador: A ver, Leonor, que tiene de especial esta version?
@Leonor: Pues principalmente mas seguridad y controles parentales.
@Carlos: Eso me parece muy bien.
# Escena 3: Cierre
@Narrador: Chao chao!
````

---

## 5. Configuration reference

### 5.1 Config keys

Valid in the front matter **and** in any file listed under `use:`:

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `use` | `string[]` | — | YAML files to load and merge, relative to the script. |
| `characters` | `object[]` | `[]` | Who speaks: `name`, `voice`, `service`. |
| `output_dir` | `string` | `./cache` | Folder for the per-line clips (and video segments). |
| `output_file` | `string` | `./result.wav` (audio) / `./result.mp4` (video) | Final file. For video the extension is forced to `.mp4`. |
| `services` | `string[]` | — | Extra custom voice implementations: file paths or npm package names (alias: `plugins`). See [plugins.md](plugins.md). |
| `replacements` | `object` | `{}` | Text substitutions applied before speaking. |
| `api_url` | `string` | — | Endpoint handed to custom services that need one (aliases: `apiUrl`, `url`). |

### 5.2 External config files (`use:`)

Files listed under `use:` are merged over the front matter: **each file in order wins over the previous one, and all of them win over the front matter**. Paths are relative to the script file.

```markdown
---
use:
  - ./config.yml
  - ./characters.config.yml
---
```

There is no rule about how to split the configuration: one file, several files, or only the front matter all work. A file listed here that does not exist stops the run with an error.

Example `config.yml`:

```yaml
output_dir: ./cache
output_file: ./result.wav

replacements:
  "ñ": "ni"
  "¡": ""
  "á": "a"
  "é": "e"
  "í": "i"
  "ó": "o"
  "ú": "u"
```

Example `characters.config.yml`:

```yaml
characters:
  - name: Narrador
    voice: Jorge
    service: loquendo
  - name: Carlos
    voice: Carlos
    service: loquendo
  - name: Leonor
    voice: Leonor
    service: loquendo
  - name: Zundamon
    voice: 5
    service: voicevox
```

### 5.3 Characters

Each character has three fields:

| Key | Type | Description |
|-----|------|-------------|
| `name` | `string` | The name used in the script (`@name:`). Exact, case-sensitive match. |
| `service` | `string` | `loquendo`, `voicevox`, or the name provided by a custom service ([plugins.md](plugins.md)). |
| `voice` | `string` | The voice for that service — see [§7](#7-tts-services). |

Characters can point at different engines in the same script; each line goes to the engine of its character.

### 5.4 Replacements

Simple string substitutions applied to every line **before** speech generation:

```yaml
replacements:
  "ñ": "ni"
  "¡": ""
  "á": "a"
  "é": "e"
  "í": "i"
  "ó": "o"
  "ú": "u"
```

Use them to adapt text to engines that handle accents/symbols poorly. Keys are literal strings — **not** regex — and are case-sensitive (`"Á"` and `"á"` are different keys).

### 5.5 Environment variables (`.env`)

Read from a `.env` file in the **directory where you run the command**:

```bash
cp .env.template .env
```

| Variable | Used for | Default |
|----------|----------|---------|
| `LOQUENDO_PATH` | Absolute path to `TTSFileGenerator.exe` | empty |
| `OS` | `LINUX` runs Loquendo through `wine` — the only supported value | `LINUX` |
| `VOICEVOX_URL` | Base URL of a running VOICEVOX server | `http://127.0.0.1:50021` |
| `GEMINI_API_KEY` | Only for the bundled Gemini example service | — |

Example `.env`:

```bash
LOQUENDO_PATH=/home/<user>/.wine/drive_c/Program Files (x86)/Loquendo/LTTS7/bin/TTSFileGenerator.exe
OS=LINUX
VOICEVOX_URL=http://127.0.0.1:50021
```

Set only what your chosen engine needs. `.env` is gitignored — never commit it.

---

## 6. Commands

| Command | What it does |
|---------|--------------|
| `md2media init [dir]` | Creates a project (`package.json`, `index.md`, `config.yml`, `services/example.mjs`, `.env.template`) and installs its dependencies. |
| `md2media init --no-install` | Same, without installing dependencies. |
| `md2media init --force` | Overwrites files that already exist. |
| `md2media audio -f <file>` | Generates the audio file from a script. |
| `md2media video -f <file>` | Generates the video file from a script with `<image>` blocks. |
| `md2media --help` / `md2media <command> --help` | Shows all options. |

Notes:

- `-f, --file <path>` is **required** for `audio` and `video`.
- Run from the project folder: `.env` and `<image source>` paths resolve from your working directory; `use:` and `services:` paths resolve from the script's folder.
- In a scaffolded project use `npm run audio` / `npm run video`, or `npx md2media <command>` (it picks up the project's own install).

---

## 7. TTS services

### 7.1 Loquendo (`service: loquendo`)

- Legacy Spanish voices (Jorge, Carlos, Leonor…) driven through **wine** on Linux.
- `voice` is the exact Loquendo voice name, e.g. `Jorge`.
- Requires `LOQUENDO_PATH` and `OS=LINUX` in `.env`.
- Setup: [setup/loquendo.md](setup/loquendo.md).

### 7.2 VOICEVOX (`service: voicevox`)

- Free local Japanese TTS engine; `md2media` talks to its HTTP server.
- `voice` can be:
  - a **numeric speaker/style id** (e.g. `5`), or
  - a **name** matching `Speaker (Style)`, `Speaker Style`, or just `Speaker` (case-insensitive).
- Requires a running server (default `http://127.0.0.1:50021`, override with `VOICEVOX_URL`).
- If a name doesn't match any speaker, the engine silently falls back to style id `3` — double-check ids/names when the voice sounds wrong.
- List available voices:

  ```bash
  curl -s http://127.0.0.1:50021/speakers | python3 -m json.tool
  ```

- Setup: [setup/voicevox.md](setup/voicevox.md).

### 7.3 Custom services

Any other engine (Gemini, ElevenLabs, Azure, a local model…) is added as a service in the `services/` folder next to your script, or installed as an npm plugin. See **[plugins.md](plugins.md)**.

```yaml
characters:
  - name: Narrador
    voice: Kore
    service: gemini    # provided by services/gemini.mjs
```

When a script runs, you will see the loaded services in the output:

```
[md2media] Loaded custom service "gemini" from services/example.mjs
```

If no service matches a character, the line is skipped:

```
[md2media] No service handler matched "gemini". Check characters[].service in your config. Line skipped.
```

---

## 8. Generating audio

```bash
npm run audio          # or: md2media audio -f index.md
```

What happens:

1. The script and every file in `use:` are read.
2. Each dialogue line is sent to the engine of its character (or reused from cache).
3. ffmpeg joins all clips, in script order, into `output_file`.

Result: `./result.wav` (or whatever `output_file` says) in the folder where you ran the command, plus the clips in `output_dir`.

`npm run audio` prints a lot of ffmpeg output — that is normal. Check the file at the end.

---

## 9. Generating video

Each `<image>` block is one segment: a background image plus the narration spoken over it.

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

Result: `result.mp4` — the command prints its full path at the end. Intermediate segments (`.mp4`) and their joined audio (`.wav`) are cached in `output_dir`.

Details:

- `source` paths resolve **from the directory where you run the command**, not from the script folder. Run from the project folder, or use absolute paths.
- You need at least one `<image>` block with at least one `@Name:` line.
- The final extension is always `.mp4`.
- Changing an image or a line rebuilds only that segment.

---

## 10. Caching

Clips are cached in `output_dir` (default `./cache`) using a hash of `service:voice:text`:

- Rerunning a script only generates the lines that changed — a full rerun of an unchanged script is nearly instant.
- Changing the text, the voice or the service creates a new clip; nothing stale is reused.
- To force a full regeneration, delete the `cache/` folder.
- Video segments are cached too, keyed by the image content and the narration.

You can delete `cache/` freely at any time — it is regenerated on demand.

---

## 11. Workflow examples

### 11.1 Weekly podcast with shared characters

```bash
npx markdown-to-media init podcast
cd podcast
cp .env.template .env       # add your engine settings
```

Put shared characters in `config.yml`, then write one script per episode:

```
episodio-01.md
episodio-02.md
config.yml
```

```markdown
---
use:
  - ./config.yml
---
# Episodio 1
@Narrador: Bienvenidos al episodio uno.
@Carlos: Hoy hablamos de novedades.
```

(Add a second file to `use:` — e.g. `./episodio-01.yml` — when an episode needs its own `output_file` or extra characters.)

```bash
npx md2media audio -f episodio-01.md
```

(`npx md2media` picks up the CLI installed in the project; in a project with a global install you can call `md2media` directly.)

Only new/changed lines are synthesized; the rest come from `cache/`.

### 11.2 Narrated slideshow video

Keep images next to the script and run from that folder:

```markdown
---
use:
  - ./config.yml
---
<image source="./playa.jpg">
  @Narrador: El domingo fuimos a la playa.
</image>
<image source="./cielo.jpg">
  @Carlos: Y el cielo estaba espectacular.
</image>
<image source="./casa.jpg">
  @Leonor: Al final cenamos en casa.
</image>
```

```bash
npx md2media video -f slideshow.md
# -> /full/path/to/result.mp4
```

### 11.3 Mixed engines in one script

```yaml
characters:
  - name: Narrador
    voice: Jorge
    service: loquendo
  - name: Zundamon
    voice: 5
    service: voicevox
  - name: Asistente
    voice: Kore
    service: gemini
```

Each line goes to its own engine; the final file contains all of them in order.

### 11.4 Clean rebuild

```bash
rm -rf cache
npm run audio
```

Everything is regenerated from scratch.

---

## 12. Troubleshooting

| Problem | Likely cause / fix |
|---------|--------------------|
| `Error: make sure the file exists` | The path passed to `-f` is wrong. |
| `ERR_INVALID_ARG_TYPE` on `path` | `audio`/`video` was run without `-f <file>`. |
| `No value present` | The script has no front matter — the file must start with `---`. |
| `character(X) not found in yml props, please verify` | `@X:` doesn't match any `characters[].name` exactly (case-sensitive). |
| `[md2media] No service handler matched "X"` | No service named `X` — check `service:` spelling, or install/add the plugin that provides it. |
| `spawn ffmpeg ENOENT` or no final file | ffmpeg missing or not in `PATH` — [setup/ffmpeg.md](setup/ffmpeg.md). Clips are still generated in `cache/`. |
| Loquendo errors on Linux | Set `OS=LINUX` and `LOQUENDO_PATH`, install wine + the voice packs — [setup/loquendo.md](setup/loquendo.md). |
| `Unsupported OS: ...` | `OS` must be `LINUX`. |
| VOICEVOX errors / empty output | Server not running — start it and check `VOICEVOX_URL` (`curl http://127.0.0.1:50021/speakers`). |
| VOICEVOX speaks with the wrong voice | An unmatched name falls back to style id `3` — verify the id/name. |
| `ENOENT ... config.yml` when running | A file listed under `use:` doesn't exist — paths are relative to the script. |
| `ENOENT ... .jpg` when running video | `<image source>` resolves from your working directory — run from the folder with the images. |
| Old audio after editing text | Delete `cache/` — clips are keyed by `service:voice:text`. |
| `replacements` have no effect | Keys are exact, case-sensitive strings, not regex. |
| `Cannot find package 'markdown-to-media'` inside a plugin | Install it in your project: `npm install markdown-to-media` — [plugins.md](plugins.md). |

---

## See also

- [Custom voices (plugins)](plugins.md)
- [Quick reference (manual)](manual.md)
- [Setup: Node.js](setup/node.md) · [ffmpeg](setup/ffmpeg.md) · [.env](setup/env.md) · [VOICEVOX](setup/voicevox.md) · [Loquendo](setup/loquendo.md)

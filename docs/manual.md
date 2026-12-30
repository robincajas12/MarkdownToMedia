# md2media — Quick reference

## Requirements

| Dependency | Required for | Notes |
|------------|-------------|-------|
| **Node.js 18+** (with `npm`) | Running the CLI | [setup/node.md](setup/node.md) |
| **ffmpeg** | Joining audio/video clips | Must be in `PATH` — [setup/ffmpeg.md](setup/ffmpeg.md) |
| **One TTS engine** | Speaking the lines | `loquendo`, `voicevox`, or a custom service |
| **wine** *(optional)* | Loquendo | Linux only — [setup/loquendo.md](setup/loquendo.md) |
| **VOICEVOX server** *(optional)* | VOICEVOX | [setup/voicevox.md](setup/voicevox.md) |

## Install

```bash
npx markdown-to-media --help      # run on demand, nothing installed
npm install -g markdown-to-media  # or install globally -> md2media
```

## Commands

```bash
md2media init [dir]              # Scaffold a project + install its dependencies
md2media init [dir] --no-install # Scaffold without installing
md2media init [dir] --force      # Overwrite existing files
md2media audio -f <file.md>      # Generate audio (default: ./result.wav)
md2media video -f <file.md>      # Generate video from <image> blocks (default: ./result.mp4)
md2media --help                  # All options
md2media <command> --help        # Options for one command
```

`-f` is required for `audio` and `video`. Run commands from the folder that contains `.env` and your images; `use:`/`services:` paths are relative to the script file.

In a scaffolded project:

```bash
npm run audio    # md2media audio -f index.md
npm run video    # md2media video -f index.md
```

## Quick start

```bash
npx markdown-to-media init mi-podcast
cd mi-podcast
cp .env.template .env    # configure one TTS engine
npm run audio            # -> result.wav
```

## Config keys (front matter or `use:` files)

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `use` | `string[]` | — | YAML files to merge (relative to the script). |
| `characters` | `object[]` | `[]` | `name`, `voice`, `service` per character. |
| `output_dir` | `string` | `./cache` | Per-line clips / video segments. |
| `output_file` | `string` | `./result.wav` (audio), `./result.mp4` (video) | Final file; video is always `.mp4`. |
| `services` | `string[]` | — | Extra custom voices (paths or npm packages). Alias: `plugins`. |
| `replacements` | `object` | `{}` | Literal string substitutions before speaking. |
| `api_url` | `string` | — | Endpoint for custom services. Aliases: `apiUrl`, `url`. |

## Environment variables (`.env` in the working directory)

| Variable | Default | Used for |
|----------|---------|----------|
| `LOQUENDO_PATH` | empty | Path to `TTSFileGenerator.exe` |
| `OS` | `LINUX` | Only `LINUX` is supported (runs Loquendo through wine) |
| `VOICEVOX_URL` | `http://127.0.0.1:50021` | VOICEVOX server URL |
| `GEMINI_API_KEY` | — | The bundled Gemini example service |

## Script format

````markdown
---
use:
  - ./config.yml
---
# Scene
@Narrador: First spoken line.
@Carlos: Continuation lines join the previous spoken line.
````

- The front matter must start the file.
- `@Name:` must match a `characters[].name` exactly.
- `#` headings and blank lines are ignored.

## Video format

````markdown
---
use:
  - ./config.yml
---
<image source="./photo.jpg">
  @Narrador: Narration for this segment.
</image>
````

## Caching

Clips live in `output_dir`, keyed by `service:voice:text` (video segments also include the image). Delete `cache/` to force regeneration.

## See also

- [Usage guide](usage.md)
- [Custom voices (plugins)](plugins.md)
- [Setup: Node.js](setup/node.md) · [ffmpeg](setup/ffmpeg.md) · [.env](setup/env.md) · [VOICEVOX](setup/voicevox.md) · [Loquendo](setup/loquendo.md)

# md2media — Manual

## Dependencies

| Dependency | Required for | Notes |
|------------|-------------|-------|
| **Node.js** (v18+) | Running the CLI | |
| **ffmpeg** | Joining audio/video clips | Must be in `PATH` |
| **wine** | Loquendo TTS (optional) | Linux only |
| **Loquendo TTS** | Loquendo voices (optional) | `TTSFileGenerator.exe` |
| **VOICEVOX** | Voicevox voices (optional) | Running server instance |

You only need one TTS engine (Loquendo or VOICEVOX), not both.

## CLI Commands

```bash
md2media init [dir]                # Create a complete project (package.json, index.md, config.yml, services/)
md2media init --force              # Overwrite existing files
md2media audio -f <file.md>        # Generate audio from markdown
md2media video -f <file.md>        # Generate video from markdown
```

## Quick Start

```bash
npm install -g markdown-to-media   # or: git clone + npm install && npm run build && npm run build-cli

npx md2media init mi-podcast       # Scaffold a complete npm project
cd mi-podcast
npm install                        # install markdown-to-media locally
npm run audio                      # generate audio from index.md
```

## Extending

Put your own TTS implementation in `services/` (JavaScript or TypeScript) — see [Custom voices](plugins.md).

## See also

- [Usage guide](usage.md)
- [Custom voices (plugins)](plugins.md)
- [Setup: Node.js](setup/node.md)
- [Setup: ffmpeg](setup/ffmpeg.md)
- [Setup: .env](setup/env.md)
- [Setup: VOICEVOX](setup/voicevox.md)
- [Setup: Loquendo](setup/loquendo.md)

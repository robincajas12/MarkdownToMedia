# Setup: the `.env` file

`md2media` reads environment variables from a `.env` file located in the **directory where you run the command** (i.e. your project folder). It is loaded automatically — no export needed.

## 1. Create it

`md2media init` creates `.env.template`. Copy it:

```bash
cp .env.template .env
```

## 2. Fill in only what you use

```bash
# --- Loquendo (optional, service: loquendo) ---
LOQUENDO_PATH=/home/<user>/.wine/drive_c/Program Files (x86)/Loquendo/LTTS7/bin/TTSFileGenerator.exe
OS=LINUX

# --- VOICEVOX (optional, service: voicevox) ---
VOICEVOX_URL=http://127.0.0.1:50021

# --- Custom plugins (optional, service: gemini) ---
GEMINI_API_KEY=your-key
```

| Variable | Used for | Default |
|----------|----------|---------|
| `LOQUENDO_PATH` | Absolute path to Loquendo's `TTSFileGenerator.exe` | empty |
| `OS` | Only `LINUX` is supported — runs Loquendo through `wine` | `LINUX` |
| `VOICEVOX_URL` | Base URL of a running VOICEVOX server | `http://127.0.0.1:50021` |
| `GEMINI_API_KEY` | API key for the bundled Gemini example service | — |

Only set the variables for the engines you actually use:

- **Loquendo?** → `LOQUENDO_PATH` (and keep `OS=LINUX`).
- **VOICEVOX?** → `VOICEVOX_URL` only if your server is not on the default address.
- **Gemini example / your own plugin?** → whatever key that plugin documents.

## 3. Run from that folder

```bash
cd mi-podcast
npm run audio
```

If you run the command from another directory, the `.env` there is used instead (and your config/images may not be found).

## Security

- `.env` contains local paths and possibly credentials. It is **gitignored** (`.env` and `.env.*` are ignored; only `.env.template` is tracked), so never commit it.
- `.env.template` is a safe template with no secrets.

## Related

- [Setting up VOICEVOX](voicevox.md)
- [Setting up Loquendo](loquendo.md)
- [Usage guide](../usage.md)

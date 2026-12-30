# Setup: Node.js

`md2media` is a command-line tool that runs on **Node.js 18 or newer**. You also need `npm`, which is included with Node.js.

## 1. Check if you already have it

```bash
node -v     # must print v18 or higher
npm -v
```

If both print a version, you are done — go to [ffmpeg](ffmpeg.md).

## 2. Install Node.js

- **All platforms:** download the installer (LTS version) from https://nodejs.org and run it.
- **Linux (nvm)** — recommended if you prefer not to touch the system Node:

  ```bash
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  # restart the terminal, then:
  nvm install node
  node -v    # v18 or higher
  ```

- **Linux (package manager):** `sudo apt install nodejs npm` (Debian/Ubuntu) or `sudo dnf install nodejs npm` (Fedora). Check the version — some distros ship older releases; use the official installer or nvm if it's below 18.

## 3. Verify

```bash
node -v
npm -v
ffmpeg -version    # after installing ffmpeg: see ffmpeg.md
```

## 4. What's next

- [Install ffmpeg](ffmpeg.md)
- [Set up the `.env` file](env.md)
- [Set up VOICEVOX](voicevox.md) or [Loquendo](loquendo.md)
- [Back to the usage guide](../usage.md)

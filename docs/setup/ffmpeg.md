# Setup: ffmpeg

`md2media` uses `ffmpeg` to **join** all the per-line audio clips into the final audio file, and to build and join video segments. It must be available in your `PATH` as the `ffmpeg` command.

## Linux (Debian / Ubuntu)

```bash
sudo apt update
sudo apt install ffmpeg
```

## Linux (Fedora / RHEL)

```bash
sudo dnf install ffmpeg
```

## macOS

```bash
brew install ffmpeg
```

## Windows

- Download from https://ffmpeg.org/download.html, or install with a package manager (`winget install ffmpeg` / `choco install ffmpeg`).
- Make sure the folder containing `ffmpeg.exe` is added to `PATH`.

## Verify

```bash
ffmpeg -version
```

If it prints version info, ffmpeg is ready — `md2media` calls it automatically.

**If ffmpeg is missing:** the per-line clips are still generated in `cache/`, but the run fails before producing the final file (you'll see an error like `spawn ffmpeg ENOENT`).

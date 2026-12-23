/**
 * md2media custom service example — Google Gemini TTS.
 *
 * Every .js / .mjs / .cjs / .ts file inside `services/` is loaded
 * automatically. The default export must be a class extending ServiceHandler
 * (or a factory function returning one) that implements:
 *
 *   - getServiceName()                  -> the `service:` value characters use
 *   - generateVoice(parsedMarkdown)     -> writes the clip, returns Optional.of(fileName)
 *
 * Requires `markdown-to-media` in your project (npm install markdown-to-media)
 * and GEMINI_API_KEY in your .env.
 *
 * Use it from your Markdown/config:
 *
 *   characters:
 *     - name: Narrador
 *       voice: Kore        # any Gemini prebuilt voice (Kore, Puck, Zephyr...)
 *       service: gemini    # must match getServiceName()
 *
 * Docs: https://ai.google.dev/gemini-api/docs/speech-generation
 */

import { ServiceHandler } from "markdown-to-media";

const MODEL = "gemini-3.8-flash-tts";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export default class GeminiHandler extends ServiceHandler {
  getServiceName() {
    return "gemini";
  }

  async generateVoice(parsedMarkdown) {
    // Cache: if this exact line was already generated, reuse the clip.
    const cached = this.getCachedVoiceFile(parsedMarkdown);
    if (cached.isPresent()) return cached;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set — add it to your .env");
    }

    const response = await fetch(`${API_BASE}/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: parsedMarkdown.text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { voice: parsedMarkdown.character.voice }
          }
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini TTS failed (${response.status}): ${await response.text()}`);
    }

    const result = await response.json();
    const audio = result?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audio) {
      throw new Error(`Gemini TTS returned no audio: ${JSON.stringify(result).slice(0, 500)}`);
    }

    // Writes the clip to the cache and returns Optional.of(<fileName>).
    // Gemini 3.8 TTS unary requests return a complete WAV (RIFF header included).
    return this.saveVoiceFile(parsedMarkdown, Buffer.from(audio, "base64"));
  }
}

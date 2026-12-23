import fs from "node:fs/promises";
import type { Stats } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ServiceHandler } from "./ServiceHandler.js";
import { YMLProperties } from "../extract.js";
import Loquendo from "../lib/Loquendo.js";
import Voicevox from "../lib/Voicevox.js";
import { LoquendoHandler } from "./LoquendoHandler.js";
import { VoiceBoxHandler } from "./VoicevoxHandler.js";

/** Context handed to every custom service implementation. */
export interface PluginContext {
  /** Environment variables (`.env` already loaded with dotenv). */
  env: NodeJS.ProcessEnv;
  /** `api_url` declared in the script/config front matter, if any. */
  apiUrl?: string;
  /** Directory of the Markdown script being processed. */
  baseDir: string;
}

export interface LoadServicesOptions {
  /** Directory the Markdown script lives in (defaults to `process.cwd()`). */
  baseDir?: string;
  /**
   * Extra plugins on top of the default `services/` folder: file/folder paths
   * (relative to `baseDir`) or npm package names (e.g. `md2media-plugin-gemini`).
   */
  services?: string[];
  /** `api_url` from the script/config front matter. */
  apiUrl?: string;
}

const DEFAULT_SERVICES_DIR = "services";
const PLUGIN_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".ts", ".mts", ".cts"]);
const TYPESCRIPT_EXTENSIONS = new Set([".ts", ".mts", ".cts"]);

let tsxRegistered = false;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isPluginFile(name: string): boolean {
  if (name.startsWith(".") || name.endsWith(".d.ts")) return false;
  return PLUGIN_EXTENSIONS.has(path.extname(name));
}

/** Path-like entries start with `.`/`~` or are absolute; everything else may be an npm package. */
function isPathLike(entry: string): boolean {
  return entry.startsWith(".") || entry.startsWith("~") || path.isAbsolute(entry);
}

async function statOrNull(target: string): Promise<Stats | null> {
  try {
    return await fs.stat(target);
  } catch {
    return null;
  }
}

/**
 * Collects where plugins come from:
 *  - files: the default `services/` folder (next to the script) plus path
 *    entries from the `services:` config key;
 *  - packages: npm package names from the `services:` config key, plus every
 *    `md2media-plugin-*` dependency declared in the project's package.json
 *    (installed plugins are picked up automatically).
 *
 * Both lists are deduplicated and sorted for a deterministic load order.
 */
async function collectPlugins(options: LoadServicesOptions): Promise<{ files: string[]; packages: string[] }> {
  const baseDir = options.baseDir ?? process.cwd();
  const roots = new Set<string>();
  const packages = new Set<string>();

  roots.add(path.resolve(baseDir, DEFAULT_SERVICES_DIR));

  for (const entry of options.services ?? []) {
    if (isPathLike(entry)) {
      roots.add(path.resolve(baseDir, entry));
      continue;
    }
    const resolved = path.resolve(baseDir, entry);
    if (await statOrNull(resolved)) roots.add(resolved);
    else packages.add(entry); // e.g. md2media-plugin-gemini
  }

  // Auto-discover installed plugin packages (npm install md2media-plugin-x).
  const projectPkg = await statOrNull(path.join(baseDir, "package.json"));
  if (projectPkg?.isFile()) {
    try {
      const manifest = JSON.parse(await fs.readFile(path.join(baseDir, "package.json"), "utf8")) as Record<string, Record<string, string> | undefined>;
      for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
        for (const name of Object.keys(manifest[field] ?? {})) {
          if (name.startsWith("md2media-plugin-")) packages.add(name);
        }
      }
    } catch {
      // unreadable package.json: skip auto-discovery
    }
  }

  const files = new Set<string>();
  for (const root of roots) {
    const stat = await statOrNull(root);
    if (stat === null) continue; // missing default folder or optional entry

    if (stat.isDirectory()) {
      const entries = await fs.readdir(root, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && isPluginFile(entry.name)) {
          files.add(path.join(root, entry.name));
        }
      }
    } else if (stat.isFile() && isPluginFile(path.basename(root))) {
      files.add(root);
    }
  }

  return { files: [...files].sort(), packages: [...packages].sort() };
}

/** Dynamically imports a plugin file, registering tsx first for TypeScript sources. */
async function importPlugin(file: string): Promise<Record<string, unknown>> {
  if (TYPESCRIPT_EXTENSIONS.has(path.extname(file)) && !tsxRegistered) {
    try {
      const tsxApi = await import("tsx/esm/api");
      tsxApi.register();
      tsxRegistered = true;
    } catch (error) {
      throw new Error(`Failed to register tsx to load TypeScript plugin "${file}": ${errorMessage(error)}`);
    }
  }

  try {
    return (await import(pathToFileURL(file).href)) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`Failed to load plugin "${file}": ${errorMessage(error)}\n${importErrorHint(error)}`);
  }
}

/** Dynamically imports an npm plugin package (e.g. `md2media-plugin-gemini`). */
async function importPluginPackage(specifier: string): Promise<Record<string, unknown>> {
  try {
    return (await import(specifier)) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`Failed to load plugin package "${specifier}": ${errorMessage(error)}\n${importErrorHint(error)}`);
  }
}

function importErrorHint(error: unknown): string {
  const message = errorMessage(error);
  if (/Cannot find (?:package|module)[^\n]*?["']markdown-to-media["']/.test(message)) {
    return `  Hint: install md2media in your project so the plugin can import it:\n    npm install markdown-to-media\n`;
  }
  if (/Cannot find (?:package|module)/.test(message)) {
    return `  Hint: install the dependency in your project:\n    npm install <package>\n`;
  }
  return `  Hint: if the plugin imports npm packages, install them in your project (npm install <package>).\n`;
}

function isServiceHandler(value: unknown): value is ServiceHandler {
  if (value instanceof ServiceHandler) return true;
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.getServiceName === "function" &&
    typeof candidate.generateVoice === "function" &&
    typeof candidate.generateVoiceOrNext === "function"
  );
}

/**
 * Turns a plugin module's export into a ServiceHandler.
 * Accepts a class (default), a factory function receiving the PluginContext,
 * or an already-instantiated handler.
 */
function instantiateHandler(mod: Record<string, unknown>, file: string, ctx: PluginContext): ServiceHandler {
  const candidate = (mod.default ?? mod.handler ?? mod.service ?? mod) as unknown;
  const attempts: Array<() => unknown> = [];

  if (typeof candidate === "function") {
    attempts.push(() => new (candidate as new (c: PluginContext) => unknown)(ctx));
    attempts.push(() => (candidate as (c: PluginContext) => unknown)(ctx));
  } else {
    attempts.push(() => candidate);
  }

  let lastError: unknown;
  for (const attempt of attempts) {
    try {
      const instance = attempt();
      if (isServiceHandler(instance)) {
        const name = instance.getServiceName();
        if (typeof name !== "string" || !name.trim()) {
          throw new Error(`getServiceName() must return a non-empty string in "${file}"`);
        }
        return instance;
      }
      if (instance !== undefined && instance !== null) {
        lastError = new Error("the export is not a ServiceHandler");
      }
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `Plugin "${file}" must default-export a class extending ServiceHandler ` +
    `(or a factory function returning one). ${lastError ? `Reason: ${errorMessage(lastError)}` : ""}`.trim()
  );
}

/**
 * Loads every custom service implementation: plugin files from `services/`
 * (next to the script), path entries, npm packages from `services:`, and
 * installed `md2media-plugin-*` packages (auto-discovered).
 *
 * Load order: local files first (they win on name collisions), then npm
 * packages, then the built-ins.
 *
 * @throws if a plugin cannot be imported or does not expose a valid handler.
 */
export async function loadCustomServiceHandlers(options: LoadServicesOptions = {}): Promise<ServiceHandler[]> {
  const { files, packages } = await collectPlugins(options);
  if (files.length === 0 && packages.length === 0) return [];

  const baseDir = options.baseDir ?? process.cwd();
  const ctx: PluginContext = { env: process.env, apiUrl: options.apiUrl, baseDir };

  const handlers: ServiceHandler[] = [];
  for (const file of files) {
    const handler = instantiateHandler(await importPlugin(file), file, ctx);
    handlers.push(handler);
    const relative = path.relative(baseDir, file) || file;
    console.log(`[md2media] Loaded custom service "${handler.getServiceName()}" from ${relative}`);
  }
  for (const specifier of packages) {
    const handler = instantiateHandler(await importPluginPackage(specifier), specifier, ctx);
    handlers.push(handler);
    console.log(`[md2media] Loaded custom service "${handler.getServiceName()}" from npm package ${specifier}`);
  }
  return handlers;
}

/** The built-in chain: Loquendo -> VOICEVOX. */
export function createBuiltInHandlers(): ServiceHandler {
  const loquendo = new Loquendo(process.env.LOQUENDO_PATH || "", process.env.OS || "LINUX");
  const voicevox = new Voicevox(process.env.VOICEVOX_URL || "http://127.0.0.1:50021");

  const loquendoHandler = new LoquendoHandler(loquendo);
  const voicevoxHandler = new VoiceBoxHandler(voicevox);
  loquendoHandler.next(voicevoxHandler);
  return loquendoHandler;
}

/**
 * Builds the full handler chain for a run: custom implementations first
 * (so they can override built-ins by service name), then the built-ins.
 */
export async function buildServiceHandlerChain(props: YMLProperties, baseDir?: string): Promise<ServiceHandler> {
  const custom = await loadCustomServiceHandlers({
    baseDir,
    services: props.services,
    apiUrl: props.api_url
  });
  const builtIns = createBuiltInHandlers();

  if (custom.length === 0) return builtIns;

  for (let i = 0; i < custom.length - 1; i++) {
    custom[i].next(custom[i + 1]);
  }
  custom[custom.length - 1].next(builtIns);
  return custom[0];
}

/**
 * Public API of `markdown-to-media`.
 *
 * Import from "markdown-to-media" to build custom TTS service plugins or to
 * use the pipeline programmatically:
 *
 * ```ts
 * import { ServiceHandler, Optional, type ParsedMarkdown } from "markdown-to-media";
 * ```
 */

// Extension contract
export { ServiceHandler, type ParsedMarkdown } from "./transformer/handlers/ServiceHandler.js";
export type { IServiceHandler } from "./transformer/handlers/IServiceHandler.js";
export type { default as VoiceGenerator } from "./transformer/lib/VoiceGenerator.js";
export { Optional } from "./transformer/lib/resultHandlers/Optional.js";

// Plugin system
export {
  buildServiceHandlerChain,
  loadCustomServiceHandlers,
  createBuiltInHandlers,
  type PluginContext,
  type LoadServicesOptions
} from "./transformer/handlers/pluginLoader.js";

// Pipeline
export {
  transformToAudio,
  transformToVideo,
  checkIfCacheFolderExistIfNotCreate,
  type TransformOptions
} from "./transformer/transformer.js";
export { generateVoicesForDialogue, joinAudioFiles } from "./transformer/audioPipeline.js";
export {
  generateVoicesForBlocks,
  generateBlockVideo,
  generateFinalVideo
} from "./transformer/videoPipeline.js";

// Markdown / config parsing
export {
  parseMarkdown,
  parseMarkdownAndXML,
  extractMetadata,
  extractContent,
  extractDialogue,
  getMediaTags,
  getYMLProperties,
  getYMLPropertiesInCascade,
  replaceText,
  applyReplacements,
  type Character,
  type CharacterLine,
  type MediaBlock,
  type YMLProperties
} from "./transformer/extract.js";

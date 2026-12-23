import path from "node:path";
import fs from "node:fs/promises";
import dotenv from 'dotenv'
import { getYMLPropertiesInCascade, parseMarkdown, parseMarkdownAndXML, YMLProperties } from "./extract.js";
import { buildServiceHandlerChain } from "./handlers/pluginLoader.js";
import { generateVoicesForBlocks, generateBlockVideo, generateFinalVideo } from "./videoPipeline.js";
import { generateVoicesForDialogue, joinAudioFiles } from "./audioPipeline.js";

dotenv.config()

export interface TransformOptions {
    /**
     * Directory of the Markdown script. `use:` and `services:` paths resolve
     * against it. Defaults to `process.cwd()`.
     */
    baseDir?: string;
}

export async function checkIfCacheFolderExistIfNotCreate(output_dir : string = './cache')
{
    try{
        await fs.mkdir(path.resolve(output_dir), { recursive: true });
        return true
    }catch(e)
    {
        return false
    }
}

export async function transformToAudio(markdown: string, options: TransformOptions = {}) {
    const parsedMarkdown = parseMarkdown(markdown);

    const props: YMLProperties = await getYMLPropertiesInCascade(parsedMarkdown.metadata, options.baseDir);
    if(!await checkIfCacheFolderExistIfNotCreate(props.output_dir)) 
    {
        console.log("Can't set cache folder to: ", props.output_dir || './cache')
        return
    }

    const handler = await buildServiceHandlerChain(props, options.baseDir);
    const outputFiles = await generateVoicesForDialogue(parsedMarkdown.dialogue, props, handler);
    console.log(outputFiles);
    return joinAudioFiles(outputFiles, props);
}

export async function transformToVideo(markdown: string, options: TransformOptions = {}) {
  const res = await parseMarkdownAndXML(markdown, options.baseDir);
  const props = res.metadata;

  if (!await checkIfCacheFolderExistIfNotCreate(props.output_dir)) {
    console.log("Can't set cache folder to:", path.resolve(props.output_dir || './cache'));
    return;
  }

  const handler = await buildServiceHandlerChain(props, options.baseDir);
  const blocksWithVoices = await generateVoicesForBlocks(res.blocks, props, handler);
  const videos = await Promise.all(blocksWithVoices.map(item => generateBlockVideo(item, props)));
  const outputFile = props.output_file || './result.mp4';
  const outputPath = path.resolve(outputFile.replace(/\.[^.]+$/, '.mp4'));

  return generateFinalVideo(videos, outputPath);
}

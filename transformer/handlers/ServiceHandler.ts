import { createHash } from "node:crypto";
import Loquendo from "../lib/Loquendo.js";
import { Optional } from "../lib/resultHandlers/Optional.js";
import VoiceGenerator from "../lib/VoiceGenerator.js";
import { Character } from "../extract.js";
import { IServiceHandler } from "./IServiceHandler.js";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

export type ParsedMarkdown = {
    output_dir: string;
    character: Character;
    text: string;
};
export abstract class ServiceHandler implements IServiceHandler
{

    private nextHandler : ServiceHandler | undefined;

    next(handler: ServiceHandler | undefined) : ServiceHandler | undefined {
        this.nextHandler = handler;
        return this.nextHandler;
    }
    getNext() : ServiceHandler | undefined {
        return this.nextHandler;
    }
    abstract getServiceName() : string
    async generateVoiceOrNext(parsedMarkdown: ParsedMarkdown) : Promise<Optional<string>>
    {
        if(parsedMarkdown.character.service !== this.getServiceName())
        {
            const next : ServiceHandler | undefined = this.getNext()
            if(next !== undefined) return next.generateVoiceOrNext(parsedMarkdown)

            console.warn(`[md2media] No service handler matched "${parsedMarkdown.character.service}". Check characters[].service in your config. Line skipped.`)
            return Optional.empty<string>()
        }
        return this.generateVoice(parsedMarkdown);
    }
    abstract generateVoice(parsedMarkdown: ParsedMarkdown): Promise<Optional<string>>;
    generateHashForFileName(parsedmarkdown : ParsedMarkdown)
    {
        const {character, output_dir, text} = parsedmarkdown
        const hash = createHash('md5').update(`${character.service}:${character.voice}:${text}`).digest('hex');
        return hash
    }
    checkIfFileExist(fileUrl : string) : boolean
    {
        const cachedFilePath = fileUrl;
        
        return existsSync(cachedFilePath)
    }

    /**
     * Cache-aware clip name: `<md5(service:voice:text)><extension>`.
     * e.g. getOutputFileName(pm) -> "ebe0c294....wav"
     */
    getOutputFileName(parsedMarkdown : ParsedMarkdown, extension : string = ".wav") : string
    {
        const ext = extension.startsWith(".") ? extension : `.${extension}`;
        return this.generateHashForFileName(parsedMarkdown) + ext;
    }

    /**
     * Absolute path of a clip inside the script's output_dir.
     * e.g. getOutputFilePath(pm) -> "/project/cache/ebe0c294....wav"
     * Pass `fileName` to resolve an existing name instead of generating one.
     */
    getOutputFilePath(parsedMarkdown : ParsedMarkdown, fileName? : string) : string
    {
        const name = fileName ?? this.getOutputFileName(parsedMarkdown);
        return path.join(path.resolve(parsedMarkdown.output_dir), name);
    }

    /**
     * Cache lookup: returns Optional.of(<fileName>) when the clip for this
     * line already exists, Optional.empty() otherwise.
     *
     *   const cached = this.getCachedVoiceFile(pm);
     *   if (cached.isPresent()) return cached;
     */
    getCachedVoiceFile(parsedMarkdown : ParsedMarkdown, extension : string = ".wav") : Optional<string>
    {
        const fileName = this.getOutputFileName(parsedMarkdown, extension);
        return this.checkIfFileExist(this.getOutputFilePath(parsedMarkdown, fileName))
            ? Optional.of(fileName)
            : Optional.empty<string>();
    }

    /**
     * Writes the generated audio to the cache and returns Optional.of(<fileName>).
     * Skips the write when the clip is already cached.
     *
     *   return this.saveVoiceFile(pm, Buffer.from(audio, "base64"));
     */
    async saveVoiceFile(parsedMarkdown : ParsedMarkdown, data : Buffer, extension : string = ".wav") : Promise<Optional<string>>
    {
        const fileName = this.getOutputFileName(parsedMarkdown, extension);
        const outputFilePath = this.getOutputFilePath(parsedMarkdown, fileName);
        if (!this.checkIfFileExist(outputFilePath)) {
            await fs.writeFile(outputFilePath, data);
        }
        return Optional.of(fileName);
    }

}
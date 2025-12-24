import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { ChunkerConfig, TextChunk, Logger } from "../types";

/**
 * Text chunking service with multiple strategies
 */
export class TextChunker {
  private config: Required<ChunkerConfig>;
  private logger: Logger;

  constructor(config: ChunkerConfig, logger: Logger) {
    this.config = {
      strategy: config.strategy ?? "recursive",
      chunkSize: config.chunkSize ?? 1000,
      chunkOverlap: config.chunkOverlap ?? 200,
      separators: config.separators ?? ["\n\n", "\n", " ", ""],
    };
    this.logger = logger;
  }

  /**
   * Split text into chunks
   * @param text - Text to split
   * @returns Array of text chunks with metadata
   */
  async chunk(text: string): Promise<TextChunk[]> {
    const startTime = Date.now();

    this.logger.debug("Chunking text", {
      strategy: this.config.strategy,
      textLength: text.length,
      chunkSize: this.config.chunkSize,
      overlap: this.config.chunkOverlap,
    });

    let chunks: TextChunk[];

    switch (this.config.strategy) {
      case "recursive":
        chunks = await this.recursiveChunk(text);
        break;

      case "character":
        chunks = await this.characterChunk(text);
        break;

      case "token":
        chunks = await this.tokenChunk(text);
        break;

      case "semantic":
        chunks = await this.semanticChunk(text);
        break;

      default:
        throw new Error(`Unsupported chunking strategy: ${this.config.strategy}`);
    }

    const duration = Date.now() - startTime;
    this.logger.info("Text chunked successfully", {
      strategy: this.config.strategy,
      chunkCount: chunks.length,
      avgChunkSize: Math.round(
        chunks.reduce((sum, c) => sum + c.content.length, 0) / chunks.length
      ),
      duration: `${duration}ms`,
    });

    return chunks;
  }

  /**
   * Recursive character splitting (most common strategy)
   */
  private async recursiveChunk(text: string): Promise<TextChunk[]> {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.config.chunkSize,
      chunkOverlap: this.config.chunkOverlap,
      separators: this.config.separators,
    });

    const docs = await splitter.createDocuments([text]);

    return docs.map((doc, index) => {
      // Calculate character positions
      const precedingText = docs
        .slice(0, index)
        .map((d) => d.pageContent)
        .join("");
      const startChar = precedingText.length;
      const endChar = startChar + doc.pageContent.length;

      return {
        content: doc.pageContent,
        index,
        metadata: {
          startChar,
          endChar,
        },
      };
    });
  }

  /**
   * Simple character-based splitting (no separator awareness)
   */
  private async characterChunk(text: string): Promise<TextChunk[]> {
    const chunks: TextChunk[] = [];
    const { chunkSize, chunkOverlap } = this.config;
    const stride = chunkSize - chunkOverlap;

    let startChar = 0;
    let index = 0;

    while (startChar < text.length) {
      const endChar = Math.min(startChar + chunkSize, text.length);
      const content = text.slice(startChar, endChar);

      chunks.push({
        content,
        index,
        metadata: {
          startChar,
          endChar,
        },
      });

      startChar += stride;
      index++;
    }

    return chunks;
  }

  /**
   * Token-based splitting (approximates token counts)
   */
  private async tokenChunk(text: string): Promise<TextChunk[]> {
    // Approximate tokens as ~4 characters
    const approxCharsPerToken = 4;
    const targetChars = this.config.chunkSize * approxCharsPerToken;
    const overlapChars = this.config.chunkOverlap * approxCharsPerToken;

    const modifiedConfig = {
      ...this.config,
      chunkSize: targetChars,
      chunkOverlap: overlapChars,
    };

    const tempChunker = new TextChunker(modifiedConfig, this.logger);
    const chunks = await tempChunker.recursiveChunk(text);

    // Estimate token counts
    return chunks.map((chunk) => ({
      ...chunk,
      metadata: {
        ...chunk.metadata,
        tokens: Math.round(chunk.content.length / approxCharsPerToken),
      },
    }));
  }

  /**
   * Semantic splitting (splits on semantic boundaries like paragraphs)
   */
  private async semanticChunk(text: string): Promise<TextChunk[]> {
    // For semantic chunking, we prioritize paragraph breaks
    const semanticSeparators = ["\n\n", "\n", ". ", "! ", "? ", "; ", ", "];

    const modifiedConfig = {
      ...this.config,
      separators: semanticSeparators,
    };

    const tempChunker = new TextChunker(modifiedConfig, this.logger);
    return tempChunker.recursiveChunk(text);
  }

  /**
   * Merge small chunks that are below minimum size
   * @param chunks - Chunks to merge
   * @param minSize - Minimum chunk size
   * @returns Merged chunks
   */
  static mergeSmallChunks(chunks: TextChunk[], minSize: number): TextChunk[] {
    if (chunks.length === 0) return [];

    const merged: TextChunk[] = [];
    let currentChunk = chunks[0];

    for (let i = 1; i < chunks.length; i++) {
      const nextChunk = chunks[i]!;

      if (currentChunk!.content.length < minSize) {
        // Merge with next chunk
        currentChunk = {
          content: currentChunk!.content + " " + nextChunk.content,
          index: currentChunk!.index,
          metadata: {
            startChar: currentChunk!.metadata.startChar,
            endChar: nextChunk.metadata.endChar,
            tokens:
              (currentChunk!.metadata.tokens || 0) +
              (nextChunk.metadata.tokens || 0),
          },
        };
      } else {
        merged.push(currentChunk!);
        currentChunk = nextChunk;
      }
    }

    // Add the last chunk
    if (currentChunk) {
      merged.push(currentChunk);
    }

    return merged;
  }

  /**
   * Get chunk statistics
   * @param chunks - Chunks to analyze
   * @returns Statistics object
   */
  static getStatistics(chunks: TextChunk[]): {
    totalChunks: number;
    avgSize: number;
    minSize: number;
    maxSize: number;
    totalChars: number;
  } {
    if (chunks.length === 0) {
      return {
        totalChunks: 0,
        avgSize: 0,
        minSize: 0,
        maxSize: 0,
        totalChars: 0,
      };
    }

    const sizes = chunks.map((c) => c.content.length);
    const totalChars = sizes.reduce((sum, size) => sum + size, 0);

    return {
      totalChunks: chunks.length,
      avgSize: Math.round(totalChars / chunks.length),
      minSize: Math.min(...sizes),
      maxSize: Math.max(...sizes),
      totalChars,
    };
  }
}

import { createConfig } from "./config";
import type { RAGPipelineConfig, DocumentMetadata, TextChunk, EmbeddedChunk, Logger } from "./types";
import { DocumentLoader } from "./loaders/document-loader";
import { ImageProcessor } from "./loaders/image-processor";
import { EmbeddingService } from "./embeddings/embedding-service";
import { TextChunker } from "./chunking/text-chunker";
import { Classifier } from "./classifier/classifier";
import { getContentSample } from "./utils/text";

/**
 * Main RAG Pipeline class - orchestrates document processing, chunking, and embeddings
 * 
 * @example
 * ```typescript
 * const pipeline = new RAGPipeline({
 *   apiKeys: {
 *     google: process.env.GOOGLE_API_KEY,
 *   },
 * });
 * 
 * // Process a document
 * const result = await pipeline.processDocument(blob, "application/pdf");
 * ```
 */
export class RAGPipeline {
  private config: Required<RAGPipelineConfig>;
  private logger: Logger;
  private documentLoader: DocumentLoader;
  private imageProcessor: ImageProcessor;
  private embeddingService: EmbeddingService;
  private textChunker: TextChunker;
  private classifier: Classifier;

  constructor(config?: RAGPipelineConfig) {
    this.config = createConfig(config);
    this.logger = this.config.logger;

    // Initialize services
    this.documentLoader = new DocumentLoader(
      this.config.loader,
      this.logger,
      this.config.apiKeys.google
    );

    this.imageProcessor = new ImageProcessor(
      this.config.loader.maxImageSize,
      this.config.loader.imageQuality,
      this.logger
    );

    this.embeddingService = new EmbeddingService(this.config.embedding, this.logger);
    this.textChunker = new TextChunker(this.config.chunker, this.logger);
    this.classifier = new Classifier(this.config.classifier, this.logger);

    this.logger.debug("RAG Pipeline initialized", {
      embeddingProvider: this.config.embedding.provider,
      classifierProvider: this.config.classifier.model.provider,
      chunkStrategy: this.config.chunker.strategy,
    });
  }

  /**
   * Process a document: load, classify, chunk, and embed
   * @param content - Document blob
   * @param mimeType - MIME type of document
   * @returns Processed document with embeddings
   */
  async processDocument(
    content: Blob,
    mimeType: string
  ): Promise<{
    metadata: DocumentMetadata;
    chunks: EmbeddedChunk[];
    fullText: string;
  }> {
    const startTime = Date.now();

    this.logger.info("Processing document", { mimeType, size: content.size });

    try {
      // Step 1: Load document content
      const text = await this.documentLoader.load(content, mimeType);

      if (!text || text.trim().length === 0) {
        throw new Error("No text content extracted from document");
      }

      // Step 2: Classify document
      const sample = getContentSample(text, 1200);
      const classification = await this.classifier.classifyDocument(sample);

      const metadata: DocumentMetadata = {
        title: classification.title,
        summary: classification.summary,
        tags: classification.tags || [],
        date: classification.date,
        language: classification.language,
        mimeType,
        size: content.size,
      };

      // Step 3: Chunk text
      const textChunks = await this.textChunker.chunk(text);

      // Step 4: Generate embeddings for chunks
      const chunkTexts = textChunks.map((c) => c.content);
      const { embeddings, model } = await this.embeddingService.embedMany(chunkTexts);

      const embeddedChunks: EmbeddedChunk[] = textChunks.map((chunk, index) => ({
        ...chunk,
        embedding: embeddings[index]!,
        model,
      }));

      const duration = Date.now() - startTime;
      this.logger.info("Document processed successfully", {
        textLength: text.length,
        chunkCount: embeddedChunks.length,
        duration: `${duration}ms`,
      });

      return {
        metadata,
        chunks: embeddedChunks,
        fullText: text,
      };
    } catch (error) {
      this.logger.error("Failed to process document", {
        mimeType,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Process an image: classify and optionally extract embeddings
   * @param content - Image data
   * @param mimeType - MIME type of image
   * @returns Processed image with metadata
   */
  async processImage(
    content: Blob | ArrayBuffer,
    mimeType: string
  ): Promise<{
    metadata: DocumentMetadata;
    extractedText?: string;
  }> {
    const startTime = Date.now();

    this.logger.info("Processing image", { mimeType });

    try {
      // Convert HEIC if needed
      let processedContent = content;
      if (content instanceof Blob && await ImageProcessor.isHEIC(content)) {
        if (this.config.loader.convertHEIC) {
          const jpegBuffer = await this.imageProcessor.convertHEICToJPEG(content);
          processedContent = new Blob([jpegBuffer], { type: "image/jpeg" });
          mimeType = "image/jpeg";
        }
      }

      // Classify image
      const arrayBuffer =
        processedContent instanceof ArrayBuffer
          ? processedContent
          : await processedContent.arrayBuffer();

      const classification = await this.classifier.classifyImage(arrayBuffer);

      const metadata: DocumentMetadata = {
        title: classification.title,
        summary: classification.summary,
        tags: classification.tags || [],
        date: classification.date,
        language: classification.language,
        mimeType,
      };

      const duration = Date.now() - startTime;
      this.logger.info("Image processed successfully", {
        hasText: !!classification.content,
        duration: `${duration}ms`,
      });

      return {
        metadata,
        extractedText: classification.content || undefined,
      };
    } catch (error) {
      this.logger.error("Failed to process image", {
        mimeType,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Generate embedding for a single text
   * @param text - Text to embed
   * @returns Embedding vector
   */
  async embed(text: string): Promise<number[]> {
    const result = await this.embeddingService.embed(text);
    return result.embedding;
  }

  /**
   * Generate embeddings for multiple texts
   * @param texts - Array of texts to embed
   * @returns Array of embedding vectors
   */
  async embedMany(texts: string[]): Promise<number[][]> {
    const result = await this.embeddingService.embedMany(texts);
    return result.embeddings;
  }

  /**
   * Chunk text without embedding
   * @param text - Text to chunk
   * @returns Array of text chunks
   */
  async chunk(text: string): Promise<TextChunk[]> {
    return this.textChunker.chunk(text);
  }

  /**
   * Classify a document without processing
   * @param text - Document text
   * @returns Classification metadata
   */
  async classify(text: string): Promise<DocumentMetadata> {
    const classification = await this.classifier.classifyDocument(text);

    return {
      title: classification.title,
      summary: classification.summary,
      tags: classification.tags || [],
      date: classification.date,
      language: classification.language,
    };
  }

  /**
   * Search for most similar chunks to a query
   * @param query - Query text
   * @param chunks - Embedded chunks to search
   * @param topK - Number of results to return
   * @returns Most similar chunks with scores
   */
  async search(
    query: string,
    chunks: EmbeddedChunk[],
    topK = 5
  ): Promise<Array<{ chunk: EmbeddedChunk; score: number }>> {
    // Generate query embedding
    const queryEmbedding = await this.embed(query);

    // Find most similar chunks
    const embeddings = chunks.map((c) => c.embedding);
    const results = EmbeddingService.findMostSimilar(queryEmbedding, embeddings, topK);

    return results.map((result) => ({
      chunk: chunks[result.index]!,
      score: result.score,
    }));
  }

  /**
   * Get the embedding service instance
   */
  getEmbeddingService(): EmbeddingService {
    return this.embeddingService;
  }

  /**
   * Get the classifier instance
   */
  getClassifier(): Classifier {
    return this.classifier;
  }

  /**
   * Get the chunker instance
   */
  getChunker(): TextChunker {
    return this.textChunker;
  }
}

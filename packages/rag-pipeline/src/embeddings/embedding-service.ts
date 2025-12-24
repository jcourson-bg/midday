import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createMistral } from "@ai-sdk/mistral";
import { createOpenAI } from "@ai-sdk/openai";
import { embed, embedMany } from "ai";
import type { EmbeddingConfig, Logger } from "../types";

/**
 * Embedding service that supports multiple AI providers
 */
export class EmbeddingService {
  private config: Required<EmbeddingConfig>;
  private logger: Logger;
  private model: any;

  constructor(config: EmbeddingConfig, logger: Logger) {
    this.config = {
      provider: config.provider || "google",
      model: config.model || "gemini-embedding-001",
      apiKey: config.apiKey,
      dimensions: config.dimensions ?? 768,
      taskType: config.taskType ?? "SEMANTIC_SIMILARITY",
    };
    this.logger = logger;

    if (!this.config.apiKey) {
      throw new Error(
        `API key required for ${this.config.provider} embeddings. ` +
        `Set ${this.config.provider.toUpperCase()}_API_KEY environment variable or pass it in config.`
      );
    }

    this.model = this.createModel();
  }

  /**
   * Create the embedding model based on provider
   */
  private createModel() {
    const { provider, model, apiKey } = this.config;

    switch (provider) {
      case "google": {
        const google = createGoogleGenerativeAI({ apiKey: apiKey! });
        return {
          model: google.textEmbedding(model),
          providerOptions: {
            google: {
              outputDimensionality: this.config.dimensions,
              taskType: this.config.taskType,
            },
          },
        };
      }

      case "openai": {
        const openai = createOpenAI({ apiKey: apiKey! });
        return {
          model: openai.embedding(model),
          providerOptions: {
            openai: {
              dimensions: this.config.dimensions,
            },
          },
        };
      }

      case "mistral": {
        const mistral = createMistral({ apiKey: apiKey! });
        return {
          model: mistral.embedding(model),
          providerOptions: {},
        };
      }

      default:
        throw new Error(`Unsupported embedding provider: ${provider}`);
    }
  }

  /**
   * Generate a single embedding
   * @param text - Text to embed
   * @returns Embedding vector and model info
   */
  async embed(text: string): Promise<{ embedding: number[]; model: string }> {
    const startTime = Date.now();

    try {
      this.logger.debug("Generating single embedding", {
        provider: this.config.provider,
        model: this.config.model,
        textLength: text.length,
      });

      const { embedding } = await embed({
        model: this.model.model,
        value: text,
        providerOptions: this.model.providerOptions,
      });

      const duration = Date.now() - startTime;
      this.logger.debug("Embedding generated", {
        provider: this.config.provider,
        dimensions: embedding.length,
        duration: `${duration}ms`,
      });

      return {
        embedding,
        model: this.config.model,
      };
    } catch (error) {
      this.logger.error("Failed to generate embedding", {
        provider: this.config.provider,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Generate multiple embeddings in batch
   * @param texts - Array of texts to embed
   * @returns Array of embedding vectors and model info
   */
  async embedMany(texts: string[]): Promise<{
    embeddings: number[][];
    model: string;
  }> {
    const startTime = Date.now();

    try {
      this.logger.debug("Generating batch embeddings", {
        provider: this.config.provider,
        model: this.config.model,
        count: texts.length,
      });

      const { embeddings } = await embedMany({
        model: this.model.model,
        values: texts,
        providerOptions: this.model.providerOptions,
      });

      const duration = Date.now() - startTime;
      this.logger.info("Batch embeddings generated", {
        provider: this.config.provider,
        count: embeddings.length,
        dimensions: embeddings[0]?.length,
        duration: `${duration}ms`,
      });

      return {
        embeddings,
        model: this.config.model,
      };
    } catch (error) {
      this.logger.error("Failed to generate batch embeddings", {
        provider: this.config.provider,
        count: texts.length,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Calculate cosine similarity between two embeddings
   * @param a - First embedding vector
   * @param b - Second embedding vector
   * @returns Similarity score between 0 and 1
   */
  static cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error("Embedding dimensions must match");
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i]! * b[i]!;
      normA += a[i]! * a[i]!;
      normB += b[i]! * b[i]!;
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    
    if (denominator === 0) {
      return 0;
    }

    return dotProduct / denominator;
  }

  /**
   * Find the most similar embeddings to a query
   * @param queryEmbedding - Query embedding vector
   * @param embeddings - Array of embeddings to search
   * @param topK - Number of results to return
   * @returns Indices and scores of most similar embeddings
   */
  static findMostSimilar(
    queryEmbedding: number[],
    embeddings: number[][],
    topK = 5
  ): Array<{ index: number; score: number }> {
    const similarities = embeddings.map((emb, idx) => ({
      index: idx,
      score: EmbeddingService.cosineSimilarity(queryEmbedding, emb),
    }));

    return similarities
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

import { z } from "zod";

/**
 * Core configuration types for the RAG pipeline
 */

export type AIProvider = "google" | "mistral" | "openai";

export interface ModelConfig {
  provider: AIProvider;
  model: string;
  apiKey?: string;
}

export interface EmbeddingConfig {
  provider: AIProvider;
  model: string;
  apiKey?: string;
  dimensions?: number;
  taskType?: "SEMANTIC_SIMILARITY" | "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY" | "CLASSIFICATION";
}

export interface LoaderConfig {
  /**
   * Timeout for loading documents in milliseconds
   * @default 60000 (60 seconds)
   */
  timeout?: number;
  
  /**
   * Maximum file size to process in bytes
   * @default 50MB
   */
  maxFileSize?: number;

  /**
   * Enable automatic HEIC to JPEG conversion
   * @default true
   */
  convertHEIC?: boolean;

  /**
   * JPEG quality for image conversion (1-100)
   * @default 85
   */
  imageQuality?: number;

  /**
   * Maximum image dimensions for resizing
   * @default 1500
   */
  maxImageSize?: number;
}

export interface ChunkerConfig {
  /**
   * Strategy for splitting text
   * @default "recursive"
   */
  strategy?: "recursive" | "character" | "token" | "semantic";

  /**
   * Size of each chunk in characters/tokens
   * @default 1000
   */
  chunkSize?: number;

  /**
   * Overlap between chunks in characters/tokens
   * @default 200
   */
  chunkOverlap?: number;

  /**
   * Separators for splitting (used in recursive strategy)
   * @default ["\n\n", "\n", " ", ""]
   */
  separators?: string[];
}

export interface ClassifierConfig {
  /**
   * Model to use for classification
   */
  model: ModelConfig;

  /**
   * Timeout for classification in milliseconds
   * @default 30000 (30 seconds)
   */
  timeout?: number;

  /**
   * Temperature for generation (0-1)
   * @default 0.1
   */
  temperature?: number;

  /**
   * Enable retry on null title
   * @default true
   */
  retryOnNullTitle?: boolean;

  /**
   * Maximum number of tags to extract
   * @default 5
   */
  maxTags?: number;
}

export interface ExtractionConfig {
  /**
   * Primary model for extraction
   */
  primaryModel: ModelConfig;

  /**
   * Secondary model for fallback
   */
  secondaryModel: ModelConfig;

  /**
   * Tertiary model for final fallback
   * @optional
   */
  tertiaryModel?: ModelConfig;

  /**
   * Timeout for extraction in milliseconds
   * @default 180000 (3 minutes)
   */
  timeout?: number;

  /**
   * Number of retries for failed extractions
   * @default 2
   */
  retries?: number;

  /**
   * Temperature for generation (0-1)
   * @default 0.1
   */
  temperature?: number;

  /**
   * Quality threshold (0-100) for triggering re-extraction
   * @default 70
   */
  qualityThreshold?: number;

  /**
   * Enable multi-pass extraction strategy
   * @default true
   */
  enableMultiPass?: boolean;

  /**
   * Enable chain-of-thought prompting
   * @default true
   */
  enableChainOfThought?: boolean;

  /**
   * Enable field-specific re-extraction
   * @default true
   */
  enableFieldReExtraction?: boolean;
}

export interface RAGPipelineConfig {
  /**
   * Configuration for document loading
   */
  loader?: LoaderConfig;

  /**
   * Configuration for text chunking
   */
  chunker?: ChunkerConfig;

  /**
   * Configuration for embeddings
   */
  embedding?: EmbeddingConfig;

  /**
   * Configuration for document classification
   */
  classifier?: ClassifierConfig;

  /**
   * Configuration for data extraction
   */
  extraction?: ExtractionConfig;

  /**
   * Global API keys (can be overridden per service)
   */
  apiKeys?: {
    google?: string;
    mistral?: string;
    openai?: string;
  };

  /**
   * Enable debug logging
   * @default false
   */
  debug?: boolean;

  /**
   * Custom logger
   */
  logger?: Logger;
}

/**
 * Logger interface for custom logging implementations
 */
export interface Logger {
  info(message: string, meta?: Record<string, any>): void;
  warn(message: string, meta?: Record<string, any>): void;
  error(message: string, meta?: Record<string, any>): void;
  debug(message: string, meta?: Record<string, any>): void;
}

/**
 * Document metadata extracted during classification
 */
export interface DocumentMetadata {
  title: string | null;
  summary: string | null;
  tags: string[];
  date: string | null;
  language: string | null;
  mimeType?: string;
  size?: number;
}

/**
 * Loaded document with content and metadata
 */
export interface LoadedDocument {
  content: string;
  metadata: DocumentMetadata;
  raw?: Blob;
}

/**
 * Text chunk with metadata
 */
export interface TextChunk {
  content: string;
  index: number;
  metadata: {
    startChar: number;
    endChar: number;
    tokens?: number;
  };
}

/**
 * Embedded chunk with vector
 */
export interface EmbeddedChunk extends TextChunk {
  embedding: number[];
  model: string;
}

/**
 * Quality score for extractions
 */
export interface QualityScore {
  score: number;
  issues: string[];
  missingCriticalFields: string[];
  invalidFields: string[];
}

/**
 * Result from extraction with quality metrics
 */
export interface ExtractionResult<T> {
  data: T;
  qualityScore: QualityScore;
  model: string;
  duration: number;
}

/**
 * Supported MIME types for document loading
 */
export const SUPPORTED_MIME_TYPES = [
  // Documents
  "application/pdf",
  "application/x-pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "application/rtf",
  "text/markdown",
  "text/plain",
  "text/csv",
  // Images
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/heic",
  "image/webp",
  "image/gif",
  // Fallback
  "application/octet-stream",
] as const;

export type SupportedMimeType = (typeof SUPPORTED_MIME_TYPES)[number];

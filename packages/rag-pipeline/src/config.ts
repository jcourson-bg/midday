import type { RAGPipelineConfig, Logger } from "./types";

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Required<Omit<RAGPipelineConfig, "apiKeys" | "logger">> & {
  apiKeys: NonNullable<RAGPipelineConfig["apiKeys"]>;
  logger: Logger;
} = {
  loader: {
    timeout: 60000,
    maxFileSize: 50 * 1024 * 1024, // 50MB
    convertHEIC: true,
    imageQuality: 85,
    maxImageSize: 1500,
  },
  chunker: {
    strategy: "recursive",
    chunkSize: 1000,
    chunkOverlap: 200,
    separators: ["\n\n", "\n", " ", ""],
  },
  embedding: {
    provider: "google",
    model: "gemini-embedding-001",
    dimensions: 768,
    taskType: "SEMANTIC_SIMILARITY",
  },
  classifier: {
    model: {
      provider: "google",
      model: "gemini-3-flash-preview",
    },
    timeout: 30000,
    temperature: 0.1,
    retryOnNullTitle: true,
    maxTags: 5,
  },
  extraction: {
    primaryModel: {
      provider: "mistral",
      model: "mistral-small-latest",
    },
    secondaryModel: {
      provider: "google",
      model: "gemini-3-flash-preview",
    },
    timeout: 180000,
    retries: 2,
    temperature: 0.1,
    qualityThreshold: 70,
    enableMultiPass: true,
    enableChainOfThought: true,
    enableFieldReExtraction: true,
  },
  apiKeys: {
    google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    mistral: process.env.MISTRAL_API_KEY,
    openai: process.env.OPENAI_API_KEY,
  },
  debug: false,
  logger: createDefaultLogger(false),
};

/**
 * Create a default console logger
 */
function createDefaultLogger(debug: boolean): Logger {
  return {
    info: (message: string, meta?: Record<string, any>) => {
      console.log(`[INFO] ${message}`, meta ? JSON.stringify(meta, null, 2) : "");
    },
    warn: (message: string, meta?: Record<string, any>) => {
      console.warn(`[WARN] ${message}`, meta ? JSON.stringify(meta, null, 2) : "");
    },
    error: (message: string, meta?: Record<string, any>) => {
      console.error(`[ERROR] ${message}`, meta ? JSON.stringify(meta, null, 2) : "");
    },
    debug: (message: string, meta?: Record<string, any>) => {
      if (debug) {
        console.debug(`[DEBUG] ${message}`, meta ? JSON.stringify(meta, null, 2) : "");
      }
    },
  };
}

/**
 * Merge user configuration with defaults
 */
export function createConfig(userConfig?: RAGPipelineConfig): Required<RAGPipelineConfig> {
  const config = {
    ...DEFAULT_CONFIG,
    ...userConfig,
    loader: { ...DEFAULT_CONFIG.loader, ...userConfig?.loader },
    chunker: { ...DEFAULT_CONFIG.chunker, ...userConfig?.chunker },
    embedding: { ...DEFAULT_CONFIG.embedding, ...userConfig?.embedding },
    classifier: {
      ...DEFAULT_CONFIG.classifier,
      ...userConfig?.classifier,
      model: {
        ...DEFAULT_CONFIG.classifier.model,
        ...userConfig?.classifier?.model,
      },
    },
    extraction: {
      ...DEFAULT_CONFIG.extraction,
      ...userConfig?.extraction,
      primaryModel: {
        ...DEFAULT_CONFIG.extraction.primaryModel,
        ...userConfig?.extraction?.primaryModel,
      },
      secondaryModel: {
        ...DEFAULT_CONFIG.extraction.secondaryModel,
        ...userConfig?.extraction?.secondaryModel,
      },
      tertiaryModel: userConfig?.extraction?.tertiaryModel || {
        provider: "google",
        model: "gemini-3-pro-preview",
      },
    },
    apiKeys: {
      ...DEFAULT_CONFIG.apiKeys,
      ...userConfig?.apiKeys,
    },
    logger: userConfig?.logger || createDefaultLogger(userConfig?.debug || false),
  };

  // Inject API keys into model configs if not explicitly set
  if (config.embedding.apiKey === undefined && config.apiKeys[config.embedding.provider]) {
    config.embedding.apiKey = config.apiKeys[config.embedding.provider];
  }
  if (config.classifier.model.apiKey === undefined && config.apiKeys[config.classifier.model.provider]) {
    config.classifier.model.apiKey = config.apiKeys[config.classifier.model.provider];
  }
  if (config.extraction.primaryModel.apiKey === undefined && config.apiKeys[config.extraction.primaryModel.provider]) {
    config.extraction.primaryModel.apiKey = config.apiKeys[config.extraction.primaryModel.provider];
  }
  if (config.extraction.secondaryModel.apiKey === undefined && config.apiKeys[config.extraction.secondaryModel.provider]) {
    config.extraction.secondaryModel.apiKey = config.apiKeys[config.extraction.secondaryModel.provider];
  }
  if (config.extraction.tertiaryModel && config.extraction.tertiaryModel.apiKey === undefined && config.apiKeys[config.extraction.tertiaryModel.provider]) {
    config.extraction.tertiaryModel.apiKey = config.apiKeys[config.extraction.tertiaryModel.provider];
  }

  return config as Required<RAGPipelineConfig>;
}

/**
 * Get API key for a provider
 */
export function getApiKey(provider: string, config: Required<RAGPipelineConfig>): string {
  const key = config.apiKeys[provider as keyof typeof config.apiKeys];
  if (!key) {
    throw new Error(
      `API key not found for provider "${provider}". ` +
      `Set ${provider.toUpperCase()}_API_KEY environment variable or pass it in config.apiKeys.${provider}`
    );
  }
  return key;
}

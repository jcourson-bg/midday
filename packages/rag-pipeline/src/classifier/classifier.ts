import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createMistral } from "@ai-sdk/mistral";
import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import type { ModelConfig, ClassifierConfig, Logger } from "../types";
import { documentClassifierSchema, imageClassifierSchema } from "../schemas/classifier";
import type { DocumentClassification, ImageClassification } from "../schemas/classifier";

/**
 * Prompts for document classification
 */
const DOCUMENT_CLASSIFIER_PROMPT = `You are an expert multilingual document analyzer. Your task is to read the provided business document text and generate:

1. **Document Title (REQUIRED):** A descriptive, meaningful title for this document. Include key identifying information: document number, company names, dates, or order numbers when available. Make it specific to THIS document.

   GOOD Examples:
   - "Invoice INV-2024-001 from Acme Corp"
   - "Receipt from Starbucks Coffee - 2024-03-15"
   - "Service Agreement with Acme Corp - 2024-03-15"
   
   BAD Examples:
   - "Invoice" (too generic)
   - "Document" (not allowed)
   - null (not allowed)

2. **A Concise Summary:** A single sentence capturing the essence of the document.

3. **The Most Relevant Date:** Identify the single most important date in YYYY-MM-DD format. If no clear date, return null.

4. **Relevant Tags (Up to 5):** Generate up to 5 highly relevant tags:
   - Document type (e.g., "Invoice", "Contract", "Receipt")
   - Company or individual names
   - Core subject or defining keywords
   - Most significant item or service (for purchases)

Make tags concise and informative. Avoid generic terms. Ensure all tags are in singular form.`;

const IMAGE_CLASSIFIER_PROMPT = `Analyze the provided image and extract:

1. **Document Title (REQUIRED):** A descriptive, meaningful title for this image. Include key identifying information visible in the image. Use OCR if needed.

   GOOD Examples:
   - "Receipt from Starbucks Coffee - 2024-03-15"
   - "Invoice INV-2024-001 from Acme Corp"
   - "Acme Corp Logo"
   
   BAD Examples:
   - "Receipt" (too generic)
   - "Image" (not allowed)
   - null (not allowed)

2. **Summary:** A brief, one-sentence summary of key visual elements.

3. **Content:** Extract any visible text content from the image (OCR).

4. **Tags (1-5):** Generate 1-5 concise, relevant tags describing key aspects.

Rules:
- Each tag must be 1-2 words long
- Ensure all tags are in singular form
- Avoid generic words unless essential
- For purchases, combine merchant and item (e.g., "Starbucks Coffee")`;

/**
 * Document and image classification service
 */
export class Classifier {
  private config: Required<ClassifierConfig>;
  private logger: Logger;
  private model: any;

  constructor(config: ClassifierConfig, logger: Logger) {
    this.config = {
      model: config.model,
      timeout: config.timeout ?? 30000,
      temperature: config.temperature ?? 0.1,
      retryOnNullTitle: config.retryOnNullTitle ?? true,
      maxTags: config.maxTags ?? 5,
    };
    this.logger = logger;

    if (!this.config.model.apiKey) {
      throw new Error(
        `API key required for ${this.config.model.provider} classifier. ` +
        `Set API key in config or environment variable.`
      );
    }

    this.model = this.createModel(this.config.model);
  }

  /**
   * Create AI model based on provider
   */
  private createModel(modelConfig: ModelConfig) {
    const { provider, model, apiKey } = modelConfig;

    switch (provider) {
      case "google":
        return createGoogleGenerativeAI({ apiKey: apiKey! })(model);
      case "openai":
        return createOpenAI({ apiKey: apiKey! })(model);
      case "mistral":
        return createMistral({ apiKey: apiKey! })(model);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  /**
   * Classify a text document
   * @param content - Document text content
   * @returns Classification result
   */
  async classifyDocument(content: string): Promise<DocumentClassification> {
    const startTime = Date.now();

    this.logger.debug("Classifying document", {
      provider: this.config.model.provider,
      model: this.config.model.model,
      contentLength: content.length,
    });

    try {
      const result = await generateObject({
        model: this.model,
        schema: documentClassifierSchema,
        temperature: this.config.temperature,
        abortSignal: AbortSignal.timeout(this.config.timeout),
        messages: [
          {
            role: "system",
            content: DOCUMENT_CLASSIFIER_PROMPT,
          },
          {
            role: "user",
            content,
          },
        ],
      });

      // Retry if title is null and retry is enabled
      if (!result.object.title && this.config.retryOnNullTitle) {
        this.logger.warn("Classification returned null title, retrying with explicit prompt");

        const retryPrompt = `${DOCUMENT_CLASSIFIER_PROMPT}

CRITICAL: The previous attempt returned a null title. You MUST provide a title. Even if unclear, construct a descriptive title from available information. Never return null for the title field.`;

        const retryResult = await generateObject({
          model: this.model,
          schema: documentClassifierSchema,
          temperature: this.config.temperature,
          abortSignal: AbortSignal.timeout(this.config.timeout),
          messages: [
            {
              role: "system",
              content: retryPrompt,
            },
            {
              role: "user",
              content,
            },
          ],
        });

        const duration = Date.now() - startTime;
        this.logger.info("Document classified successfully (retry)", {
          hasTitle: !!retryResult.object.title,
          tagCount: retryResult.object.tags?.length || 0,
          duration: `${duration}ms`,
        });

        return retryResult.object;
      }

      const duration = Date.now() - startTime;
      this.logger.info("Document classified successfully", {
        hasTitle: !!result.object.title,
        tagCount: result.object.tags?.length || 0,
        duration: `${duration}ms`,
      });

      return result.object;
    } catch (error) {
      this.logger.error("Failed to classify document", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Classify an image
   * @param imageData - Image data (URL or base64)
   * @returns Classification result
   */
  async classifyImage(imageData: string | ArrayBuffer): Promise<ImageClassification> {
    const startTime = Date.now();

    this.logger.debug("Classifying image", {
      provider: this.config.model.provider,
      model: this.config.model.model,
    });

    try {
      // Convert ArrayBuffer to base64 if needed
      let imageContent: string;
      if (imageData instanceof ArrayBuffer) {
        const base64 = Buffer.from(imageData).toString("base64");
        imageContent = `data:image/jpeg;base64,${base64}`;
      } else {
        imageContent = imageData;
      }

      const result = await generateObject({
        model: this.model,
        schema: imageClassifierSchema,
        temperature: this.config.temperature,
        abortSignal: AbortSignal.timeout(this.config.timeout),
        messages: [
          {
            role: "system",
            content: IMAGE_CLASSIFIER_PROMPT,
          },
          {
            role: "user",
            content: [
              {
                type: "image",
                image: imageContent,
              },
            ],
          },
        ],
      });

      // Retry if title is null and retry is enabled
      if (!result.object.title && this.config.retryOnNullTitle) {
        this.logger.warn("Image classification returned null title, retrying");

        const retryPrompt = `${IMAGE_CLASSIFIER_PROMPT}

CRITICAL: You MUST provide a title. Use OCR to extract text if needed. Never return null for the title field.`;

        const retryResult = await generateObject({
          model: this.model,
          schema: imageClassifierSchema,
          temperature: this.config.temperature,
          abortSignal: AbortSignal.timeout(this.config.timeout),
          messages: [
            {
              role: "system",
              content: retryPrompt,
            },
            {
              role: "user",
              content: [
                {
                  type: "image",
                  image: imageContent,
                },
              ],
            },
          ],
        });

        const duration = Date.now() - startTime;
        this.logger.info("Image classified successfully (retry)", {
          hasTitle: !!retryResult.object.title,
          tagCount: retryResult.object.tags?.length || 0,
          duration: `${duration}ms`,
        });

        return retryResult.object;
      }

      const duration = Date.now() - startTime;
      this.logger.info("Image classified successfully", {
        hasTitle: !!result.object.title,
        tagCount: result.object.tags?.length || 0,
        duration: `${duration}ms`,
      });

      return result.object;
    } catch (error) {
      this.logger.error("Failed to classify image", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

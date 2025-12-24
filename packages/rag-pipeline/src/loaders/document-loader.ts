import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import { PPTXLoader } from "@langchain/community/document_loaders/fs/pptx";
import { generateText } from "ai";
import { parseOfficeAsync } from "officeparser";
import type { LoaderConfig, Logger } from "../types";
import { cleanText, extractTextFromRtf } from "../utils/text";
import { retryWithBackoff } from "../utils/retry";

/**
 * Load document content from a Blob based on MIME type
 */
export class DocumentLoader {
  private config: Required<LoaderConfig>;
  private logger: Logger;
  private googleClient?: ReturnType<typeof createGoogleGenerativeAI>;

  constructor(config: LoaderConfig, logger: Logger, googleApiKey?: string) {
    this.config = {
      timeout: config.timeout ?? 60000,
      maxFileSize: config.maxFileSize ?? 50 * 1024 * 1024,
      convertHEIC: config.convertHEIC ?? true,
      imageQuality: config.imageQuality ?? 85,
      maxImageSize: config.maxImageSize ?? 1500,
    };
    this.logger = logger;

    if (googleApiKey) {
      this.googleClient = createGoogleGenerativeAI({ apiKey: googleApiKey });
    }
  }

  /**
   * Load document content from a Blob
   * @param content - Document blob
   * @param mimeType - MIME type of the document
   * @returns Extracted text content
   */
  async load(content: Blob, mimeType: string): Promise<string> {
    const startTime = Date.now();

    this.logger.debug("Loading document", { mimeType, size: content.size });

    // Validate file size
    if (content.size > this.config.maxFileSize) {
      throw new Error(
        `File size (${content.size} bytes) exceeds maximum allowed size (${this.config.maxFileSize} bytes)`
      );
    }

    let text: string | null = null;

    try {
      switch (mimeType) {
        case "application/pdf":
        case "application/x-pdf":
          text = await this.loadPDF(content);
          break;

        case "text/csv":
          text = await this.loadCSV(content);
          break;

        case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
        case "application/vnd.oasis.opendocument.text":
        case "application/vnd.oasis.opendocument.spreadsheet":
        case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        case "application/msword":
        case "application/vnd.ms-excel":
        case "application/vnd.oasis.opendocument.presentation":
        case "application/docx":
          text = await this.loadOfficeDocument(content);
          break;

        case "text/markdown":
        case "text/plain":
          text = await this.loadText(content);
          break;

        case "application/rtf":
          text = await this.loadRTF(content);
          break;

        case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
        case "application/pptx":
          text = await this.loadPPTX(content);
          break;

        default:
          throw new Error(`Unsupported MIME type: ${mimeType}`);
      }

      const duration = Date.now() - startTime;
      this.logger.info("Document loaded successfully", {
        mimeType,
        contentLength: text?.length,
        duration: `${duration}ms`,
      });

      return text ? cleanText(text) : "";
    } catch (error) {
      this.logger.error("Failed to load document", {
        mimeType,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Load PDF using Google Gemini's PDF understanding
   */
  private async loadPDF(content: Blob): Promise<string> {
    if (!this.googleClient) {
      throw new Error(
        "Google API key is required for PDF extraction. " +
        "Set GOOGLE_GENERATIVE_AI_API_KEY or pass it in config."
      );
    }

    const arrayBuffer = await content.arrayBuffer();
    const base64Content = Buffer.from(arrayBuffer).toString("base64");
    const dataUri = `data:application/pdf;base64,${base64Content}`;

    // Use retry logic for transient failures
    const result = await retryWithBackoff(
      () =>
        generateText({
          model: this.googleClient!("gemini-3-flash-preview"),
          abortSignal: AbortSignal.timeout(this.config.timeout),
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Extract all text from this PDF document. Return only the extracted text, preserving the structure and formatting as much as possible.",
                },
                {
                  type: "file",
                  data: dataUri,
                  mediaType: "application/pdf",
                },
              ],
            },
          ],
        }),
      {
        maxRetries: 2,
        initialDelay: 2000,
        maxDelay: 10000,
        logger: this.logger,
      }
    );

    return result.text ?? "";
  }

  /**
   * Load CSV file
   */
  private async loadCSV(content: Blob): Promise<string> {
    const loader = new CSVLoader(content);
    const docs = await loader.load();
    return docs.map((doc) => doc.pageContent).join("\n");
  }

  /**
   * Load Office documents (Word, Excel, PowerPoint)
   */
  private async loadOfficeDocument(content: Blob): Promise<string> {
    const arrayBuffer = await content.arrayBuffer();
    const result = await parseOfficeAsync(Buffer.from(arrayBuffer));
    return result;
  }

  /**
   * Load plain text or markdown files
   */
  private async loadText(content: Blob): Promise<string> {
    const loader = new TextLoader(content);
    const docs = await loader.load();
    return docs.map((doc) => doc.pageContent).join("\n");
  }

  /**
   * Load RTF (Rich Text Format) files
   */
  private async loadRTF(content: Blob): Promise<string> {
    const arrayBuffer = await content.arrayBuffer();
    return extractTextFromRtf(Buffer.from(arrayBuffer));
  }

  /**
   * Load PowerPoint files
   */
  private async loadPPTX(content: Blob): Promise<string> {
    const loader = new PPTXLoader(content);
    const docs = await loader.load();
    return docs.map((doc) => doc.pageContent).join("\n");
  }
}

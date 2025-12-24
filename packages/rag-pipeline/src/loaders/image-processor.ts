import convert from "heic-convert";
import sharp from "sharp";
import type { Logger } from "../types";

/**
 * Image processor for handling image conversions and optimizations
 */
export class ImageProcessor {
  private maxSize: number;
  private quality: number;
  private logger: Logger;

  constructor(maxSize: number, quality: number, logger: Logger) {
    this.maxSize = maxSize;
    this.quality = quality;
    this.logger = logger;
  }

  /**
   * Convert HEIC image to JPEG
   * @param content - HEIC image blob
   * @returns JPEG image buffer
   */
  async convertHEICToJPEG(content: Blob): Promise<Buffer> {
    this.logger.debug("Converting HEIC to JPEG");

    const arrayBuffer = await content.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.byteLength === 0) {
      throw new Error("Empty image buffer");
    }

    let decodedImage: ArrayBuffer;
    try {
      decodedImage = await convert({
        buffer: new Uint8Array(buffer),
        format: "JPEG",
        quality: 1,
      });
    } catch (error) {
      this.logger.error("Failed to decode HEIC image", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new Error(
        `Failed to convert HEIC image: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }

    if (!decodedImage || decodedImage.byteLength === 0) {
      throw new Error("Decoded image is empty");
    }

    return this.optimizeImage(Buffer.from(decodedImage));
  }

  /**
   * Optimize image (resize and compress)
   * @param buffer - Image buffer
   * @returns Optimized image buffer
   */
  async optimizeImage(buffer: Buffer): Promise<Buffer> {
    try {
      return await sharp(buffer)
        .rotate() // Auto-rotate based on EXIF orientation
        .resize({ width: this.maxSize, withoutEnlargement: true })
        .jpeg({ quality: this.quality })
        .toBuffer();
    } catch (error) {
      this.logger.error("Failed to optimize image", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new Error(
        `Failed to process image: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Detect if blob is a HEIC image
   * @param content - Image blob
   * @returns True if HEIC image
   */
  static async isHEIC(content: Blob): Promise<boolean> {
    // Check MIME type first
    if (content.type === "image/heic" || content.type === "image/heif") {
      return true;
    }

    // Check magic bytes (HEIC files start with ftyp)
    const arrayBuffer = await content.slice(0, 12).arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const magic = buffer.toString("ascii", 4, 8);
    
    return magic === "ftyp";
  }
}

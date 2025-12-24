import { z } from "zod";

/**
 * Schema for document classification results
 */
export const documentClassifierSchema = z.object({
  title: z
    .string()
    .nullable()
    .describe(
      "A descriptive, meaningful title for this document. Include key identifying information like document number, company names, dates, or order numbers."
    ),
  summary: z
    .string()
    .nullable()
    .describe("A brief, one-sentence summary of the document's main purpose or content."),
  tags: z
    .array(z.string())
    .max(5)
    .nullable()
    .describe(
      "Up to 5 relevant keywords or phrases for classifying and searching the document. Prioritize document type, key names, and subject."
    ),
  date: z
    .string()
    .nullable()
    .describe(
      "The most relevant date found in the document (e.g., issue date, signing date) in ISO 8601 format (YYYY-MM-DD)"
    ),
  language: z
    .string()
    .nullable()
    .describe(
      "The language of the document (e.g., 'english', 'spanish', 'french', 'german')"
    ),
});

/**
 * Schema for image classification results
 */
export const imageClassifierSchema = z.object({
  title: z
    .string()
    .nullable()
    .describe(
      "A descriptive, meaningful title for this image. Include key identifying information visible in the image."
    ),
  summary: z
    .string()
    .nullable()
    .describe(
      "A brief, one-sentence summary identifying key visual elements in the image."
    ),
  tags: z
    .array(z.string())
    .max(5)
    .nullable()
    .describe("Up to 5 relevant keywords describing the image content."),
  content: z
    .string()
    .nullable()
    .describe("Text content extracted from the image via OCR, if any."),
  language: z
    .string()
    .nullable()
    .describe("The language of any text visible in the image."),
  date: z
    .string()
    .nullable()
    .describe(
      "Any date found in the image in ISO 8601 format (YYYY-MM-DD)"
    ),
});

export type DocumentClassification = z.infer<typeof documentClassifierSchema>;
export type ImageClassification = z.infer<typeof imageClassifierSchema>;

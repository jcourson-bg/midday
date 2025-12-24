import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "loaders/index": "src/loaders/index.ts",
    "embeddings/index": "src/embeddings/index.ts",
    "classifier/index": "src/classifier/index.ts",
    "extractors/index": "src/extractors/index.ts",
  },
  format: ["cjs", "esm"],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  external: [
    "@ai-sdk/google",
    "@ai-sdk/mistral", 
    "@ai-sdk/openai",
    "@langchain/community",
    "@langchain/textsplitters",
    "ai",
    "heic-convert",
    "officeparser",
    "pdf-parse",
    "sharp",
    "zod"
  ],
});

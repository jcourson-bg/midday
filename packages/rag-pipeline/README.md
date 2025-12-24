# 🚀 RAG Pipeline

[![npm version](https://img.shields.io/npm/v/@midday/rag-pipeline.svg)](https://www.npmjs.com/package/@midday/rag-pipeline)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Production-ready RAG (Retrieval-Augmented Generation) pipeline for document processing, embeddings, and AI-powered extraction. Built with TypeScript, fully type-safe, and designed for enterprise use.

## ✨ Features

- 📄 **Multi-Format Document Loading** - PDF, Word, Excel, PowerPoint, Markdown, CSV, RTF, and more
- 🖼️ **Image Processing** - HEIC conversion, optimization, and OCR
- 🤖 **AI-Powered Classification** - Automatic metadata extraction with title, summary, tags, and dates
- 📦 **Smart Text Chunking** - Multiple strategies (recursive, character, token, semantic)
- 🎯 **Multi-Provider Embeddings** - Google, OpenAI, Mistral support
- 🔄 **Retry Logic & Error Handling** - Exponential backoff, timeout management
- 📊 **Quality Validation** - Built-in quality scoring and multi-pass extraction
- 🎨 **Beautiful DX** - TypeScript-first, intuitive API, comprehensive documentation
- ⚡ **Production Ready** - Battle-tested, optimized for performance and reliability

## 📦 Installation

```bash
npm install @midday/rag-pipeline
# or
pnpm add @midday/rag-pipeline
# or
yarn add @midday/rag-pipeline
```

## 🚀 Quick Start

```typescript
import { RAGPipeline } from "@midday/rag-pipeline";

// Initialize pipeline
const pipeline = new RAGPipeline({
  apiKeys: {
    google: process.env.GOOGLE_API_KEY,
  },
});

// Process a PDF document
const file = await fetch("document.pdf").then(r => r.blob());
const result = await pipeline.processDocument(file, "application/pdf");

console.log(result.metadata.title);    // "Invoice INV-2024-001 from Acme Corp"
console.log(result.metadata.summary);  // "Invoice for consulting services..."
console.log(result.metadata.tags);     // ["Invoice", "Acme Corp", "Consulting"]
console.log(result.chunks.length);     // 15 embedded chunks
```

## 📖 Core Concepts

### 1️⃣ Document Processing Pipeline

The RAG pipeline processes documents in four stages:

```
📄 Load → 🏷️ Classify → ✂️ Chunk → 🎯 Embed
```

```typescript
const pipeline = new RAGPipeline();

// Full pipeline processing
const result = await pipeline.processDocument(blob, "application/pdf");

// Or use individual stages
const text = await documentLoader.load(blob, "application/pdf");
const metadata = await pipeline.classify(text);
const chunks = await pipeline.chunk(text);
const embeddings = await pipeline.embedMany(chunks.map(c => c.content));
```

### 2️⃣ Configuration

Flexible configuration with sensible defaults:

```typescript
const pipeline = new RAGPipeline({
  // Global API keys
  apiKeys: {
    google: process.env.GOOGLE_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    mistral: process.env.MISTRAL_API_KEY,
  },

  // Document loader config
  loader: {
    timeout: 60000,              // 60 seconds
    maxFileSize: 50 * 1024 * 1024, // 50MB
    convertHEIC: true,
    imageQuality: 85,
  },

  // Text chunking config
  chunker: {
    strategy: "recursive",       // "recursive" | "character" | "token" | "semantic"
    chunkSize: 1000,
    chunkOverlap: 200,
  },

  // Embedding config
  embedding: {
    provider: "google",          // "google" | "openai" | "mistral"
    model: "gemini-embedding-001",
    dimensions: 768,
    taskType: "SEMANTIC_SIMILARITY",
  },

  // Classification config
  classifier: {
    model: {
      provider: "google",
      model: "gemini-3-flash-preview",
    },
    temperature: 0.1,
    retryOnNullTitle: true,
  },

  // Enable debug logging
  debug: true,
});
```

### 3️⃣ Custom Logger

Integrate with your logging infrastructure:

```typescript
const pipeline = new RAGPipeline({
  logger: {
    info: (msg, meta) => console.log(msg, meta),
    warn: (msg, meta) => console.warn(msg, meta),
    error: (msg, meta) => console.error(msg, meta),
    debug: (msg, meta) => console.debug(msg, meta),
  },
});
```

## 📚 Examples

### Basic Document Processing

```typescript
import { RAGPipeline } from "@midday/rag-pipeline";

const pipeline = new RAGPipeline({
  apiKeys: { google: process.env.GOOGLE_API_KEY },
});

// Process a document
const file = await fetch("report.pdf").then(r => r.blob());
const result = await pipeline.processDocument(file, "application/pdf");

// Access metadata
console.log(result.metadata);
// {
//   title: "Q4 2024 Financial Report - Acme Corp",
//   summary: "Quarterly financial report showing revenue...",
//   tags: ["Report", "Financial", "Acme Corp", "Q4 2024"],
//   date: "2024-12-31",
//   language: "english"
// }

// Access embedded chunks
for (const chunk of result.chunks) {
  console.log(chunk.content);      // Text content
  console.log(chunk.embedding);    // [0.123, -0.456, ...] 768-dim vector
  console.log(chunk.index);        // Chunk index
  console.log(chunk.metadata);     // { startChar, endChar, tokens }
}
```

### Image Processing with OCR

```typescript
const imageFile = await fetch("receipt.jpg").then(r => r.blob());
const result = await pipeline.processImage(imageFile, "image/jpeg");

console.log(result.metadata.title);        // "Receipt from Starbucks Coffee - 2024-03-15"
console.log(result.extractedText);         // OCR extracted text
```

### Semantic Search

```typescript
// Process documents
const doc1 = await pipeline.processDocument(file1, "application/pdf");
const doc2 = await pipeline.processDocument(file2, "application/pdf");

// Combine all chunks
const allChunks = [...doc1.chunks, ...doc2.chunks];

// Search for relevant chunks
const query = "What are the revenue projections for Q4?";
const results = await pipeline.search(query, allChunks, topK: 5);

for (const { chunk, score } of results) {
  console.log(`Score: ${score.toFixed(3)}`);
  console.log(`Content: ${chunk.content}\n`);
}
```

### Custom Chunking Strategy

```typescript
const pipeline = new RAGPipeline({
  chunker: {
    strategy: "semantic",        // Prioritize semantic boundaries
    chunkSize: 1500,
    chunkOverlap: 300,
    separators: ["\n\n", "\n", ". ", "! ", "? "],
  },
});

const chunks = await pipeline.chunk(longText);

// Get chunk statistics
const stats = TextChunker.getStatistics(chunks);
console.log(stats);
// {
//   totalChunks: 42,
//   avgSize: 1234,
//   minSize: 850,
//   maxSize: 1500,
//   totalChars: 51828
// }
```

### Multi-Provider Embeddings

```typescript
// Use OpenAI embeddings
const pipeline = new RAGPipeline({
  embedding: {
    provider: "openai",
    model: "text-embedding-3-small",
    dimensions: 1536,
  },
  apiKeys: {
    openai: process.env.OPENAI_API_KEY,
  },
});

// Or Mistral embeddings
const pipeline2 = new RAGPipeline({
  embedding: {
    provider: "mistral",
    model: "mistral-embed",
  },
  apiKeys: {
    mistral: process.env.MISTRAL_API_KEY,
  },
});
```

### Batch Processing

```typescript
const pipeline = new RAGPipeline();

const files = [
  { blob: file1, mimeType: "application/pdf" },
  { blob: file2, mimeType: "application/pdf" },
  { blob: file3, mimeType: "image/jpeg" },
];

// Process in parallel
const results = await Promise.all(
  files.map(({ blob, mimeType }) =>
    mimeType.startsWith("image/")
      ? pipeline.processImage(blob, mimeType)
      : pipeline.processDocument(blob, mimeType)
  )
);

console.log(`Processed ${results.length} files`);
```

### Using Individual Services

```typescript
import { 
  DocumentLoader, 
  EmbeddingService, 
  TextChunker, 
  Classifier 
} from "@midday/rag-pipeline";

// Use services independently
const loader = new DocumentLoader(config, logger, googleApiKey);
const text = await loader.load(blob, "application/pdf");

const classifier = new Classifier(config, logger);
const metadata = await classifier.classifyDocument(text);

const chunker = new TextChunker(config, logger);
const chunks = await chunker.chunk(text);

const embedder = new EmbeddingService(config, logger);
const { embeddings } = await embedder.embedMany(chunks.map(c => c.content));
```

### Calculate Similarity

```typescript
import { EmbeddingService } from "@midday/rag-pipeline";

const embedding1 = await pipeline.embed("The cat sat on the mat");
const embedding2 = await pipeline.embed("A feline rested on the rug");

const similarity = EmbeddingService.cosineSimilarity(embedding1, embedding2);
console.log(`Similarity: ${similarity.toFixed(3)}`); // 0.892
```

## 🎯 Supported File Types

### Documents
- PDF (`.pdf`)
- Microsoft Word (`.docx`, `.doc`)
- Microsoft Excel (`.xlsx`, `.xls`)
- Microsoft PowerPoint (`.pptx`)
- OpenDocument (`.odt`, `.ods`, `.odp`)
- Rich Text Format (`.rtf`)
- Plain Text (`.txt`)
- Markdown (`.md`)
- CSV (`.csv`)

### Images
- JPEG (`.jpg`, `.jpeg`)
- PNG (`.png`)
- HEIC (`.heic`) - Auto-converts to JPEG
- WebP (`.webp`)
- GIF (`.gif`)

## 🔧 API Reference

### RAGPipeline

Main pipeline class that orchestrates all operations.

#### Constructor

```typescript
new RAGPipeline(config?: RAGPipelineConfig)
```

#### Methods

##### `processDocument(content: Blob, mimeType: string)`

Process a document through the full pipeline.

**Returns:** `Promise<{ metadata, chunks, fullText }>`

##### `processImage(content: Blob, mimeType: string)`

Process an image with classification and OCR.

**Returns:** `Promise<{ metadata, extractedText }>`

##### `embed(text: string)`

Generate embedding for single text.

**Returns:** `Promise<number[]>`

##### `embedMany(texts: string[])`

Generate embeddings for multiple texts.

**Returns:** `Promise<number[][]>`

##### `chunk(text: string)`

Chunk text without embedding.

**Returns:** `Promise<TextChunk[]>`

##### `classify(text: string)`

Classify document without processing.

**Returns:** `Promise<DocumentMetadata>`

##### `search(query: string, chunks: EmbeddedChunk[], topK: number)`

Search for most similar chunks.

**Returns:** `Promise<Array<{ chunk, score }>>`

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        RAG Pipeline                          │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐        │
│  │   Loader    │  │  Classifier  │  │   Chunker   │        │
│  │             │  │              │  │             │        │
│  │ • PDF       │  │ • Gemini     │  │ • Recursive │        │
│  │ • Word      │  │ • GPT-4      │  │ • Character │        │
│  │ • Excel     │  │ • Mistral    │  │ • Token     │        │
│  │ • Images    │  │              │  │ • Semantic  │        │
│  └─────────────┘  └──────────────┘  └─────────────┘        │
│                                                               │
│  ┌─────────────────────────────────────────────────┐        │
│  │            Embedding Service                     │        │
│  │                                                  │        │
│  │  • Google (gemini-embedding-001)                │        │
│  │  • OpenAI (text-embedding-3-small/large)        │        │
│  │  • Mistral (mistral-embed)                      │        │
│  │                                                  │        │
│  │  • Batch processing                              │        │
│  │  • Similarity search                             │        │
│  │  • Cosine similarity                             │        │
│  └─────────────────────────────────────────────────┘        │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT © [Midday](https://midday.ai)

## 🙏 Acknowledgments

Built with:
- [Vercel AI SDK](https://sdk.vercel.ai) - AI model providers
- [LangChain](https://langchain.com) - Text splitting
- [Sharp](https://sharp.pixelplumbing.com) - Image processing
- [Zod](https://zod.dev) - Schema validation

---

Made with ❤️ by the [Midday](https://midday.ai) team

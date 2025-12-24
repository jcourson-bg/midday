# 🚀 Quick Start Guide

Get started with RAG Pipeline in less than 5 minutes!

## Installation

```bash
npm install @midday/rag-pipeline
```

## Setup API Keys

Create a `.env` file:

```bash
GOOGLE_GENERATIVE_AI_API_KEY="your-key-here"
```

## Your First Document Processing

```typescript
import { RAGPipeline } from "@midday/rag-pipeline";

// 1. Initialize
const pipeline = new RAGPipeline({
  apiKeys: {
    google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  },
});

// 2. Process a document
const file = await fetch("document.pdf").then(r => r.blob());
const result = await pipeline.processDocument(file, "application/pdf");

// 3. Use the results
console.log(result.metadata.title);     // Auto-generated title
console.log(result.metadata.summary);   // Document summary
console.log(result.chunks.length);      // Number of chunks
console.log(result.chunks[0].embedding); // First embedding vector
```

That's it! 🎉

## What Just Happened?

The pipeline automatically:

1. ✅ **Loaded** your PDF and extracted text
2. ✅ **Classified** the document (title, summary, tags, date)
3. ✅ **Chunked** the text into optimal pieces
4. ✅ **Embedded** each chunk into vector space

## Next Steps

### Search Your Documents

```typescript
const query = "What is the main topic?";
const results = await pipeline.search(query, result.chunks, 5);

for (const { chunk, score } of results) {
  console.log(`Relevance: ${(score * 100).toFixed(1)}%`);
  console.log(`Content: ${chunk.content}`);
}
```

### Process Multiple Documents

```typescript
const files = [file1, file2, file3];

const results = await Promise.all(
  files.map(file => pipeline.processDocument(file, "application/pdf"))
);

// Combine all chunks
const allChunks = results.flatMap(r => r.chunks);

// Search across all documents
const searchResults = await pipeline.search("query", allChunks, 10);
```

### Customize Configuration

```typescript
const pipeline = new RAGPipeline({
  // Use OpenAI instead of Google
  embedding: {
    provider: "openai",
    model: "text-embedding-3-small",
  },
  
  // Larger chunks with more overlap
  chunker: {
    chunkSize: 1500,
    chunkOverlap: 300,
  },
  
  // Enable debug logging
  debug: true,
});
```

## Common Patterns

### Building a Knowledge Base

```typescript
class KnowledgeBase {
  private pipeline = new RAGPipeline();
  private chunks: EmbeddedChunk[] = [];

  async addDocument(file: Blob, mimeType: string) {
    const result = await this.pipeline.processDocument(file, mimeType);
    this.chunks.push(...result.chunks);
  }

  async search(query: string, topK = 5) {
    return this.pipeline.search(query, this.chunks, topK);
  }
}
```

### RAG-Powered Chat

```typescript
async function ragChat(userQuery: string, documents: EmbeddedChunk[]) {
  // 1. Find relevant context
  const context = await pipeline.search(userQuery, documents, 3);
  
  // 2. Build prompt with context
  const prompt = `
    Context:
    ${context.map(r => r.chunk.content).join("\n\n")}
    
    Question: ${userQuery}
    
    Answer:
  `;
  
  // 3. Send to your LLM
  // const answer = await llm.generate(prompt);
  
  return { context, prompt };
}
```

## Supported File Types

### Documents
- PDF, Word, Excel, PowerPoint
- Markdown, CSV, Plain Text
- RTF, OpenDocument

### Images
- JPEG, PNG, HEIC (auto-converts)
- WebP, GIF

## Need Help?

- 📖 [Full Documentation](./README.md)
- 💻 [Examples](./examples/)
- 🐛 [Report Issues](https://github.com/midday-ai/midday/issues)

## What's Next?

Explore these advanced features:

1. **Multi-Provider Support** - Switch between Google, OpenAI, Mistral
2. **Chunking Strategies** - Recursive, semantic, token-based
3. **Custom Loggers** - Integrate with your logging system
4. **Similarity Search** - Build semantic search engines
5. **Batch Processing** - Process hundreds of documents efficiently

Happy building! 🚀

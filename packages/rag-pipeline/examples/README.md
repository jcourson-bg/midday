# Examples

This directory contains example scripts demonstrating various use cases of the RAG Pipeline.

## Running Examples

Make sure you have set up your environment variables:

```bash
export GOOGLE_GENERATIVE_AI_API_KEY="your-key"
export OPENAI_API_KEY="your-key"  # optional
export MISTRAL_API_KEY="your-key" # optional
```

Then run any example with:

```bash
npx tsx examples/basic-usage.ts
```

## Examples

### `basic-usage.ts`

Demonstrates core functionality:
- Document processing
- Semantic search
- Similarity calculations
- Custom chunking strategies

```bash
npx tsx examples/basic-usage.ts
```

### `knowledge-base.ts`

Build a simple knowledge base with Q&A:
- Process multiple documents
- Store embedded chunks
- Semantic search across documents
- Relevance scoring

```bash
npx tsx examples/knowledge-base.ts
```

## Creating Your Own Examples

```typescript
import { RAGPipeline } from "@midday/rag-pipeline";

const pipeline = new RAGPipeline({
  apiKeys: {
    google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  },
});

// Your code here...
```

See the [README](../README.md) for more API documentation.

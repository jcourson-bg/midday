import { RAGPipeline } from "../src";

async function main() {
  // Initialize pipeline
  const pipeline = new RAGPipeline({
    apiKeys: {
      google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    },
    debug: true,
  });

  console.log("✅ RAG Pipeline initialized\n");

  // Example 1: Process a document
  console.log("📄 Example 1: Processing a document...");
  
  // Create a sample text document
  const sampleText = `
    INVOICE

    Invoice Number: INV-2024-001
    Date: December 24, 2024
    
    From: Acme Corporation Ltd
    123 Business Street
    New York, NY 10001
    
    To: Tech Solutions Inc
    456 Innovation Ave
    San Francisco, CA 94102
    
    Description: Consulting services for Q4 2024
    
    Amount: $5,000.00
    Tax (10%): $500.00
    Total: $5,500.00
    
    Payment Terms: Net 30
    Due Date: January 23, 2025
  `;

  const blob = new Blob([sampleText], { type: "text/plain" });
  
  const result = await pipeline.processDocument(blob, "text/plain");
  
  console.log("\n📊 Document Metadata:");
  console.log("  Title:", result.metadata.title);
  console.log("  Summary:", result.metadata.summary);
  console.log("  Tags:", result.metadata.tags);
  console.log("  Date:", result.metadata.date);
  console.log("  Language:", result.metadata.language);
  
  console.log("\n📦 Chunks:", result.chunks.length);
  console.log("  First chunk:", result.chunks[0]?.content.substring(0, 100) + "...");
  console.log("  Embedding dimensions:", result.chunks[0]?.embedding.length);

  // Example 2: Semantic search
  console.log("\n\n🔍 Example 2: Semantic search...");
  
  const query = "What is the total amount due?";
  const searchResults = await pipeline.search(query, result.chunks, 3);
  
  console.log(`\nQuery: "${query}"\n`);
  
  for (const { chunk, score } of searchResults) {
    console.log(`Score: ${score.toFixed(3)}`);
    console.log(`Content: ${chunk.content.substring(0, 150)}...\n`);
  }

  // Example 3: Calculate similarity
  console.log("\n🎯 Example 3: Calculate similarity between texts...");
  
  const text1 = "The invoice is due on January 23, 2025";
  const text2 = "Payment should be made by January 23rd";
  
  const emb1 = await pipeline.embed(text1);
  const emb2 = await pipeline.embed(text2);
  
  const { EmbeddingService } = await import("../src");
  const similarity = EmbeddingService.cosineSimilarity(emb1, emb2);
  
  console.log(`\nText 1: "${text1}"`);
  console.log(`Text 2: "${text2}"`);
  console.log(`Similarity: ${similarity.toFixed(3)}`);

  // Example 4: Custom chunking
  console.log("\n\n✂️ Example 4: Custom chunking strategies...");
  
  const longText = `
    Lorem ipsum dolor sit amet, consectetur adipiscing elit. 
    Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
    
    Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.
    Nisi ut aliquip ex ea commodo consequat.
    
    Duis aute irure dolor in reprehenderit in voluptate velit esse.
    Cillum dolore eu fugiat nulla pariatur.
  `.repeat(10); // Make it longer
  
  const { TextChunker } = await import("../src");
  
  const chunks = await pipeline.chunk(longText);
  const stats = TextChunker.getStatistics(chunks);
  
  console.log("\nChunk Statistics:");
  console.log("  Total chunks:", stats.totalChunks);
  console.log("  Average size:", stats.avgSize, "chars");
  console.log("  Min size:", stats.minSize, "chars");
  console.log("  Max size:", stats.maxSize, "chars");
  console.log("  Total chars:", stats.totalChars);

  console.log("\n✅ All examples completed successfully!");
}

main().catch(console.error);

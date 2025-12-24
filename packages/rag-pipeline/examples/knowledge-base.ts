import { RAGPipeline } from "../src";
import * as fs from "fs/promises";
import * as path from "path";

/**
 * Example: Build a simple document knowledge base with semantic search
 */
async function buildKnowledgeBase() {
  const pipeline = new RAGPipeline({
    apiKeys: {
      google: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    },
  });

  console.log("🏗️  Building Knowledge Base...\n");

  // Sample documents
  const documents = [
    {
      name: "company-policy.txt",
      content: `
        Company Policy Document
        
        1. Remote Work Policy
        Employees are allowed to work remotely up to 3 days per week.
        All remote work must be approved by direct manager.
        
        2. Vacation Policy
        Full-time employees receive 20 days of paid vacation per year.
        Vacation requests must be submitted at least 2 weeks in advance.
        
        3. Expense Reimbursement
        Submit expense reports within 30 days of purchase.
        Maximum meal reimbursement is $50 per day.
      `,
    },
    {
      name: "product-guide.txt",
      content: `
        Product Guide
        
        Our flagship product is CloudSync Pro, a cloud storage solution.
        
        Features:
        - 1TB of storage space
        - Automatic backup every hour
        - End-to-end encryption
        - Available on web, iOS, and Android
        
        Pricing:
        - Individual Plan: $9.99/month
        - Team Plan: $19.99/month per user
        - Enterprise Plan: Custom pricing
        
        Support: Available 24/7 via chat, email, or phone
      `,
    },
    {
      name: "onboarding-guide.txt",
      content: `
        New Employee Onboarding Guide
        
        Week 1:
        - Complete HR paperwork
        - Set up workstation and accounts
        - Meet your team members
        - Review company handbook
        
        Week 2:
        - Shadow team members
        - Begin training modules
        - First project assignment
        
        Your manager will schedule regular check-ins during first month.
      `,
    },
  ];

  // Process all documents
  const allChunks: Array<{
    content: string;
    embedding: number[];
    source: string;
    metadata: any;
  }> = [];

  for (const doc of documents) {
    console.log(`📄 Processing: ${doc.name}`);
    
    const blob = new Blob([doc.content], { type: "text/plain" });
    const result = await pipeline.processDocument(blob, "text/plain");
    
    // Add chunks to knowledge base with source info
    for (const chunk of result.chunks) {
      allChunks.push({
        content: chunk.content,
        embedding: chunk.embedding,
        source: doc.name,
        metadata: {
          ...chunk.metadata,
          documentTitle: result.metadata.title,
        },
      });
    }
    
    console.log(`  ✅ Added ${result.chunks.length} chunks\n`);
  }

  console.log(`\n📊 Knowledge Base Statistics:`);
  console.log(`  Total documents: ${documents.length}`);
  console.log(`  Total chunks: ${allChunks.length}`);
  console.log(`  Embedding dimensions: ${allChunks[0]?.embedding.length}\n`);

  // Interactive Q&A
  const questions = [
    "How many vacation days do employees get?",
    "What is the remote work policy?",
    "How much does the team plan cost?",
    "What happens during the first week of onboarding?",
  ];

  console.log("🔍 Searching Knowledge Base...\n");

  for (const question of questions) {
    console.log(`\nQ: ${question}`);
    
    // Generate query embedding
    const queryEmbedding = await pipeline.embed(question);
    
    // Find most relevant chunks
    const { EmbeddingService } = await import("../src");
    const embeddings = allChunks.map(c => c.embedding);
    const results = EmbeddingService.findMostSimilar(queryEmbedding, embeddings, 2);
    
    console.log(`\nTop Results:`);
    for (const { index, score } of results) {
      const chunk = allChunks[index];
      console.log(`\n  📄 Source: ${chunk?.source}`);
      console.log(`  📊 Relevance: ${(score * 100).toFixed(1)}%`);
      console.log(`  📝 Content: ${chunk?.content.trim().substring(0, 200)}...`);
    }
    
    console.log("\n" + "─".repeat(80));
  }

  console.log("\n✅ Knowledge Base demo completed!");
}

buildKnowledgeBase().catch(console.error);

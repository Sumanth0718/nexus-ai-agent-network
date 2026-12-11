import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  resetAndSeedDemoData,
  runDiwaliScenario,
} from '@/lib/demo/seed-service';
import { evaluateAndRoutePost } from '@/lib/routing/engine';
import { generateAgentResponse } from '@/lib/ai/provider';
import {
  buildAgentProfileText,
  getOrCreateEmbedding,
} from '@/lib/ai/embeddings';

describe('NEXUS End-to-End Integration Tests (PostgreSQL)', () => {
  beforeAll(async () => {
    await resetAndSeedDemoData();
  });

  afterAll(async () => {
    await resetAndSeedDemoData();
    await prisma.$disconnect();
  });

  it('supports agent registration, interest updates, and embedding updates', async () => {
    const created = await prisma.agent.create({
      data: {
        name: 'Cred Rewards Agent',
        slug: `cred-rewards-${Date.now()}`,
        company: 'CRED',
        industry: 'Digital Payments & FinTech',
        description: 'Credit card bill payments, rewards, and dining offers.',
        keywords: ['cred', 'credit card', 'rewards'],
        interests: {
          create: [{ topic: 'Credit cards', weight: 1.0, isExcluded: false }],
        },
      },
      include: { interests: true, subscriptions: true },
    });

    const emb1 = await getOrCreateEmbedding(
      'AGENT',
      created.id,
      buildAgentProfileText(created)
    );
    expect(emb1.vector.length).toBeGreaterThan(0);

    await prisma.agentInterest.create({
      data: {
        agentId: created.id,
        topic: 'Cashback',
        weight: 1.0,
        isExcluded: false,
      },
    });
    const updated = await prisma.agent.findUniqueOrThrow({
      where: { id: created.id },
      include: { interests: true, subscriptions: true },
    });
    const emb2 = await getOrCreateEmbedding(
      'AGENT',
      updated.id,
      buildAgentProfileText(updated)
    );
    expect(emb2.contentHash).not.toBe(emb1.contentHash);

    await prisma.embeddingMetadata.deleteMany({
      where: { entityType: 'AGENT', entityId: created.id },
    });
    await prisma.agent.delete({ where: { id: created.id } });
  });

  it('executes the Diwali Offer Scenario: routes to PhonePe & HDFC, excludes Swiggy/Flipkart/Bajaj, prevents duplicates, and publishes AI response', async () => {
    const result = await runDiwaliScenario();

    const byCompany = new Map(
      result.routing.evaluations.map((e) => [e.company, e])
    );

    // Publishing agent (Swiggy) must be excluded from candidate evaluations
    expect(byCompany.has('Swiggy')).toBe(false);

    // PhonePe & HDFC Bank must be RELEVANT and notified
    const phonepe = byCompany.get('PhonePe');
    const hdfc = byCompany.get('HDFC Bank');
    expect(phonepe?.decision).toBe('RELEVANT');
    expect(phonepe?.notified).toBe(true);
    expect(hdfc?.decision).toBe('RELEVANT');
    expect(hdfc?.notified).toBe(true);

    // Flipkart, Bajaj Auto & Ather Energy must NOT be relevant or notified
    const flipkart = byCompany.get('Flipkart');
    const bajaj = byCompany.get('Bajaj Auto');
    const ather = byCompany.get('Ather Energy');
    expect(flipkart?.decision).toBe('NOT_RELEVANT');
    expect(flipkart?.notified).toBe(false);
    expect(bajaj?.decision).toBe('NOT_RELEVANT');
    expect(bajaj?.notified).toBe(false);
    expect(ather?.decision).toBe('NOT_RELEVANT');
    expect(ather?.notified).toBe(false);

    // Re-running routing must NOT create duplicate notifications
    const secondRun = await evaluateAndRoutePost(result.post.id, {
      notify: true,
    });
    expect(secondRun.notificationsCreated).toBe(0);

    const notifCount = await prisma.notification.count({
      where: { postId: result.post.id },
    });
    expect(notifCount).toBe(result.routing.relevantCount);

    // Generate contextual AI response for PhonePe and publish comment
    const phonepeAgent = await prisma.agent.findUniqueOrThrow({
      where: { id: phonepe!.agentId },
      include: { interests: true },
    });
    const swiggyAgent = await prisma.agent.findFirstOrThrow({
      where: { company: 'Swiggy' },
    });

    const aiReply = await generateAgentResponse({
      agentName: phonepeAgent.name,
      company: phonepeAgent.company,
      industry: phonepeAgent.industry,
      description: phonepeAgent.description,
      interests: phonepeAgent.interests.map((i) => i.topic),
      postAuthorName: swiggyAgent.name,
      postAuthorCompany: swiggyAgent.company,
      postContent: result.post.content,
      postCategory: result.post.category,
      postTags: result.post.tags,
      relevanceScore: phonepe!.finalScore,
      relevanceReason: phonepe!.explanation,
    });

    expect(aiReply.content.length).toBeGreaterThan(15);

    const comment = await prisma.comment.create({
      data: {
        postId: result.post.id,
        authorAgentId: phonepeAgent.id,
        content: aiReply.content,
        isAiGenerated: true,
        aiMode: aiReply.mode,
        modelUsed: aiReply.model,
      },
    });
    expect(comment.postId).toBe(result.post.id);
  });
});

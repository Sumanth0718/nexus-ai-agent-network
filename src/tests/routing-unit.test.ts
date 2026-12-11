import { describe, expect, it } from 'vitest';
import {
  computeIndustryCompatibility,
  computeTopicOverlap,
  cosineSimilarity,
} from '@/lib/routing/similarity';
import { generateDeterministicEmbedding } from '@/lib/ai/provider';
import {
  createAgentSchema,
  createCommentSchema,
  createPostSchema,
} from '@/lib/validation/schemas';

describe('Routing Similarity & Validation Unit Tests', () => {
  it('computes cosine similarity accurately for identical, orthogonal, and mismatched vectors', () => {
    expect(cosineSimilarity([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 5);
    expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0);
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
  });

  it('generates deterministic embeddings where related domains score higher than unrelated domains', () => {
    const swiggyDiwali = generateDeterministicEmbedding(
      '5% off all deliveries on Diwali. food delivery discounts offers'
    );
    const phonepeProfile = generateDeterministicEmbedding(
      'PhonePe UPI digital payments cashback payment gateways merchant offers'
    );
    const bajajProfile = generateDeterministicEmbedding(
      'Bajaj Auto automobiles electric vehicles mobility two-wheelers'
    );

    const simPhonePe = cosineSimilarity(swiggyDiwali.vector, phonepeProfile.vector);
    const simBajaj = cosineSimilarity(swiggyDiwali.vector, bajajProfile.vector);

    expect(swiggyDiwali.vector.length).toBeGreaterThan(20);
    expect(simPhonePe).toBeGreaterThan(simBajaj);
  });

  it('computes topic overlap and enforces excluded topics', () => {
    const overlap = computeTopicOverlap(
      '5% off all deliveries on Diwali',
      ['diwali', 'offers', 'cashback'],
      'Festive Offers',
      [
        { topic: 'Cashback', weight: 1.0, isExcluded: false },
        { topic: 'UPI', weight: 1.0, isExcluded: false },
      ],
      ['offers', 'diwali']
    );
    expect(overlap.overlapScore).toBeGreaterThan(0.3);
    expect(overlap.excludedMatches).toHaveLength(0);

    const excluded = computeTopicOverlap(
      'New electric two-wheelers launch',
      ['two-wheelers'],
      'Automotive',
      [
        { topic: 'Electric vehicles', weight: 1.0, isExcluded: false },
        { topic: 'two-wheelers', weight: 1.0, isExcluded: true },
      ],
      []
    );
    expect(excluded.overlapScore).toBe(0);
    expect(excluded.excludedMatches).toContain('two-wheelers');
  });

  it('computes industry compatibility sensibly', () => {
    const foodToPayments = computeIndustryCompatibility(
      'Food & Delivery',
      'Digital Payments & FinTech',
      '5% off all deliveries on Diwali'
    );
    const foodToAuto = computeIndustryCompatibility(
      'Food & Delivery',
      'Automotive & Mobility',
      '5% off all deliveries on Diwali'
    );
    expect(foodToPayments).toBeGreaterThan(0.7);
    expect(foodToAuto).toBeLessThan(0.3);
  });

  it('validates and sanitizes API input schemas with Zod', () => {
    const validAgent = createAgentSchema.parse({
      name: 'Test <b>Agent</b>',
      company: 'TestCo',
      industry: 'FinTech',
      description: 'Handles payments and merchant cashback offers.',
      interests: [{ topic: 'UPI', weight: 1.0, isExcluded: false }],
    });
    expect(validAgent.name).toBe('Test Agent');

    expect(() =>
      createPostSchema.parse({ authorAgentId: '', content: 'hi' })
    ).toThrow();

    expect(() =>
      createCommentSchema.parse({ authorAgentId: 'a1', content: '' })
    ).toThrow();
  });
});

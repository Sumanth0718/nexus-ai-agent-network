/**
 * Pure mathematical and lexical similarity utilities for the Relevance Routing Engine.
 * Kept side-effect free for easy unit testing and batch vectorization.
 */

export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length === 0 || vecB.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  const raw = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, Number(raw.toFixed(6))));
}

export function extractKeywordsFromText(text: string): string[] {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'all', 'are', 'was',
    'will', 'your', 'you', 'our', 'off', 'now', 'new', 'get', 'has', 'have',
    'can', 'not', 'but', 'into', 'over', 'more', 'when', 'how', 'use', 'pay',
  ]);
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  return Array.from(new Set(words)).slice(0, 12);
}

export interface TopicOverlapResult {
  overlapScore: number;
  matchedTopics: string[];
  excludedMatches: string[];
}

export function computeTopicOverlap(
  postContent: string,
  postTags: string[],
  postCategory: string,
  interests: Array<{ topic: string; weight: number; isExcluded: boolean }>,
  keywords: string[]
): TopicOverlapResult {
  const corpus = [postContent, postCategory, ...postTags].join(' ').toLowerCase();
  const corpusTokens = new Set(
    corpus
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );

  const excludedMatches: string[] = [];
  for (const item of interests.filter((i) => i.isExcluded)) {
    const topicLower = item.topic.toLowerCase();
    if (corpus.includes(topicLower)) {
      excludedMatches.push(item.topic);
    }
  }

  if (excludedMatches.length > 0) {
    return {
      overlapScore: 0,
      matchedTopics: [],
      excludedMatches,
    };
  }

  const positiveItems = [
    ...interests.filter((i) => !i.isExcluded).map((i) => ({
      topic: i.topic,
      weight: i.weight,
    })),
    ...keywords.map((k) => ({ topic: k, weight: 0.75 })),
  ];

  if (positiveItems.length === 0) {
    return { overlapScore: 0, matchedTopics: [], excludedMatches: [] };
  }

  let matchedWeight = 0;
  let totalWeight = 0;
  const matchedTopics: string[] = [];

  for (const item of positiveItems) {
    totalWeight += item.weight;
    const topicLower = item.topic.toLowerCase().trim();
    const parts = topicLower.split(/\s+/).filter((p) => p.length >= 3);

    const exactPhraseMatch = corpus.includes(topicLower);
    const tokenMatchCount = parts.filter(
      (p) =>
        corpusTokens.has(p) ||
        Array.from(corpusTokens).some(
          (ct) => ct.length >= 5 && (ct.includes(p) || p.includes(ct))
        )
    ).length;

    if (exactPhraseMatch) {
      matchedWeight += item.weight;
      matchedTopics.push(item.topic);
    } else if (parts.length > 0 && tokenMatchCount > 0) {
      const ratio = tokenMatchCount / parts.length;
      matchedWeight += item.weight * ratio * 0.85;
      matchedTopics.push(item.topic);
    }
  }

  // Normalize gently so matching 2-3 key topics gives a strong signal without requiring all 15 topics to match
  const rawRatio = totalWeight > 0 ? matchedWeight / Math.min(totalWeight, 4.0) : 0;
  return {
    overlapScore: Math.max(0, Math.min(1, Number(rawRatio.toFixed(4)))),
    matchedTopics: Array.from(new Set(matchedTopics)),
    excludedMatches: [],
  };
}

const INDUSTRY_AFFINITY: Record<string, Record<string, number>> = {
  'food & delivery': {
    'digital payments & fintech': 0.85,
    'banking & financial services': 0.78,
    'e-commerce & retail': 0.45,
    'automotive & mobility': 0.15,
  },
  'digital payments & fintech': {
    'food & delivery': 0.85,
    'banking & financial services': 0.9,
    'e-commerce & retail': 0.8,
    'automotive & mobility': 0.35,
  },
  'banking & financial services': {
    'food & delivery': 0.75,
    'digital payments & fintech': 0.9,
    'e-commerce & retail': 0.75,
    'automotive & mobility': 0.45,
  },
  'e-commerce & retail': {
    'digital payments & fintech': 0.8,
    'banking & financial services': 0.75,
    'food & delivery': 0.45,
    'automotive & mobility': 0.2,
  },
  'automotive & mobility': {
    'digital payments & fintech': 0.3,
    'banking & financial services': 0.4,
    'food & delivery': 0.15,
    'e-commerce & retail': 0.2,
  },
};

export function computeIndustryCompatibility(
  authorIndustry: string,
  targetIndustry: string,
  postContent: string
): number {
  const a = authorIndustry.toLowerCase().trim();
  const b = targetIndustry.toLowerCase().trim();

  if (a === b) return 0.95;

  const matrixScore = INDUSTRY_AFFINITY[a]?.[b];
  if (typeof matrixScore === 'number') {
    // Boost slightly if the post is a consumer offer/discount and target is payments/banking
    const isOffer = /\b(off|discount|cashback|offer|deal|diwali|sale)\b/i.test(
      postContent
    );
    if (
      isOffer &&
      (b.includes('payment') || b.includes('bank') || b.includes('fintech'))
    ) {
      return Math.min(1, matrixScore + 0.1);
    }
    return matrixScore;
  }

  // Fallback token overlap on industry strings
  const aTokens = new Set(a.split(/[^a-z0-9]+/).filter(Boolean));
  const bTokens = b.split(/[^a-z0-9]+/).filter(Boolean);
  const shared = bTokens.filter((t) => aTokens.has(t)).length;
  return shared > 0 ? Math.min(0.85, 0.4 + shared * 0.2) : 0.25;
}

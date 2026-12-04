import { beforeEach, describe, expect, it } from 'vitest';
import {
  BUILDING_REVIEW_STORAGE, illustrativeBuildingReviews, loadBuildingReviews,
  saveBuildingReviews, sortReviews, summarizeReviews,
} from '@/lib/darna-reviews';

describe('building demo reviews', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  } as Storage;
  beforeEach(() => values.clear());

  it('calculates average, distribution, count and latest date from the disclosed samples', () => {
    const samples = illustrativeBuildingReviews.filter(review => review.buildingId === 'b1');
    expect(summarizeReviews(samples)).toEqual({
      count: 2,
      average: 3.5,
      distribution: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 0 },
      latestDate: '2026-11-28T10:00:00.000Z',
    });
    expect(summarizeReviews([]).average).toBe(0);
  });

  it('sorts reviews by date or rating without mutating the original list', () => {
    const source = illustrativeBuildingReviews.filter(review => review.buildingId === 'b1');
    expect(sortReviews(source, 'newest').map(review => review.id)).toEqual(['sample-b1-b', 'sample-b1-a']);
    expect(sortReviews(source, 'highest').map(review => review.id)).toEqual(['sample-b1-a', 'sample-b1-b']);
    expect(source.map(review => review.id)).toEqual(['sample-b1-a', 'sample-b1-b']);
  });

  it('persists local demo review changes on this browser', () => {
    const next = [...illustrativeBuildingReviews, {
      id: 'review-local-test', buildingId: 'b2', authorId: 'current-demo-user', authorName: 'Anonymous',
      rating: 5, ratings: { cleanliness: 5, maintenance: 5, elevator: 5, quietness: 5, sharedSpaces: 5, security: 5, management: 5, livingExperience: 5 },
      comment: 'A local test review with enough detail to pass validation.', createdAt: '2026-12-01T10:00:00.000Z', source: 'local-demo' as const, votes: {},
    }];
    saveBuildingReviews(next, storage);
    expect(loadBuildingReviews(storage).find(review => review.id === 'review-local-test')?.source).toBe('local-demo');
  });
});

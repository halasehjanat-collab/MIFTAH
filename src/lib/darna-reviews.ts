export const BUILDING_REVIEW_STORAGE = 'darna-building-reviews-v1';
export const REVIEWER_STORAGE = 'darna-demo-reviewer-v1';
export const REVIEW_REPORTS_STORAGE = 'darna-review-reports-v1';
export const PROPERTY_FEEDBACK_STORAGE = 'darna-property-feedback-v1';

export const buildingReviewCategories = [
  { id: 'cleanliness', label: ['نظافة العمارة', 'Building cleanliness', 'ניקיון הבניין'] },
  { id: 'maintenance', label: ['جودة الصيانة', 'Maintenance quality', 'איכות התחזוקה'] },
  { id: 'elevator', label: ['حالة المصعد', 'Elevator condition', 'מצב המעלית'] },
  { id: 'quietness', label: ['الهدوء والضوضاء', 'Noise and quietness', 'רעש ושקט'] },
  { id: 'sharedSpaces', label: ['المساحات المشتركة', 'Shared spaces', 'שטחים משותפים'] },
  { id: 'security', label: ['أمان العمارة', 'Building security', 'אבטחת הבניין'] },
  { id: 'management', label: ['إدارة العمارة', 'Building management', 'ניהול הבניין'] },
  { id: 'livingExperience', label: ['تجربة السكن العامة', 'Overall living experience', 'חוויית המגורים הכללית'] },
] as const;

export type BuildingReviewCategory = (typeof buildingReviewCategories)[number]['id'];
export type ReviewRatings = Record<BuildingReviewCategory, number>;
export type ReviewVote = 'helpful' | 'not-helpful';
export type BuildingReview = {
  id: string;
  buildingId: string;
  authorId: string;
  authorName: string;
  rating: number;
  ratings: ReviewRatings;
  comment: string;
  createdAt: string;
  source: 'illustrative' | 'local-demo';
  votes: Record<string, ReviewVote>;
};
export type ReviewSort = 'newest' | 'oldest' | 'highest' | 'lowest';

export const emptyReviewRatings = (): ReviewRatings => ({
  cleanliness: 0, maintenance: 0, elevator: 0, quietness: 0,
  sharedSpaces: 0, security: 0, management: 0, livingExperience: 0,
});

const demoRatings = (offset = 0): ReviewRatings => ({
  cleanliness: 4 + offset, maintenance: 4, elevator: 3 + offset, quietness: 4,
  sharedSpaces: 4, security: 3 + offset, management: 4, livingExperience: 4,
});

export const illustrativeBuildingReviews: BuildingReview[] = [
  { id: 'sample-b1-a', buildingId: 'b1', authorId: 'illustrative', authorName: 'Resident example A', rating: 4, ratings: demoRatings(), comment: 'Illustrative example: the shared entrance is easy to use. Ask the building manager to confirm current maintenance arrangements.', createdAt: '2026-11-20T10:00:00.000Z', source: 'illustrative', votes: {} },
  { id: 'sample-b1-b', buildingId: 'b1', authorId: 'illustrative', authorName: 'Resident example B', rating: 3, ratings: demoRatings(-1), comment: 'Illustrative example: ask about elevator servicing, building fees, and recent repairs before making a decision.', createdAt: '2026-11-28T10:00:00.000Z', source: 'illustrative', votes: {} },
];

export function loadBuildingReviews(storage?: Storage): BuildingReview[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return illustrativeBuildingReviews;
  try {
    const value = target.getItem(BUILDING_REVIEW_STORAGE);
    if (!value) return illustrativeBuildingReviews;
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.every(isBuildingReview)) return parsed;
  } catch { /* An unavailable or malformed local store falls back to the disclosed examples. */ }
  return illustrativeBuildingReviews;
}

export function saveBuildingReviews(reviews: BuildingReview[], storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try { target?.setItem(BUILDING_REVIEW_STORAGE, JSON.stringify(reviews)); } catch { /* Private browsing may disable storage. */ }
}

export function getDemoReviewerId(storage?: Storage): string {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return 'session-reviewer';
  try {
    let id = target.getItem(REVIEWER_STORAGE);
    if (!id) {
      id = `reviewer-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
      target.setItem(REVIEWER_STORAGE, id);
    }
    return id;
  } catch { return 'session-reviewer'; }
}

export function summarizeReviews(reviews: BuildingReview[]) {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of reviews) distribution[review.rating] = (distribution[review.rating] ?? 0) + 1;
  return {
    count: reviews.length,
    average: reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0,
    distribution,
    latestDate: reviews.reduce<string | null>((latest, review) => !latest || review.createdAt > latest ? review.createdAt : latest, null),
  };
}

export function sortReviews(reviews: BuildingReview[], sort: ReviewSort): BuildingReview[] {
  return [...reviews].sort((a, b) => sort === 'newest' ? b.createdAt.localeCompare(a.createdAt)
    : sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt)
    : sort === 'highest' ? b.rating - a.rating || b.createdAt.localeCompare(a.createdAt)
    : a.rating - b.rating || b.createdAt.localeCompare(a.createdAt));
}

export function isBuildingReview(value: unknown): value is BuildingReview {
  if (!value || typeof value !== 'object') return false;
  const review = value as Partial<BuildingReview>;
  return typeof review.id === 'string' && typeof review.buildingId === 'string'
    && typeof review.authorId === 'string' && typeof review.authorName === 'string'
    && Number.isInteger(review.rating) && review.rating! >= 1 && review.rating! <= 5
    && typeof review.comment === 'string' && typeof review.createdAt === 'string'
    && (review.source === 'illustrative' || review.source === 'local-demo')
    && !!review.ratings && buildingReviewCategories.every(category => Number.isInteger(review.ratings?.[category.id]) && review.ratings?.[category.id]! >= 1 && review.ratings?.[category.id]! <= 5)
    && !!review.votes && typeof review.votes === 'object';
}

export type PropertyFeedback = {
  id: string;
  propertyId: string;
  authorId: string;
  displayName: string;
  ratings: { condition: number; listingAccuracy: number; photoAccuracy: number; locationAccuracy: number };
  comment: string;
  createdAt: string;
};

export function loadPropertyFeedback(storage?: Storage): PropertyFeedback[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    const parsed: unknown = target?.getItem(PROPERTY_FEEDBACK_STORAGE) ? JSON.parse(target.getItem(PROPERTY_FEEDBACK_STORAGE)!) : [];
    return Array.isArray(parsed) ? parsed.filter(value => value && typeof value.id === 'string' && typeof value.propertyId === 'string' && typeof value.comment === 'string') as PropertyFeedback[] : [];
  } catch { return []; }
}

export function savePropertyFeedback(feedback: PropertyFeedback[], storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try { target?.setItem(PROPERTY_FEEDBACK_STORAGE, JSON.stringify(feedback)); } catch { /* Local demo still works for this session. */ }
}

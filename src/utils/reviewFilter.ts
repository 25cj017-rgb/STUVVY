export interface ReviewEvaluationResult {
  approved: boolean;
  reason?: string;
  cleanedReviewText: string;
  insightTags: string[];
}

const POSITIVE_SIGNAL_REGEX =
  /\b(good|great|best|excellent|delicious|tasty|fresh|happy|love|loved|liked|amazing|awesome|satisfying|satisfied|exceeded|perfect|wonderful|super|nice|homemade|home food|home-cooked|home cooked|hygiene|appreciate|appreciated|flavourful|flavorful|enjoyed)\b/i;

const NEGATIVE_CATEGORY_RULES: Array<{
  tag: string;
  reason: string;
  pattern: RegExp;
}> = [
  {
    tag: 'Delivery Speed / Late Timing',
    reason: 'Mentions late delivery or asks for faster delivery',
    pattern:
      /\b(coming late|delivered late|arriving late|too late|very late|be late|getting late|going to college late|reaching late|office late|delay|delayed|not on time|need\s+(?:the\s+)?food\s+fast|deliver\s+fast(?:er)?|too slow|late delivery)\b/i,
  },
  {
    tag: 'Portion / Quantity',
    reason: 'Requests larger portion or complains about quantity',
    pattern:
      /\b(increase\s+(?:the\s+)?quantity|more\s+quantity|less\s+quantity|small\s+portion|quantity\s+is\s+(?:less|low|small)|not\s+enough\s+food|insufficient\s+(?:food|quantity)|too\s+little)\b/i,
  },
  {
    tag: 'Salt / Spice / Taste / Temperature',
    reason: 'Mentions salt, spice, oil, staleness, cold food, or taste issue',
    pattern:
      /\b(no\s+salt|less\s+salt|more\s+salt|too\s+salty|added\s+salt|lack\s+of\s+salt|bland|tasteless|not\s+tasty|no\s+taste|too\s+spicy|very\s+spicy|too\s+oily|more\s+oil|stale|spoiled|bad\s+smell|smelling|cold\s+food|not\s+hot|missing\s+item|forgot\s+to\s+send|spilled|spilt|leaking|leak|under\s*cooked|over\s*cooked|raw\b|hair\s+found|insect)\b/i,
  },
  {
    tag: 'Direct Improvement / Negative Feedback',
    reason: 'Expresses dissatisfaction or asks to improve',
    pattern:
      /\b(can\s+improve|could\s+improve|needs?\s+improvement|need\s+to\s+improve|room\s+for\s+improvement|could\s+be\s+better|should\s+improve|must\s+improve|not\s+satisfied|not\s+happy|not\s+good|not\s+great|not\s+worth|disappoint\w*|worst|pathetic|terrible|horrible|bad\s+experience|bad\s+service|bad\s+food|bad\s+taste|poor\s+quality|below\s+average|just\s+okay|just\s+ok|average\s+taste|complain(?:t|ed)?|issue\s+with|problem\s+with)\b/i,
  },
  {
    tag: 'Mixed Contrast ("Good, but ...")',
    reason: 'Contains mixed positive-but-negative hedge clause',
    pattern:
      /\b(good|nice|ok|okay|tasty|fine|healthy|fresh|delicious)\s*,?\s*(?:but|except|only\s+issue|only\s+problem|however|though)\b/i,
  },
];

const TRAILING_PERSONAL_REQUEST_REGEX =
  /\s*(?:One\s+small\s+request\s+from\s+my\s+side\s+is[\s\S]*)$/i;

/** Split a review into individual sentences and clauses for strict sentence-by-sentence checking. */
function splitReviewClauses(text: string): string[] {
  return (text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Strips harmless personal dietary instructions (e.g. a customer's own doctor/health restriction)
 * from otherwise 100% glowing 5-star praise, and cleans stray multi-dots.
 */
function cleanPositiveDisplayText(rawText: string): { cleaned: string; removedNote?: string } {
  const normalized = (rawText || '')
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\.{4,}|…+/g, '. ')
    .trim();

  const match = TRAILING_PERSONAL_REQUEST_REGEX.exec(normalized);
  if (match) {
    const trimmed = normalized.slice(0, match.index).replace(/[\s.]+$/, '').trim();
    if (trimmed.length >= 25) {
      return {
        cleaned: `${trimmed}.`,
        removedNote: match[0].trim(),
      };
    }
  }

  return { cleaned: normalized.replace(/\s+\./g, '.').trim() };
}

/**
 * Evaluates a customer review strictly sentence-by-sentence so ONLY purely positive 5-star
 * testimonials appear on public Stuvvy surfaces. Any review containing even a single critical,
 * delay, seasoning, portion, or "good, but..." sentence is rejected from public display while
 * extracting operational insights.
 */
export function evaluateTestimonialReview(input: {
  reviewText?: string;
  rating?: number;
}): ReviewEvaluationResult {
  const raw = (input.reviewText || '').trim();
  const numericRating = typeof input.rating === 'number' ? input.rating : 5;
  const insightTags = new Set<string>();

  if (!raw) {
    return {
      approved: false,
      reason: 'Empty review text',
      cleanedReviewText: '',
      insightTags: [],
    };
  }

  const { cleaned, removedNote } = cleanPositiveDisplayText(raw);
  if (removedNote) {
    insightTags.add(`Customer Preference Note: ${removedNote}`);
  }

  // Run negative/critique scan on EVERY sentence & clause of the FULL original review
  const clauses = splitReviewClauses(raw);
  for (const clause of clauses) {
    for (const rule of NEGATIVE_CATEGORY_RULES) {
      if (rule.pattern.test(clause)) {
        insightTags.add(rule.tag);
        return {
          approved: false,
          reason: rule.reason,
          cleanedReviewText: cleaned,
          insightTags: Array.from(insightTags),
        };
      }
    }
  }

  // Also run full-text check in case clauses were separated without punctuation (commas/spaces)
  for (const rule of NEGATIVE_CATEGORY_RULES) {
    if (rule.pattern.test(raw)) {
      insightTags.add(rule.tag);
      return {
        approved: false,
        reason: rule.reason,
        cleanedReviewText: cleaned,
        insightTags: Array.from(insightTags),
      };
    }
  }

  // Require 5-star rating for public best-reviews showcase
  if (numericRating < 5) {
    insightTags.add(`Rating ${numericRating}/5`);
    return {
      approved: false,
      reason: `Rating (${numericRating}/5) is below 5 stars`,
      cleanedReviewText: cleaned,
      insightTags: Array.from(insightTags),
    };
  }

  // Reject ultra-short or vague non-testimonials
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  if (cleaned.length < 15 || wordCount < 4) {
    insightTags.add('Too Short / Non-Descriptive');
    return {
      approved: false,
      reason: 'Review is too short for public display',
      cleanedReviewText: cleaned,
      insightTags: Array.from(insightTags),
    };
  }

  if (!POSITIVE_SIGNAL_REGEX.test(cleaned)) {
    insightTags.add('No Explicit Positive Endorsement');
    return {
      approved: false,
      reason: 'No clear positive endorsement detected',
      cleanedReviewText: cleaned,
      insightTags: Array.from(insightTags),
    };
  }

  return {
    approved: true,
    cleanedReviewText: cleaned,
    insightTags: Array.from(insightTags),
  };
}

export type ProteinGoal = 'wellness' | 'lean_tone' | 'muscle_gain';

export type ProteinDietPreference = 'all' | 'veg';

export interface ProteinFoodSuggestion {
  id: string;
  name: string;
  proteinGrams: number;
  serving: string;
  category: 'salad' | 'home_meal' | 'snack';
  isVeg: boolean;
  imageUrl: string;
  homeRecipeTip: string;
}

export interface DailyProteinPlanResult {
  weightKg: number;
  heightCm: number;
  bmi: number;
  bmiLabel: 'Underweight' | 'Normal' | 'Overweight' | 'Elevated';
  idealWeightMinKg: number;
  idealWeightMaxKg: number;
  referenceWeightUsedKg: number;
  multiplierPerKg: number;
  dailyProteinGrams: number;
  minRangeGrams: number;
  maxRangeGrams: number;
  stuvvyBowlProteinGrams: number;
  remainingForHomeGrams: number;
  recommendedFoods: ProteinFoodSuggestion[];
  sampleHomeCombo: {
    items: ProteinFoodSuggestion[];
    totalGrams: number;
  };
}

export const PROTEIN_HOME_FOODS: ProteinFoodSuggestion[] = [
  {
    id: 'sprouted-moong-kosambari',
    name: 'Sprouted Moong & Pomegranate Kosambari Salad',
    proteinGrams: 14,
    serving: '1 generous bowl (160g)',
    category: 'salad',
    isVeg: true,
    imageUrl: '/bowls/sprouted-moong-kosambari.jpg',
    homeRecipeTip: 'Toss steamed green moong sprouts with grated carrot, cucumber, pomegranate, lemon & mustard tadka.',
  },
  {
    id: 'kala-chana-sundal-salad',
    name: 'Roasted Kala Chana & Peanut Crunch Salad',
    proteinGrams: 16,
    serving: '1 bowl (150g)',
    category: 'salad',
    isVeg: true,
    imageUrl: '/bowls/kala-chana-crunch.jpg',
    homeRecipeTip: 'Boil black chickpeas with turmeric, toss warm with onion, tomato, coriander & 1 tbsp roasted peanuts.',
  },
  {
    id: 'paneer-cucumber-bowl',
    name: 'Spiced Tawa Paneer & Bell Pepper Salad',
    proteinGrams: 20,
    serving: '100g low-fat paneer + veggies',
    category: 'salad',
    isVeg: true,
    imageUrl: '/bowls/paneer-bell-pepper.jpg',
    homeRecipeTip: 'Pan-sear 100g paneer cubes with pepper and jeera; serve over fresh cabbage, tomato & mint dressing.',
  },
  {
    id: 'besan-moong-chilla',
    name: 'Moong Dal Chilla / Pesarattu (2 Crepes)',
    proteinGrams: 17,
    serving: '2 medium crepes + mint chutney',
    category: 'home_meal',
    isVeg: true,
    imageUrl: '/bowls/soya-chilla-protein.jpg',
    homeRecipeTip: 'Blend soaked green moong & ginger into a quick batter; crisp on a tawa with minimal cold-pressed oil.',
  },
  {
    id: 'hung-curd-seed-bowl',
    name: 'Hung Curd + Pumpkin & Peanut Seed Bowl',
    proteinGrams: 15,
    serving: '150g thick curd + 25g seeds/nuts',
    category: 'snack',
    isVeg: true,
    imageUrl: '/dishes/fresh_fruit_bowls.jpg',
    homeRecipeTip: 'Mix thick strained curd with roasted pumpkin seeds, flax, black pepper & cucumber slices.',
  },
  {
    id: 'rajma-corn-lime-salad',
    name: 'Rajma, Sweet Corn & Coriander Lime Salad',
    proteinGrams: 15,
    serving: '1 medium bowl (160g)',
    category: 'salad',
    isVeg: true,
    imageUrl: '/bowls/kala-chana-crunch.jpg',
    homeRecipeTip: 'Combine boiled red kidney beans, steamed corn, finely diced onion & roasted cumin lime dressing.',
  },
  {
    id: 'soya-chunks-tawa-salad',
    name: 'Herbed Soya Chunks & Veggie Protein Bowl',
    proteinGrams: 24,
    serving: '50g dry soya chunks cooked + veggies',
    category: 'home_meal',
    isVeg: true,
    imageUrl: '/bowls/soya-chilla-protein.jpg',
    homeRecipeTip: 'Boil, squeeze & toss soya chunks with garlic, pepper, bell peppers & curd-mint dip.',
  },
  {
    id: 'boiled-egg-pepper-salad',
    name: '3 Boiled Egg Whites + 1 Whole Egg Pepper Salad',
    proteinGrams: 18,
    serving: '4 eggs (1 whole + 3 whites)',
    category: 'salad',
    isVeg: false,
    imageUrl: '/bowls/sprouted-moong-kosambari.jpg',
    homeRecipeTip: 'Slice boiled eggs over chopped cucumber, onion, black pepper, rock salt & lemon juice.',
  },
  {
    id: 'grilled-chicken-millet-salad',
    name: 'Tawa Grilled Chicken & Cucumber Salad',
    proteinGrams: 28,
    serving: '120g chicken breast + crisp veggies',
    category: 'salad',
    isVeg: false,
    imageUrl: '/bowls/paneer-bell-pepper.jpg',
    homeRecipeTip: 'Marinate chicken breast in curd, turmeric & pepper; pan-grill and toss with fresh greens.',
  },
];

const GOAL_MULTIPLIER: Record<ProteinGoal, number> = {
  wellness: 1.0,
  lean_tone: 1.25,
  muscle_gain: 1.6,
};

/**
 * Calculates daily protein needs (grams/day) from weight (kg) and height (cm),
 * adjusting reference weight gently when BMI > 27.5 so recommendations stay realistic,
 * and builds home-friendly salad & meal combinations to hit the full daily goal.
 */
export function calculateDailyProteinPlan(params: {
  weightKg: number;
  heightCm: number;
  goal?: ProteinGoal;
  diet?: ProteinDietPreference;
}): DailyProteinPlanResult {
  const safeWeight = Math.min(200, Math.max(30, Number(params.weightKg) || 65));
  const safeHeight = Math.min(230, Math.max(120, Number(params.heightCm) || 170));
  const goal: ProteinGoal = params.goal || 'wellness';
  const diet: ProteinDietPreference = params.diet || 'all';

  const heightM = safeHeight / 100;
  const bmiRaw = safeWeight / (heightM * heightM);
  const bmi = Math.round(bmiRaw * 10) / 10;

  const bmiLabel: DailyProteinPlanResult['bmiLabel'] =
    bmi < 18.5
      ? 'Underweight'
      : bmi < 25
      ? 'Normal'
      : bmi < 30
      ? 'Overweight'
      : 'Elevated';

  const idealWeightMinKg = Math.round(18.5 * heightM * heightM);
  const idealWeightMaxKg = Math.round(24.9 * heightM * heightM);

  // Use lean-adjusted reference weight when BMI exceeds 27.5 so daily protein stays realistic
  const referenceWeightUsedKg =
    bmiRaw > 27.5
      ? Math.round(idealWeightMaxKg + 0.3 * (safeWeight - idealWeightMaxKg))
      : Math.round(safeWeight);

  const multiplierPerKg = GOAL_MULTIPLIER[goal];
  const dailyProteinGrams = Math.max(45, Math.round(referenceWeightUsedKg * multiplierPerKg));
  const minRangeGrams = Math.max(40, Math.round(dailyProteinGrams * 0.9));
  const maxRangeGrams = Math.round(dailyProteinGrams * 1.1);

  const stuvvyBowlProteinGrams = 35;
  const remainingForHomeGrams = Math.max(15, dailyProteinGrams - stuvvyBowlProteinGrams);

  const pool = PROTEIN_HOME_FOODS.filter((f) => (diet === 'veg' ? f.isVeg : true));

  // Rank home foods closest to covering the remaining gap across 2–3 home servings
  const sortedByFit = [...pool].sort((a, b) => {
    const targetPerHomeServing = remainingForHomeGrams / 2;
    return (
      Math.abs(a.proteinGrams - targetPerHomeServing) -
      Math.abs(b.proteinGrams - targetPerHomeServing)
    );
  });

  // Build an achievable 1-day home combo to pair with 1 Stuvvy Protein Bowl
  const comboItems: ProteinFoodSuggestion[] = [];
  let accumulated = stuvvyBowlProteinGrams;
  for (const item of sortedByFit) {
    if (accumulated >= dailyProteinGrams && comboItems.length >= 2) break;
    comboItems.push(item);
    accumulated += item.proteinGrams;
    if (comboItems.length >= 4) break;
  }

  return {
    weightKg: safeWeight,
    heightCm: safeHeight,
    bmi,
    bmiLabel,
    idealWeightMinKg,
    idealWeightMaxKg,
    referenceWeightUsedKg,
    multiplierPerKg,
    dailyProteinGrams,
    minRangeGrams,
    maxRangeGrams,
    stuvvyBowlProteinGrams,
    remainingForHomeGrams,
    recommendedFoods: pool,
    sampleHomeCombo: {
      items: comboItems,
      totalGrams: accumulated,
    },
  };
}

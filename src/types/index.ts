export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export type CategoryId = 'south' | 'north' | 'healthy';

export type MealTime = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'beverages' | 'specials';

export type BeneficiaryStatus = 'Standard' | 'Subsidized' | 'Needy';

export interface NutritionalInfo {
  calories: number;
  protein: string;
  carbs: string;
  fats: string;
  fiber?: string;
  isGlutenFree?: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  categoryId: CategoryId;
  categoryName: string;
  mealTimes: MealTime[]; // Breakfast, Lunch, Dinner
  days: DayOfWeek[];
  description: string;
  portionSize: string;
  rating: number;
  reviewCount: number;
  prepTime: string;
  standardPrice: number;
  subsidizedPrice: number;
  isSubsidizedEligible: boolean;
  image: string;
  nutritionalInfo: NutritionalInfo;
  tags: string[];
  isPopular?: boolean;
  isVeg: boolean;
  dateStr?: string;
  weekNumber?: number;
}

export interface SubscriptionHistoryEntry {
  plan: string;
  startDate?: string;
  purchaseDate?: string;
  endDate?: string;
  durationDays?: number;
  subscriberType?: string;
  orderStatus?: string;
  paymentAmount?: string;
  paymentStatus?: string;
  requestedMeals?: string[];
  isClosed?: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  mobileNumber: string;
  dob: string;
  isVerified: boolean;
  beneficiaryStatus: BeneficiaryStatus;
  dietaryPreferences: string[];
  allergyInfo: string[];
  address: string;
  addresses?: string[];
  selectedAddress?: string;
  plan?: string;
  currentPlan?: string;
  planDurationDays?: number;
  startDate?: string;
  purchaseDate?: string;
  endDate?: string;
  email?: string;
  locality?: string;
  avatarUrl?: string;
  consecutiveMonths?: number;
  starsEarned?: number;
  paymentStatus?: string;
  paymentAmount?: string;
  orderStatus?: string;
  subscriptionStatus?: string;
  activeTillDisplay?: string;
  requestedMeals?: string[];
  subscriberType?: string;
  previousPlan?: string;
  subscriptionHistory?: SubscriptionHistoryEntry[];
  hasInsulatedLunchBox?: boolean;
  lunchBoxDeposit?: number;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  selectedDays: DayOfWeek[];
  pricingOption: 'standard' | 'subsidized';
}

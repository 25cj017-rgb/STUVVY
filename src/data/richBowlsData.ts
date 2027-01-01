export type RichBowlCategory = 'Pure Veg' | 'High-Protein Egg' | 'Chicken & Egg';

export interface StuvvyRichBowlItem {
  id: string;
  name: string;
  swiggyPrice: number;
  stuvvyProPerBowlPrice: number;
  category: RichBowlCategory;
  isVeg: boolean;
  description: string;
  highlightTag: string;
  image: string;
}

export const STUVVY_RICH_BOWLS: StuvvyRichBowlItem[] = [
  {
    id: 'paneer-bowl',
    name: 'Paneer Bowl',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'Indulge in a wholesome medley of creamy cheese and vibrant vegetables, offering a delightful burst of flavor in every bite.',
    highlightTag: 'Veg Protein • Paneer',
    image: '/images/stuvvy-pro-protein-spread.jpg',
  },
  {
    id: 'chicken-bowl',
    name: 'Chicken Bowl',
    swiggyPrice: 349,
    stuvvyProPerBowlPrice: 237,
    category: 'Chicken & Egg',
    isVeg: false,
    description:
      'Tender, succulent chicken is nestled in a bed of flavorful grains, topped with savory sauces and fresh toppings for a satisfying, hearty meal.',
    highlightTag: 'Best Seller • High Protein',
    image: '/images/stuvvy-pro-chicken-bowl.jpg',
  },
  {
    id: 'vegetables-salad',
    name: 'Vegetables Salad',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'A vibrant medley of fresh, crisp vegetables tossed together for a refreshing and nutritious delight.',
    highlightTag: 'Fresh Fiber • Crisp Greens',
    image: '/dishes/seasonal_poriyal.jpg',
  },
  {
    id: 'fruit-bowl',
    name: 'Fruit Bowl',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'A vibrant medley of fresh, juicy fruits creates a refreshing and nourishing delight that energizes your day.',
    highlightTag: 'Natural Antioxidants',
    image: '/dishes/fresh_fruit_bowls.jpg',
  },
  {
    id: 'soya-egg-salad',
    name: 'Soya + Egg Salad',
    swiggyPrice: 349,
    stuvvyProPerBowlPrice: 237,
    category: 'High-Protein Egg',
    isVeg: false,
    description:
      'A nutritious medley that combines creamy textures and wholesome flavors for a satisfying bowl.',
    highlightTag: 'Dual Protein • Soya & Egg',
    image: '/images/stuvvy-pro-protein-spread.jpg',
  },
  {
    id: 'chicken-egg-salad',
    name: 'Chicken + Egg Salad',
    swiggyPrice: 349,
    stuvvyProPerBowlPrice: 237,
    category: 'Chicken & Egg',
    isVeg: false,
    description:
      'Savor a delightful blend of tender chicken and creamy egg, perfectly balanced for a nourishing bowl that is both satisfying and refreshing.',
    highlightTag: 'Athlete Fuel • Chicken & Egg',
    image: '/images/stuvvy-pro-chicken-bowl.jpg',
  },
  {
    id: 'paneer-egg-salad',
    name: 'Paneer + Egg Salad',
    swiggyPrice: 349,
    stuvvyProPerBowlPrice: 237,
    category: 'High-Protein Egg',
    isVeg: false,
    description:
      'A delightful mix of creamy and protein-rich textures, this wholesome bowl is a nourishing treat for any meal.',
    highlightTag: 'Paneer & Egg Power',
    image: '/images/stuvvy-pro-protein-spread.jpg',
  },
  {
    id: 'sprout-mixed-bowl',
    name: 'Sprout Mixed Bowl',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'Enjoy a wholesome medley of vibrant, crunchy sprouts and fresh vegetables, harmoniously combined for a nourishing delight.',
    highlightTag: 'Living Enzymes • Sprouts',
    image: '/dishes/morning_fruit_bowl.jpg',
  },
  {
    id: 'channa-bowl',
    name: 'Channa Bowl',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'Savor a vibrant medley of wholesome ingredients, creating a nourishing and satisfying bowl that is both hearty and refreshing.',
    highlightTag: 'Plant Protein • Chickpeas',
    image: '/dishes/keerai_kootu_poriyal.jpg',
  },
  {
    id: 'peanut-corn-mixed-bowl',
    name: 'Peanut + Corn Mixed Bowl',
    swiggyPrice: 249,
    stuvvyProPerBowlPrice: 237,
    category: 'Pure Veg',
    isVeg: true,
    description:
      'A delightful blend of nutty flavors and sweet corn, creating a wholesome and satisfying bowl that nourishes the body and delights the palate.',
    highlightTag: 'Clean Carbs & Healthy Fats',
    image: '/dishes/kuzhi_paniyaram_corn.jpg',
  },
  {
    id: 'palak-egg-salad',
    name: 'Palak Egg Salad',
    swiggyPrice: 349,
    stuvvyProPerBowlPrice: 237,
    category: 'High-Protein Egg',
    isVeg: false,
    description:
      'A vibrant mix of creamy egg and fresh greens, creating a deliciously satisfying and nutritious bowl.',
    highlightTag: 'Iron & Clean Protein',
    image: '/dishes/chapathi_egg_gravy.jpg',
  },
];

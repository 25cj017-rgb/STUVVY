/**
 * Maps Stuvvy dish titles, variety names, and menu categories to curated local
 * color photography and compact looping MP4 kitchen reels in /public.
 */

export function resolveDishImage(dishName: string, categoryId?: string): string {
  const lower = (dishName || '').toLowerCase();
  const isComboMeal = lower.includes('+');

  // Standalone orchard fruit bowls & cut fruit portions (do not override multi-dish "+" thali/tiffin combos)
  if (!isComboMeal) {
    if (lower.includes('nendram') || lower.includes('banana')) {
      return '/dishes/nendram_pomegranate_fruits.jpg';
    }
    if (lower.includes('guava') || lower.includes('papaya')) {
      return '/dishes/nendram_pomegranate_fruits.jpg';
    }
    if (/\bapple\b/.test(lower) || lower.includes('orange') || lower.includes('citrus')) {
      return '/dishes/morning_fruit_bowl.jpg';
    }
    if (lower.includes('pomegranate') || lower.includes('fruit')) {
      return '/dishes/fresh_fruit_bowls.jpg';
    }
  }

  // Beverages, buttermilk, payasam & coffee
  if (lower.includes('coffee')) {
    return '/dishes/filter_coffee.jpg';
  }
  if (lower.includes('buttermilk') || lower.includes('mor') || lower.includes('payasam') || lower.includes('elaneer')) {
    return '/dishes/mor_buttermilk_payasam.jpg';
  }
  if (lower.includes('coconut milk') || lower.includes('thengai paal') || lower.includes('rasam') || lower.includes('beverage')) {
    return '/dishes/fresh_healthy_beverages.jpg';
  }

  // Protein bowls & pure veg salads
  if (lower.includes('paneer')) {
    return '/bowls/paneer-bell-pepper.jpg';
  }
  if (lower.includes('moong') || lower.includes('kosambari') || lower.includes('sprout')) {
    return '/bowls/sprouted-moong-kosambari.jpg';
  }
  if (lower.includes('chana') || lower.includes('chickpea') || lower.includes('sundal')) {
    return '/bowls/kala-chana-crunch.jpg';
  }
  if (lower.includes('soya') || lower.includes('protein')) {
    return '/bowls/soya-chilla-protein.jpg';
  }

  // Sunday Non-Veg feast
  if (lower.includes('biryani') || lower.includes('kuska') || lower.includes('mutton') || lower.includes('chicken') || lower.includes('sukka')) {
    return '/dishes/sunday_nonveg_feast.jpg';
  }

  // Millets & breakfast staples
  if (lower.includes('koozh') || lower.includes('kali')) {
    return '/dishes/kambu_koozh_ragi_kali.jpg';
  }
  if (lower.includes('paniyaram') || lower.includes('steamed corn')) {
    return '/dishes/kuzhi_paniyaram_corn.jpg';
  }
  if (lower.includes('idiyappam') || lower.includes('sevai') || lower.includes('pittu') || lower.includes('steamed veggie')) {
    return '/dishes/steamed_idiyappam_pittu.jpg';
  }
  if (lower.includes('idli')) {
    return '/dishes/steamed_idli.jpg';
  }
  if (lower.includes('pongal')) {
    return '/dishes/ven_pongal.jpg';
  }
  if (lower.includes('upma')) {
    return '/dishes/rava_upma.jpg';
  }
  if (lower.includes('poori')) {
    return '/dishes/poori_masala.jpg';
  }
  if (lower.includes('vada')) {
    return '/dishes/medu_vada.jpg';
  }
  if (lower.includes('dosa') || lower.includes('adai') || lower.includes('uthappam')) {
    return '/dishes/masala_dosa.jpg';
  }
  if (lower.includes('chapathi') || lower.includes('roti') || lower.includes('kurma') || lower.includes('kuruma')) {
    return '/dishes/ragi_roti_chapathi.jpg';
  }

  // Heritage & variety rice
  if (
    lower.includes('kavuni') ||
    lower.includes('mapillai') ||
    lower.includes('kichili') ||
    lower.includes('seeraga') ||
    lower.includes('matta') ||
    lower.includes('ponni') ||
    lower.includes('arisi paruppu')
  ) {
    return '/dishes/kavuni_red_rice.jpg';
  }
  if (
    lower.includes('lemon') ||
    lower.includes('carrot rice') ||
    lower.includes('tomato rice') ||
    lower.includes('pudina') ||
    lower.includes('pulao') ||
    lower.includes('millet rice')
  ) {
    return '/dishes/millet_variety_rice.jpg';
  }

  // Kolambu, Keerai & Poriyal
  if (lower.includes('keerai') || lower.includes('kootu') || lower.includes('kadayal') || lower.includes('kadaisal') || lower.includes('masiyal')) {
    return '/dishes/keerai_kootu_poriyal.jpg';
  }
  if (lower.includes('kolambu') || lower.includes('kuzhambu') || lower.includes('sambar') || lower.includes('gothsu')) {
    return '/dishes/traditional_kolambu.jpg';
  }
  if (lower.includes('poriyal') || lower.includes('avial')) {
    return '/dishes/seasonal_poriyal.jpg';
  }
  if (lower.includes('thali') || lower.includes('rice')) {
    return '/dishes/south_thali.jpg';
  }

  // Fallback by Kitchen Category ID
  switch (categoryId) {
    case 'rice':
      return '/dishes/kavuni_red_rice.jpg';
    case 'breakfast':
      return '/dishes/steamed_idli.jpg';
    case 'kolambu':
      return '/dishes/traditional_kolambu.jpg';
    case 'poriyal':
      return '/dishes/keerai_kootu_poriyal.jpg';
    case 'meals':
      return '/dishes/south_thali.jpg';
    case 'steamed':
      return '/dishes/steamed_idiyappam_pittu.jpg';
    case 'beverages':
      return '/dishes/mor_buttermilk_payasam.jpg';
    case 'fruits':
      return '/dishes/nendram_pomegranate_fruits.jpg';
    default:
      return '/dishes/south_thali.jpg';
  }
}

export function resolveCategoryVideo(categoryId: string): string {
  switch (categoryId) {
    case 'rice':
    case 'meals':
      return '/videos/heritage-rice-meals.mp4';
    case 'breakfast':
    case 'steamed':
      return '/videos/morning-tiffin-steamed.mp4';
    case 'kolambu':
    case 'poriyal':
      return '/videos/kolambu-poriyal-kitchen.mp4';
    case 'beverages':
    case 'fruits':
      return '/videos/fresh-fruits-beverages.mp4';
    default:
      return '/videos/heritage-rice-meals.mp4';
  }
}

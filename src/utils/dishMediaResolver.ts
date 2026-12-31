/**
 * Maps Stuvvy dish titles, variety names, and menu categories to curated local
 * color photography and compact looping MP4 kitchen reels in /public.
 * Always prioritizes the primary dish before side accompaniments (+ Rasam, + Buttermilk, + Fruit)
 * so Lunch Thalis and Dinners never falsely render a beverage glass or fruit slice.
 */

export function resolveDishImage(dishName: string, categoryId?: string): string {
  const lower = (dishName || '').toLowerCase().trim();
  const isComboMeal = lower.includes('+');
  const parts = lower.split('+').map((p) => p.trim()).filter(Boolean);
  const primary = parts[0] || lower;

  // 1. Standalone fruit bowls & beverage items (only when NOT a multi-item meal combo)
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
    if (lower.includes('coffee')) {
      return '/dishes/filter_coffee.jpg';
    }
    if (lower.includes('buttermilk') || lower.includes('neer mor') || lower.includes('mor)') || lower.includes('payasam') || lower.includes('elaneer')) {
      return '/dishes/mor_buttermilk_payasam.jpg';
    }
    if (lower.includes('coconut milk') || lower.includes('thengai paal') || lower.includes('rasam') || lower.includes('beverage')) {
      return '/dishes/fresh_healthy_beverages.jpg';
    }
  }

  // 2. Sunday / Non-Veg special feast or Egg Gravy Dinner
  if (lower.includes('biryani') || lower.includes('kuska') || lower.includes('mutton') || lower.includes('chicken') || lower.includes('sukka')) {
    return '/dishes/sunday_nonveg_feast.jpg';
  }
  if ((primary.includes('chapathi') || primary.includes('roti')) && lower.includes('egg')) {
    return '/dishes/chapathi_egg_gravy.jpg';
  }

  // 3. Match PRIMARY dish (item before first '+') accurately
  if (primary.includes('kambu dosa') || primary.includes('ragi dosa') || (primary.includes('egg salad') && lower.includes('ragi dosa'))) {
    return '/dishes/kambu_ragi_dosa_chutney.jpg';
  }
  if (primary.includes('dosa') || primary.includes('adai') || primary.includes('uthappam')) {
    return '/dishes/masala_dosa.jpg';
  }
  if (primary.includes('koozh') || primary.includes('kali')) {
    return '/dishes/kambu_koozh_ragi_kali.jpg';
  }
  if (primary.includes('paniyaram')) {
    return '/dishes/kuzhi_paniyaram_corn.jpg';
  }
  if (primary.includes('idiyappam') || primary.includes('sevai') || primary.includes('pittu')) {
    return '/dishes/steamed_idiyappam_pittu.jpg';
  }
  if (primary.includes('idli')) {
    return '/dishes/steamed_idli.jpg';
  }
  if (primary.includes('pongal')) {
    return '/dishes/ven_pongal.jpg';
  }
  if (primary.includes('upma')) {
    return '/dishes/rava_upma.jpg';
  }
  if (primary.includes('poori')) {
    return '/dishes/poori_masala.jpg';
  }
  if (primary.includes('vada')) {
    return '/dishes/medu_vada.jpg';
  }
  if (primary.includes('chapathi') || primary.includes('roti')) {
    return '/dishes/ragi_roti_chapathi.jpg';
  }

  // 4. Heritage & Variety Rice Thalis (differentiate days cleanly across Tue/Wed/Mon/Thu/Fri/Sat)
  if (primary.includes('kavuni')) {
    return '/dishes/kavuni_red_rice.jpg';
  }
  if (primary.includes('mapillai') || primary.includes('brown rice') || primary.includes('matta')) {
    return '/dishes/south_thali.jpg';
  }
  if (primary.includes('kichili') || primary.includes('arisi paruppu')) {
    return '/dishes/kongu_sambar_thali.jpg';
  }
  if (
    primary.includes('lemon') ||
    primary.includes('carrot rice') ||
    primary.includes('tomato rice') ||
    primary.includes('pudina') ||
    primary.includes('pulao') ||
    primary.includes('millet rice')
  ) {
    return '/dishes/millet_variety_rice.jpg';
  }

  // Generic "Rice + <Curry> + <Poriyal>..." thalis -> resolve by main curry/kootu in secondary parts
  if (primary === 'rice' || primary.includes('ponni rice') || primary.includes('steamed rice') || primary.includes('sadam')) {
    const curries = parts.slice(1, 3).join(' ');
    if (curries.includes('murungai') || curries.includes('beetroot')) {
      return '/dishes/seasonal_poriyal.jpg';
    }
    if (curries.includes('kara kuzhambu') || curries.includes('vathal') || curries.includes('mor kolambu') || curries.includes('kolambu') || curries.includes('kuzhambu')) {
      return '/dishes/traditional_kolambu.jpg';
    }
    if (curries.includes('keerai') || curries.includes('kootu') || curries.includes('masiyal') || curries.includes('kadayal')) {
      return '/dishes/keerai_kootu_poriyal.jpg';
    }
    if (curries.includes('poriyal') || curries.includes('avial')) {
      return '/dishes/seasonal_poriyal.jpg';
    }
    if (curries.includes('sambar')) {
      return '/dishes/kongu_sambar_thali.jpg';
    }
    return '/dishes/south_thali.jpg';
  }

  // 5. Protein bowls & standalone sides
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

  // 6. Fallback matches for standalone non-primary dishes
  if (lower.includes('keerai') || lower.includes('kootu') || lower.includes('kadayal') || lower.includes('kadaisal') || lower.includes('masiyal')) {
    return '/dishes/keerai_kootu_poriyal.jpg';
  }
  if (lower.includes('kolambu') || lower.includes('kuzhambu') || lower.includes('sambar') || lower.includes('gothsu')) {
    return '/dishes/traditional_kolambu.jpg';
  }
  if (lower.includes('poriyal') || lower.includes('avial')) {
    return '/dishes/seasonal_poriyal.jpg';
  }
  if (lower.includes('steamed corn') || lower.includes('steamed veggie')) {
    return '/dishes/kuzhi_paniyaram_corn.jpg';
  }
  if (lower.includes('kurma') || lower.includes('kuruma')) {
    return '/dishes/ragi_roti_chapathi.jpg';
  }
  if (lower.includes('thali') || lower.includes('rice')) {
    return '/dishes/south_thali.jpg';
  }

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

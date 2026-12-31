/**
 * Daily Tamil Thirukkural, Warm Welcome Quote & Indian/Worldwide Festival Wishes Engine.
 * Rotates automatically every day in IST (Asia/Kolkata) without needing manual updates.
 */

export interface ThirukkuralEntry {
  number: number;
  athikaram: string;
  line1: string;
  line2: string;
  tamilMeaning: string;
  welcomeNote: string;
}

export interface ManifestWishEntry {
  wishEn: string;
  wishTa: string;
}

export const DAILY_MANIFEST_WISHES: ManifestWishEntry[] = [
  {
    wishEn: 'At 11:11, Stuvvy wishes you peace, good health, and a day filled with homemade warmth.',
    wishTa: 'நலமும் மகிழ்ச்சியும் நிறைந்த நாளாக இன்று அமைய ஸ்டவ்வியின் மனமார்ந்த 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'Stuvvy wishes you a calm mind, joyful steps, and bright wins in everything you do today at 11:11.',
    wishTa: 'இன்று நீங்கள் தொடங்கும் ஒவ்வொரு முயற்சியிலும் வெற்றி பெற ஸ்டவ்வியின் அன்பான 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'With a warm 11:11 wish from Stuvvy: may your dining table stay full, your heart stay happy, and every meal nourish you.',
    wishTa: 'உங்கள் இல்லத்தில் அன்பும் ஆரோக்கியமும் என்றும் பொங்க ஸ்டவ்வியின் இனிய 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'At 11:11, Team Stuvvy wishes you clear focus, fresh energy, and wholesome moments all through the day.',
    wishTa: 'புத்துணர்ச்சியும் தெளிவும் நிறைந்த நன்னாளாக இன்று மலர ஸ்டவ்வியின் 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'Stuvvy sends you a heartfelt 11:11 wish today: may kindness, strength, and comfort surround you and your family.',
    wishTa: 'உங்கள் குடும்பத்தில் நலமும் வளமும் என்றும் நிலைத்திருக்க ஸ்டவ்வியின் 11:11 நல்வாழ்த்துகள்.',
  },
  {
    wishEn: 'Today at 11:11, Stuvvy wishes that every patient effort you put in grows into happiness and success.',
    wishTa: 'பொறுமையோடு செய்யும் உங்கள் நற்செயல்கள் அனைத்தும் சிறக்க ஸ்டவ்வியின் 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'From our Coimbatore kitchen to you at 11:11, Stuvvy wishes you nourishing food and a peaceful day ahead.',
    wishTa: 'நலமான உணவும் நிம்மதியான மனமும் உங்களுக்குத் துணை நிற்க ஸ்டவ்வியின் அன்பான 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'At 11:11, Stuvvy wishes good news, cheerful conversations, and happy moments on their way to your home.',
    wishTa: 'இனிய செய்திகளும் மகிழ்ச்சியான தருணங்களும் உங்கள் இல்லம் தேடி வர ஸ்டவ்வியின் 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'Stuvvy wishes you balance, gratitude, and steady health at 11:11 so today feels truly fulfilling.',
    wishTa: 'நல்லிணக்கமும் நல்வாழ்வும் உங்கள் இல்லத்தில் செழிக்க ஸ்டவ்வியின் மனமார்ந்த 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'At 11:11, Stuvvy wishes new doors of happiness and opportunity to open gently for you today.',
    wishTa: 'நல்வாய்ப்புகள் அனைத்தும் உங்கள் வாசல் தேடி வர ஸ்டவ்வியின் இனிய 11:11 வாழ்த்துகள்.',
  },
  {
    wishEn: 'Stuvvy wishes you purposeful work today and peaceful, home-cooked comfort by evening at 11:11.',
    wishTa: 'உழைப்பிற்கு உயரிய பலனும் மனதிற்கு நிறைந்த அமைதியும் கிடைக்க ஸ்டவ்வியின் 11:11 வாழ்த்துகள்.',
  },
];

export type FestivalTheme =
  | 'christmas'
  | 'newyear'
  | 'pongal'
  | 'diwali'
  | 'national'
  | 'holi'
  | 'traditional';

export interface FestivalWish {
  titleEn: string;
  titleTa: string;
  wishEn: string;
  wishTa: string;
  badge: 'Indian Festival' | 'Tamil Heritage' | 'Global Celebration' | 'Stuvvy Milestone';
  theme: FestivalTheme;
}

export const DAILY_THIRUKKURAL_LIST: ThirukkuralEntry[] = [
  {
    number: 942,
    athikaram: 'மருந்து (Food & Well-Being)',
    line1: 'மருந்தென வேண்டாவாம் யாக்கைக்கு அருந்தியது',
    line2: 'அற்றது போற்றி உணின்.',
    tamilMeaning:
      'முன்பு உண்ட உணவு செரித்ததை அறிந்து, அளவோடு நல்ல உணவை உண்டால், உடலுக்கு மருந்து என ஒன்று தனியே தேவையில்லை.',
    welcomeNote: 'நல்வரவு! நலமான இல்லத்து உணவுடன் இனிய நாள் தொடங்கட்டும்.',
  },
  {
    number: 944,
    athikaram: 'மருந்து (Food & Well-Being)',
    line1: 'அற்றால் அறவறிந்து உண்க அஃதுடம்பு',
    line2: 'பெற்றான் நெடிதுய்க்கும் ஆறு.',
    tamilMeaning:
      'முன் உண்ட உணவு நன்கு செரித்த பிறகு, பசியின் அளவறிந்து சத்தான உணவை உண்பதே உடலை நீண்ட நாள் நலமாக வாழவைக்கும் வழியாகும்.',
    welcomeNote: 'இனிய வரவேற்பு! அன்புடன் சமைத்த ஆரோக்கிய உணவு உங்களுக்காக.',
  },
  {
    number: 81,
    athikaram: 'விருந்தோம்பல் (Hospitality)',
    line1: 'இருந்தோம்பி இல்வாழ்வ தெல்லாம் விருந்தோம்பி',
    line2: 'வேளாண்மை செய்தற் பொருட்டு.',
    tamilMeaning:
      'இல்லறம் நடத்திப் பொருள் ஈட்டுவதெல்லாம், வீட்டிற்கு வரும் விருந்தினரை அன்போடு உபசரித்து நன்மை செய்வதற்காகவே ஆகும்.',
    welcomeNote: 'வாழ்க வளமுடன்! விருந்தோம்பும் தமிழ் மரபின் சுவை ஸ்டவ்வியில்.',
  },
  {
    number: 86,
    athikaram: 'விருந்தோம்பல் (Hospitality)',
    line1: 'செல்விருந்து ஓம்பி வருவிருந்து பார்த்திருப்பான்',
    line2: 'நல்விருந்து வானத் தவர்க்கு.',
    tamilMeaning:
      'வந்த விருந்தினரை அன்போடு உபசரித்து அனுப்பிவிட்டு, மேலும் வரும் விருந்தினரை எதிர்பார்த்து நிற்பவன் வானுலகத்தவர்க்கும் இனிய விருந்தினனாவான்.',
    welcomeNote: 'நல்வரவு! ஒவ்வொரு வேளை உணவையும் அன்போடு பரிமாறுகிறோம்.',
  },
  {
    number: 92,
    athikaram: 'இனியவை கூறல் (Warmth & Kindness)',
    line1: 'அகனமர்ந்து ஈதலின் நன்றே முகனமர்ந்து',
    line2: 'இன்சொலன் ஆகப் பெறின்.',
    tamilMeaning:
      'மனம் மகிழ்ந்து பொருள் கொடுப்பதைவிட, முகம் மலர்ந்து இனிய சொற்களைப் பேசி வரவேற்பதே மேலான பண்பாகும்.',
    welcomeNote: 'இன்முகத்துடன் வரவேற்கிறோம், உங்கள் நலம் எங்கள் மகிழ்ச்சி.',
  },
  {
    number: 78,
    athikaram: 'அன்புடைமை (Loving Care)',
    line1: 'அன்பகத் தில்லா உயிர்வாழ்க்கை வன்பாற்கண்',
    line2: 'வற்றல் மரம் தளிர்த் தற்று.',
    tamilMeaning:
      'உள்ளத்தில் அன்பு இல்லாதவரின் வாழ்க்கை, பாலைவனத்தில் வாடிப் போன மரம் தளிர்க்க முயல்வது போலப் பயனற்றதாகும்.',
    welcomeNote: 'அன்பும் அக்கறையும் நிறைந்த இல்லத்துச் சமையலுக்கு நல்வரவு.',
  },
  {
    number: 945,
    athikaram: 'மருந்து (Food & Well-Being)',
    line1: 'மாறுபாடு இல்லாத உண்டி மறுத்துண்ணின்',
    line2: 'ஊறுபாடு இல்லை உயிர்க்கு.',
    tamilMeaning:
      'உடலுக்கு ஒத்துப்போகும் நல்ல உணவை அளவறிந்து உண்டு வந்தால், உயிருக்கும் உடலுக்கும் எவ்விதத் துன்பமும் நேராது.',
    welcomeNote: 'சத்தான பாரம்பரிய உணவு உங்கள் அன்றாட வாழ்வில் நலம் சேர்க்கட்டும்.',
  },
  {
    number: 946,
    athikaram: 'மருந்து (Food & Well-Being)',
    line1: 'இழிவறிந்து உண்பான்கண் இன்பம்போல் நிற்கும்',
    line2: 'கழிபேர் இரையான்கண் நோய்.',
    tamilMeaning:
      'பசியின் அளவு அறிந்து உண்பவனிடம் இன்பம் நிலைத்திருப்பது போல, அளவின்றி உண்பவனிடம் நோய்கள் குடியேறும்.',
    welcomeNote: 'சீரான உணவுப் பழக்கமே ஆரோக்கியமான வாழ்வின் அடிப்படை.',
  },
  {
    number: 131,
    athikaram: 'ஒழுக்கமுடைமை (Good Living)',
    line1: 'ஒழுக்கம் விழுப்பம் தரலான் ஒழுக்கம்',
    line2: 'உயிரினும் ஓம்பப் படும்.',
    tamilMeaning:
      'நல்ல ஒழுக்கம் மனிதனுக்குச் சிறப்பையும் உயர்வையும் தருவதால், அதனை உயிரைவிட மேலாகப் போற்றிப் பாதுகாக்க வேண்டும்.',
    welcomeNote: 'நல்வழியும் நலமான உணவும் இணையும் இனிய காலை வணக்கம்.',
  },
  {
    number: 391,
    athikaram: 'கல்வி (Wisdom)',
    line1: 'கற்க கசடறக் கற்பவை கற்றபின்',
    line2: 'நிற்க அதற்குத் தக.',
    tamilMeaning:
      'கற்க வேண்டிய நல்ல நூல்களைக் குற்றமறக் கற்று, கற்ற நெறிப்படி வாழ்க்கையில் ஒழுகி வாழ வேண்டும்.',
    welcomeNote: 'அறிவும் ஆரோக்கியமும் வளரும் இனிய நாளாக அமைய வாழ்த்துகள்.',
  },
  {
    number: 95,
    athikaram: 'இனியவை கூறல் (Warmth & Kindness)',
    line1: 'பணிவுடையன் இன்சொலன் ஆதல் ஒருவற்கு',
    line2: 'அணியல்ல மற்றுப் பிற.',
    tamilMeaning:
      'அடக்கமும் பணிவும் இனிய சொல்லும் உடையவராய் இருப்பதே ஒருவருக்குச் சிறந்த அணிகலனாகும்; மற்ற அணிகலன்கள் அல்ல.',
    welcomeNote: 'பணிவான சேவையும் பாரம்பரிய சுவையும் உங்களுக்காக.',
  },
  {
    number: 591,
    athikaram: 'ஊக்கமுடைமை (Positive Spirit)',
    line1: 'உடையர் எனப்படுவது ஊக்கம் அஃதில்லார்',
    line2: 'உடையது உடையரோ மற்று.',
    tamilMeaning:
      'ஒருவருக்கு உண்மையான செல்வம் எனப்படுவது மன ஊக்கமே; அந்த ஊக்கம் இல்லாதவர் வேறு எதைப் பெற்றிருந்தாலும் பயனில்லை.',
    welcomeNote: 'புத்துணர்ச்சியுடன் செயல்பட சத்தான இல்லத்து உணவு எப்போதும் துணை நிற்கும்.',
  },
  {
    number: 611,
    athikaram: 'ஆள்வினையுடைமை (Perseverance)',
    line1: 'அருமை உடைத்தென்று அசாவாமை வேண்டும்',
    line2: 'பெருமை முயற்சி தரும்.',
    tamilMeaning:
      'எந்தவொரு செயலும் கடினமானது என்று தளர்ந்துவிடாமல் முயற்சி செய்தால், அந்த முயற்சியே பெரிய வெற்றியையும் பெருமையையும் தரும்.',
    welcomeNote: 'உங்கள் அன்றாட உழைப்புக்கு ஊட்டமளிக்கும் அன்பான சமையல்.',
  },
  {
    number: 1,
    athikaram: 'கடவுள் வாழ்த்து (Invocation)',
    line1: 'அகர முதல எழுத்தெல்லாம் ஆதி',
    line2: 'பகவன் முதற்றே உலகு.',
    tamilMeaning:
      'எழுத்துக்கள் எல்லாம் அகரத்தை அடிப்படையாகக் கொண்டிருப்பது போல, இவ்வுலகம் இறைவனை அடிப்படையாகக் கொண்டதாகும்.',
    welcomeNote: 'நல்வரவு! இறை அருளுடன் இனிய நாளும் நலமான வாழ்வும் மலரட்டும்.',
  },
  {
    number: 1031,
    athikaram: 'உழவு (Agriculture & Harvest)',
    line1: 'சுழன்றும்ஏர்ப் பின்னது உலகம் அதனால்',
    line2: 'உழந்தும் உழவே தலை.',
    tamilMeaning:
      'உலகம் பல தொழில்களில் சுழன்றாலும் ஏர் உழும் விவசாயத்தின் பின்னாலேயே இயங்குகிறது; ஆதலால் உழவுத் தொழிலே தலைசிறந்தது.',
    welcomeNote: 'உழவர்களின் உழைப்பைப் போற்றும் பாரம்பரிய அரிசி மற்றும் சிறுதானிய உணவுகள்.',
  },
];

// Recurring Month-Day (MM-DD) Indian, Tamil Heritage & Global Holidays/Observances
const RECURRING_MONTH_DAY_FESTIVALS: Record<string, FestivalWish> = {
  '01-01': {
    titleEn: 'Happy New Year!',
    titleTa: 'ஆங்கிலப் புத்தாண்டு நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing you a healthy, joyful, and nourishing year ahead from Stuvvy.',
    wishTa: 'புதிய ஆண்டு உங்கள் குடும்பத்திற்கு நலமும் வளமும் மகிழ்ச்சியும் தர வாழ்த்துகிறோம்.',
    badge: 'Global Celebration',
    theme: 'newyear',
  },
  '01-14': {
    titleEn: 'Happy Bhogi Thirunal!',
    titleTa: 'போகிப் பண்டிகை நல்வாழ்த்துக்கள்!',
    wishEn: 'Celebrate fresh beginnings, warmth, and traditional harvest flavours.',
    wishTa: 'பழையன கழிதலும் புதியன புகுதலும் என இனிய போகி வாழ்த்துக்கள்!',
    badge: 'Tamil Heritage',
    theme: 'pongal',
  },
  '01-15': {
    titleEn: 'Happy Thai Pongal!',
    titleTa: 'இனிய தைப் பொங்கல் நல்வாழ்த்துக்கள்!',
    wishEn: 'Pongalo Pongal! May abundance, harvest joy, and good health fill your home.',
    wishTa: 'தை பிறந்தால் வழி பிறக்கும்! பொங்கலோ பொங்கல்! இனிய தைப் பொங்கல் நல்வாழ்த்துக்கள்.',
    badge: 'Tamil Heritage',
    theme: 'pongal',
  },
  '01-16': {
    titleEn: 'Mattu Pongal & Thiruvalluvar Day!',
    titleTa: 'மாட்டுப் பொங்கல் & திருவள்ளுவர் தின வாழ்த்துக்கள்!',
    wishEn: 'Honouring sacred cattle, farmers, and Saint Thiruvalluvar’s timeless gratitude.',
    wishTa: 'பசுக்களுக்கும் உழவர்களுக்கும் அய்யன் திருவள்ளுவருக்கும் நன்றியுடன் மாட்டுப் பொங்கல் வாழ்த்துக்கள்!',
    badge: 'Tamil Heritage',
    theme: 'pongal',
  },
  '01-26': {
    titleEn: 'Happy Republic Day of India!',
    titleTa: 'குடியரசு தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Saluting India’s unity, heritage, and constitution on 26 January.',
    wishTa: 'இந்தியக் குடியரசுத் திருநாள் நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'national',
  },
  '03-08': {
    titleEn: "Happy International Women's Day!",
    titleTa: 'உலக மகளிர் தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Celebrating the strength, care, and inspiration of women everywhere.',
    wishTa: 'அன்பாலும் ஆற்றலாலும் உலகை ஒளிரச்செய்யும் அனைத்து மகளிருக்கும் நல்வாழ்த்துக்கள்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '04-07': {
    titleEn: 'World Health Day!',
    titleTa: 'உலக சுகாதார தின வாழ்த்துக்கள்!',
    wishEn: 'Good health starts with balanced, clean, everyday home cooking.',
    wishTa: 'நோயற்ற வாழ்வே குறைவற்ற செல்வம்! நலமான உணவுடன் வாழ வாழ்த்துகிறோம்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '04-14': {
    titleEn: 'Happy Tamil Puthandu!',
    titleTa: 'இனிய தமிழ் புத்தாண்டு நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing peace, prosperity, and authentic Tamil harvest flavours all year.',
    wishTa: 'தமிழ்ப் புத்தாண்டு உங்கள் இல்லத்தில் இன்பம், நலம் மற்றும் வளம் சேர்க்கட்டும்!',
    badge: 'Tamil Heritage',
    theme: 'pongal',
  },
  '05-01': {
    titleEn: "Happy International Workers' Day!",
    titleTa: 'உழைப்பாளர் தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Thanking all hardworking hands, especially kitchen teams & delivery riders.',
    wishTa: 'உழைக்கும் அனைவருக்கும் ஸ்டவ்வியின் மனமார்ந்த நல்வாழ்த்துக்கள்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '06-05': {
    titleEn: 'World Environment Day!',
    titleTa: 'உலக சுற்றுச்சூழல் தின வாழ்த்துக்கள்!',
    wishEn: 'Choosing reusable insulated steel tiffins helps reduce single-use plastic.',
    wishTa: 'இயற்கையைக் காப்போம், மறுபயன்பாட்டு டிபன் பெட்டிகளுடன் பசுமை காப்போம்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '06-21': {
    titleEn: 'International Yoga Day!',
    titleTa: 'சர்வதேச யோகா தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Mindful movement paired with wholesome sattvic home meals.',
    wishTa: 'உடல் நலமும் மன அமைதியும் இணைந்து வாழ வாழ்த்துக்கள்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '08-15': {
    titleEn: 'Happy Independence Day!',
    titleTa: 'சுதந்திர தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Warm Independence Day greetings to every family across India.',
    wishTa: 'அனைவருக்கும் இனிய இந்திய சுதந்திர தின நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'national',
  },
  '09-05': {
    titleEn: "Happy Teachers' Day!",
    titleTa: 'ஆசிரியர் தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Gratitude to the mentors and teachers who shape bright futures.',
    wishTa: 'எழுத்தறிவித்த இறைவனாம் ஆசிரியர்கள் அனைவருக்கும் இனிய வாழ்த்துக்கள்.',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '10-02': {
    titleEn: 'Gandhi Jayanti Greetings!',
    titleTa: 'காந்தி ஜெயந்தி நல்வாழ்த்துக்கள்!',
    wishEn: 'Remembering simplicity, truth, peace, and service to all.',
    wishTa: 'அமைதி, அன்பு மற்றும் எளிமையின் திருவுருவம் மகாத்மா காந்தி நினைவு நல்வாழ்த்துக்கள்.',
    badge: 'Indian Festival',
    theme: 'national',
  },
  '10-16': {
    titleEn: 'World Food Day!',
    titleTa: 'உலக உணவு தின வாழ்த்துக்கள்!',
    wishEn: 'Celebrating clean, nutritious home-cooked food shared with care.',
    wishTa: 'உணவே மருந்து! அனைவருக்கும் சத்தான நல்உணவு கிடைக்க வாழ்த்துகிறோம்.',
    badge: 'Global Celebration',
    theme: 'traditional',
  },
  '10-25': {
    titleEn: 'Happy Stuvvy Founders Day!',
    titleTa: 'ஸ்டவ்வி நிறுவனத் திருநாள் நல்வாழ்த்துக்கள்!',
    wishEn: 'Thank you for making traditional home-style meals an everyday habit in Coimbatore.',
    wishTa: 'கோயம்புத்தூர் இல்லங்களில் ஆரோக்கிய உணவைச் சேர்க்கும் ஸ்டவ்வி குடும்பத்தினருக்கு நன்றி!',
    badge: 'Stuvvy Milestone',
    theme: 'traditional',
  },
  '11-14': {
    titleEn: "Happy Children's Day!",
    titleTa: 'குழந்தைகள் தின நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing smiles, energy, and wholesome nourishment for every child.',
    wishTa: 'நாளைய தலைமுறையாம் குழந்தைகள் அனைவருக்கும் இனிய நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'newyear',
  },
  '12-24': {
    titleEn: 'Merry Christmas!',
    titleTa: 'இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்!',
    wishEn: 'Christmas cheer is here! Wishing peace, joy, good health & warm home-style feasts from Stuvvy.',
    wishTa: 'அன்பும் அமைதியும் ஆரோக்கியமும் பெருகும் இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்!',
    badge: 'Global Celebration',
    theme: 'christmas',
  },
  '12-25': {
    titleEn: 'Merry Christmas!',
    titleTa: 'இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்!',
    wishEn: 'May peace, joy, good health, and shared feasts brighten your Christmas!',
    wishTa: 'அன்பும் அமைதியும் நலமும் பெருகும் இனிய கிறிஸ்துமஸ் நல்வாழ்த்துக்கள்!',
    badge: 'Global Celebration',
    theme: 'christmas',
  },
};

// Specific Lunar / Variable-Date Indian & Global Festivals (2026 & 2027)
const VARIABLE_DATE_FESTIVALS: Record<string, FestivalWish> = {
  // 2026 key festivals
  '2026-08-26': {
    titleEn: 'Happy Onam!',
    titleTa: 'ஓணம் திருநாள் நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing abundance, harmony, and traditional festive sadhya joy.',
    wishTa: 'அன்பும் வளமும் நிறைந்த இனிய ஓணம் நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2026-09-14': {
    titleEn: 'Happy Vinayagar Chaturthi!',
    titleTa: 'விநாயகர் சதுர்த்தி நல்வாழ்த்துக்கள்!',
    wishEn: 'May Lord Ganesha bless your family with wisdom, health & auspicious beginnings.',
    wishTa: 'முழுமுதற் கடவுள் விநாயகரின் அருளால் நலமும் வெற்றியும் பெருக வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2026-10-19': {
    titleEn: 'Happy Ayudha & Saraswati Pooja!',
    titleTa: 'ஆயுத பூஜை & சரஸ்வதி பூஜை நல்வாழ்த்துக்கள்!',
    wishEn: 'Celebrating skill, knowledge, craftsmanship & daily dedication.',
    wishTa: 'கல்வியும் தொழிலும் செழிக்கும் இனிய சரஸ்வதி & ஆயுத பூஜை நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2026-10-20': {
    titleEn: 'Happy Vijayadashami!',
    titleTa: 'விஜயதசமி நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing victory, positive beginnings, and good fortune.',
    wishTa: 'தொடங்கும் நற்செயல்கள் அனைத்திலும் வெற்றி பெற விஜயதசமி நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'diwali',
  },
  '2026-11-08': {
    titleEn: 'Happy Deepavali!',
    titleTa: 'இனிய தீபாவளி நல்வாழ்த்துக்கள்!',
    wishEn: 'May the festival of lights illuminate your home with health, warmth & joy.',
    wishTa: 'ஒளியும் மகிழ்ச்சியும் நலமும் இல்லம் தோறும் நிறைந்திட இனிய தீபாவளி நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'diwali',
  },
  '2026-11-24': {
    titleEn: 'Happy Karthigai Deepam!',
    titleTa: 'திருக்கார்த்திகை தீபத் திருநாள் வாழ்த்துக்கள்!',
    wishEn: 'Celebrating light, devotion, and warmth across Tamil Nadu.',
    wishTa: 'அகமும் புறமும் ஒளிரும் இனிய கார்த்திகை தீபத் திருநாள் நல்வாழ்த்துக்கள்!',
    badge: 'Tamil Heritage',
    theme: 'diwali',
  },
  // 2027 key lunar festivals
  '2027-03-06': {
    titleEn: 'Happy Maha Shivaratri!',
    titleTa: 'மகா சிவராத்திரி நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing inner peace, devotion, and serene reflection.',
    wishTa: 'மகா சிவராத்திரி திருநாள் அமைதியும் அருளும் தர வாழ்த்துகிறோம்.',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2027-03-10': {
    titleEn: 'Eid Mubarak!',
    titleTa: 'இனிய ரம்ஜான் / ஈத் பெருநாள் வாழ்த்துக்கள்!',
    wishEn: 'Wishing peace, brotherhood, joy & blessed feasts with loved ones.',
    wishTa: 'அன்பும் சகோதரத்துவமும் பெருகும் இனிய ஈத் பெருநாள் நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'newyear',
  },
  '2027-03-22': {
    titleEn: 'Happy Holi!',
    titleTa: 'இனிய ஹோலி நல்வாழ்த்துக்கள்!',
    wishEn: 'May colours of happiness, health, and friendship brighten your day.',
    wishTa: 'மகிழ்ச்சி மற்றும் நலத்தின் வண்ணங்கள் நிறைந்த இனிய ஹோலி வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'holi',
  },
  '2027-03-28': {
    titleEn: 'Happy Easter!',
    titleTa: 'இனிய ஈஸ்டர் பெருநாள் நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing hope, renewal, and joyful family meals.',
    wishTa: 'நம்பிக்கையும் அமைதியும் மகிழ்ச்சியும் தரும் இனிய ஈஸ்டர் நல்வாழ்த்துக்கள்!',
    badge: 'Global Celebration',
    theme: 'christmas',
  },
  '2027-04-08': {
    titleEn: 'Happy Ugadi!',
    titleTa: 'இனிய யுகாதி நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing prosperity and sweet new beginnings for the Telugu & Kannada New Year.',
    wishTa: 'புதிய ஆண்டில் நலமும் வளமும் பொங்க இனிய யுகாதி வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2027-09-04': {
    titleEn: 'Happy Vinayagar Chaturthi!',
    titleTa: 'விநாயகர் சதுர்த்தி நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing auspicious beginnings, peace & wellness.',
    wishTa: 'விநாயகர் அருளால் நலமும் வளமும் பெருக வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'traditional',
  },
  '2027-10-29': {
    titleEn: 'Happy Deepavali!',
    titleTa: 'இனிய தீபாவளி நல்வாழ்த்துக்கள்!',
    wishEn: 'Wishing radiant joy, safe celebrations, and healthy feasts.',
    wishTa: 'ஒளியும் நலமும் பெருகும் இனிய தீபாவளி நல்வாழ்த்துக்கள்!',
    badge: 'Indian Festival',
    theme: 'diwali',
  },
};

export function getFestivalByMonthDayOrDate(key: string): FestivalWish | null {
  return VARIABLE_DATE_FESTIVALS[key] || RECURRING_MONTH_DAY_FESTIVALS[key] || null;
}

export function getTodayIstIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '12';
  const d = parts.find((p) => p.type === 'day')?.value || '23';
  return `${y}-${m}-${d}`;
}

export function getDailyThirukkural(now = new Date()): {
  entry: ThirukkuralEntry;
  manifestWish: ManifestWishEntry;
  festival: FestivalWish | null;
  istIsoDate: string;
  formattedDate: string;
} {
  const istIsoDate = getTodayIstIso(now);
  const [yStr, mStr, dStr] = istIsoDate.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 12;
  const d = Number(dStr) || 23;

  // Deterministic day-of-epoch index so every day shows a fresh Kural automatically
  const daySeed = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const idx = Math.abs(daySeed) % DAILY_THIRUKKURAL_LIST.length;
  const entry = DAILY_THIRUKKURAL_LIST[idx];
  const manifestWish =
    DAILY_MANIFEST_WISHES[Math.abs(daySeed) % DAILY_MANIFEST_WISHES.length];

  const monthDay = `${mStr}-${dStr}`;
  const festival =
    VARIABLE_DATE_FESTIVALS[istIsoDate] ||
    RECURRING_MONTH_DAY_FESTIVALS[monthDay] ||
    null;

  const formattedDate = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return {
    entry,
    manifestWish,
    festival,
    istIsoDate,
    formattedDate,
  };
}

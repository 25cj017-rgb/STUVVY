export const STUVVY_CORPORATE = {
  brandName: 'STUVVY',
  displayName: 'Stuvvy',
  cloudKitchenName: 'Stuvvy.in',
  websiteUrl: 'https://www.stuvvy.in',
  tagline: 'A Taste of Home, A Habit of Healthy Living.',
  foundedDate: '25 October 2026',
  headquarters: 'Coimbatore, Tamil Nadu, India',
  fssai: {
    registrationNumber: '22426558000927',
    registrationYear: '2026',
  },
  serviceAreas: [
    'Saravanampatti',
    'Peelamedu',
    'Thudiyalur',
    'Kuniyamuthur',
    'R.S. Puram',
    'Saibaba Colony',
    'Gandhipuram',
    'Ganapathy',
  ],
  expansionPlans: [
    'Additional delivery locations across Coimbatore',
    'Expansion into Erode district',
    'Chennai as our next major expansion focus',
    'Group & community meal plans',
    'Hostels, offices & residential communities',
    'Serving working professionals and families',
  ],
  departments: {
    corporate: {
      title: 'Corporate Enquiries',
      department: 'Corporate Growth Enquiries',
      phoneDisplay: '+91 8438714796',
      phoneHref: 'tel:+918438714796',
      email: 'stuvvy.in@gmail.com',
      emailHref: 'mailto:stuvvy.in@gmail.com',
      topics: [
        'Group & community meal plans',
        'Business partnerships',
        'Hostels & office lunch tie-ups',
        'Service area expansion enquiries',
        'Bulk family & event food services',
        'Partner collaborations',
      ],
    },
    kitchen: {
      title: 'Kitchen Support Team',
      department: 'Order Support Concierge',
      phoneDisplay: '+91 9344795832',
      phoneHref: 'tel:+919344795832',
      whatsappHref: 'https://wa.me/919344795832',
      email: 'orders@stuvvy.in',
      emailHref: 'mailto:orders@stuvvy.in',
      topics: [
        'Daily food orders',
        'Monthly and weekly subscriptions',
        'Menu enquiries',
        'Delivery assistance',
        'Customer feedback',
        'Meal pause assistance',
        'Subscription-related support',
      ],
    },
  },
  address: {
    entity: 'Stuvvy.in (Cloud Kitchen)',
    line1: '6/1041, Mookanur,',
    line2: 'Annur Via,',
    line3: 'Vadakallur Post,',
    cityPin: 'Coimbatore – 641653,',
    stateCountry: 'Tamil Nadu, India.',
    singleLine: '6/1041, Mookanur, Annur Via, Vadakallur Post, Coimbatore – 641653, Tamil Nadu, India.',
  },
  copyright: '© 2026 Stuvvy.in (Stuvvy Cloud Kitchen). All Rights Reserved.',
  swiggy: {
    isLive: true,
    liveSince: '01 Jan 2027',
    outletId: '1505501',
    outletName: 'Stuvvy Cloud Kitchen Coimbatore',
    outletLocation: 'Mookanur & North Coimbatore Hub',
    orderUrl: 'https://www.swiggy.com/menu/1505501?source=sharing',
  },
  social: {
    instagramHandle: '@stuvvy.in',
    instagramHref: 'https://www.instagram.com/stuvvy.in',
    whatsappDisplay: '+91 9344795832',
    whatsappHref: 'https://wa.me/919344795832',
  },
} as const;

export const ENQUIRY_DEPARTMENTS = [
  'Customer Support',
  'Food Orders',
  'Group & Bulk Plans',
  'Business Partnership',
  'Other Enquiries',
] as const;

export type EnquiryDepartment = (typeof ENQUIRY_DEPARTMENTS)[number];

export interface TeamMemberProfile {
  id: string;
  name: string;
  designation: string;
  photoUrl: string;
  bioParagraphs: string[];
  highlightsTitle: string;
  highlights: string[];
  quoteTitle?: string;
  quote?: string;
  updatedAt?: string;
}

export interface CustomerEnquiryRecord {
  id: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  department: EnquiryDepartment;
  subject: string;
  message: string;
  status: 'new' | 'in_review' | 'resolved';
  createdAt: string;
  updatedAt?: string;
}

export const DEFAULT_TEAM_MEMBERS: TeamMemberProfile[] = [
  {
    id: 'manikandan-ravichandran',
    name: 'Manikandan Ravichandran',
    designation: 'Founder – Stuvvy',
    photoUrl: '/team/manikandan-ravichandran.jpg',
    bioParagraphs: [
      'Manikandan Ravichandran is the Founder of Stuvvy, bringing over 11 years of experience in Business Development.',
      'With professional experience in business development, customer relationships, business growth and strategic thinking, he envisioned creating a food brand focused on healthy everyday eating and traditional home-style meals.',
      'His vision is to make Stuvvy a trusted food brand that connects traditional food culture with the convenience of modern lifestyles.',
    ],
    highlightsTitle: 'Areas of Experience',
    highlights: [
      '11+ years of Business Development experience',
      'Business strategy and development',
      'Customer relationship management',
      'Business growth and expansion planning',
      'Partnership development',
      'Sales and operational coordination',
      'Customer acquisition and retention',
      'Brand development and business vision',
    ],
    quoteTitle: 'Founder Message',
    quote:
      'Stuvvy started with a simple thought: everyone deserves access to healthy food that feels like home. We wanted to build something meaningful, something that brings traditional food values into everyday life. Our journey is just beginning, and our ambition is to take the comfort of home-style meals to more people, more communities and more cities.',
  },
  {
    id: 'sri-ram-v-k',
    name: 'Sri Ram V K',
    designation: 'Co-Founder & Developer – Stuvvy',
    photoUrl: '/team/sriram-vk.jpg',
    bioParagraphs: [
      'Sri Ram V K is the Co-Founder and Developer of Stuvvy, contributing to the technology and digital infrastructure behind the brand.',
      'He is responsible for supporting the development and digital experience of the Stuvvy platform, helping build a convenient online experience for customers, subscriptions and business operations.',
      'His contribution focuses on bringing technology and food services together through a structured digital platform.',
    ],
    highlightsTitle: 'Areas of Responsibility',
    highlights: [
      'Website and platform development',
      'Digital infrastructure',
      'Technology integration',
      'Customer-facing digital experience',
      'Subscription platform development',
      'Technical improvements and maintenance',
      'Digital operational workflows',
    ],
  },
];

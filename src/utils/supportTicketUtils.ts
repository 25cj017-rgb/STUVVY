export type SupportTicketCategory =
  | 'delivery_delay'
  | 'missing_wrong_item'
  | 'food_quality'
  | 'pause_plan'
  | 'payment_receipt'
  | 'address_box'
  | 'general';

export type SupportTicketStatus = 'open' | 'admin_replied' | 'in_progress' | 'resolved';

export type SupportTicketPriority = 'normal' | 'high' | 'urgent';

export type SupportChatSender = 'customer' | 'admin' | 'assistant';

export interface SupportDeliveryContext {
  mealSession?: 'Breakfast' | 'Lunch' | 'Dinner';
  deliveryStatus?: string;
  executiveName?: string;
  executiveMobile?: string;
  etaMinutes?: number | null;
  distanceKm?: number | null;
  zoneLabel?: string;
}

export interface SupportChatMessage {
  id: string;
  sender: SupportChatSender;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  customerName: string;
  customerMobile: string; // normalized 10 digits
  planName?: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  subject: string;
  status: SupportTicketStatus;
  deliveryContext?: SupportDeliveryContext;
  messages: SupportChatMessage[];
  unreadForAdmin: number;
  unreadForCustomer: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export const SUPPORT_CATEGORY_CONFIG: Record<
  SupportTicketCategory,
  { label: string; defaultPriority: SupportTicketPriority; shortHint: string }
> = {
  delivery_delay: {
    label: 'Delivery Delayed / Rider Location',
    defaultPriority: 'urgent',
    shortHint: 'Delayed arrival or live delivery coordination',
  },
  missing_wrong_item: {
    label: 'Missing / Wrong Meal Item',
    defaultPriority: 'urgent',
    shortHint: 'Missing side dish, wrong meal, or quantity issue',
  },
  food_quality: {
    label: 'Food Taste / Packing',
    defaultPriority: 'high',
    shortHint: 'Spice, salt, temperature, or box packaging feedback',
  },
  pause_plan: {
    label: 'Meal Pause / Date Extension',
    defaultPriority: 'normal',
    shortHint: 'Pause schedule, 6 AM cutoff, or validity question',
  },
  payment_receipt: {
    label: 'Payment Approval / Receipt',
    defaultPriority: 'high',
    shortHint: 'UPI settlement, receipt download, or refund status',
  },
  address_box: {
    label: 'Address / Insulated Box',
    defaultPriority: 'normal',
    shortHint: 'Update delivery drop location or hot-box deposit',
  },
  general: {
    label: 'Live Kitchen Support / Other',
    defaultPriority: 'normal',
    shortHint: 'Speak directly with Stuvvy Kitchen Admin',
  },
};

export const ADMIN_SUPPORT_QUICK_REPLIES: Array<{ label: string; text: string }> = [
  {
    label: 'Rider on the way (5-10 min)',
    text: 'We checked with your delivery executive right now. Your hot meal box is nearby and expected in 5 to 10 minutes. Thank you for waiting!',
  },
  {
    label: 'Replacement dispatched',
    text: 'We apologize for the missing item. Our Coimbatore kitchen has noted this and arranged a prompt correction on our route right away.',
  },
  {
    label: 'Pause / validity updated',
    text: 'We checked your subscription calendar and updated your service schedule cleanly. You can verify the extended date in My Account.',
  },
  {
    label: 'Payment verified & receipt ready',
    text: 'Your payment settlement is verified and approved. Your official signed receipt is now unlocked inside My Account.',
  },
];

export function generateSupportTicketId(now: Date = new Date()): string {
  const ist = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = ist.find((p) => p.type === 'year')?.value || '2026';
  const m = ist.find((p) => p.type === 'month')?.value || '12';
  const d = ist.find((p) => p.type === 'day')?.value || '30';
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `STV-TKT-${y}${m}${d}-${rnd}`;
}

export function inferSupportCategoryFromText(text: string): SupportTicketCategory {
  const lower = (text || '').toLowerCase();
  if (/(late|delay|where|eta|track|rider|executive|not arrived|waiting|arriving|delivery)/.test(lower)) {
    return 'delivery_delay';
  }
  if (/(missing|wrong|forgot|chutney|sambar|box empty|spilled)/.test(lower)) {
    return 'missing_wrong_item';
  }
  if (/(taste|salt|spicy|cold|quality|packaging|hygiene)/.test(lower)) {
    return 'food_quality';
  }
  if (/(pause|skip|extend|validity|calendar|resume|tomorrow)/.test(lower)) {
    return 'pause_plan';
  }
  if (/(pay|upi|receipt|refund|approve|verification|utr|bill)/.test(lower)) {
    return 'payment_receipt';
  }
  if (/(address|location|tiffin|box deposit|699|hostel|pg|gate)/.test(lower)) {
    return 'address_box';
  }
  return 'general';
}

/**
 * Rule-based free instant kitchen assistant (₹0 external AI cost).
 * Supplies immediate live delivery/policy facts while forwarding the conversation directly to Live Admin.
 */
export function buildInstantSupportAssistantReply(params: {
  category: SupportTicketCategory;
  customerMessage: string;
  customerName?: string;
  deliveryContext?: SupportDeliveryContext;
}): string {
  const { category, customerMessage, deliveryContext } = params;
  const lower = (customerMessage || '').toLowerCase();
  const resolvedCat =
    category === 'general' ? inferSupportCategoryFromText(customerMessage) : category;

  const execLine = deliveryContext?.executiveName
    ? `Assigned Executive: ${deliveryContext.executiveName}${
        deliveryContext.executiveMobile ? ` (+91 ${deliveryContext.executiveMobile})` : ''
      }.`
    : '';
  const etaLine =
    deliveryContext?.etaMinutes !== null && deliveryContext?.etaMinutes !== undefined
      ? `Current live ETA: ~${deliveryContext.etaMinutes} mins${
          deliveryContext.distanceKm ? ` (~${deliveryContext.distanceKm} km away)` : ''
        }.`
      : '';
  const sessionNote = deliveryContext?.mealSession ? `${deliveryContext.mealSession} ` : '';

  if (resolvedCat === 'delivery_delay' || /(where|eta|late|delay|track)/.test(lower)) {
    const parts = [
      `Stuvvy Kitchen Desk has received your live ${sessionNote}delivery ping and alerted Admin immediately.`,
      execLine,
      etaLine,
      'Admin will reply in this live chat right away, or you can call our Kitchen Hotline at +91 9344795832 for urgent gate coordination.',
    ].filter(Boolean);
    return parts.join(' ');
  }

  if (resolvedCat === 'missing_wrong_item') {
    return `Sorry for the inconvenience on your ${sessionNote}meal! We tagged this Urgent for Stuvvy Kitchen Admin${
      deliveryContext?.executiveName ? ` and noted your rider (${deliveryContext.executiveName})` : ''
    }. Admin is checking with dispatch right now and will respond here shortly.`;
  }

  if (resolvedCat === 'pause_plan') {
    return 'Meal pauses before 6:00 AM IST apply to same-day meals and automatically extend your subscription end date (up to 5 pauses per Monthly cycle). We also notified Kitchen Admin here if you need manual calendar help.';
  }

  if (resolvedCat === 'payment_receipt') {
    return 'Once Admin verifies your UPI settlement, your official signed receipt (PNG & PDF with QR) unlocks directly in My Account > Subscription Ledger. Admin has received your ticket here and will check your reference right away.';
  }

  if (resolvedCat === 'address_box') {
    return 'You can coordinate drop-off instructions or insulated box deposit requests directly here. Kitchen Admin sees your message live and will confirm the update shortly.';
  }

  return `Thank you for reaching Stuvvy Live Support. Your message is now open directly with Coimbatore Kitchen Admin${
    execLine ? ` (${execLine})` : ''
  }. Someone from our kitchen desk will reply right in this chat shortly.`;
}

export function sortTicketsForAdmin(tickets: SupportTicketRecord[]): SupportTicketRecord[] {
  const priorityWeight: Record<SupportTicketPriority, number> = {
    urgent: 3,
    high: 2,
    normal: 1,
  };
  return [...tickets].sort((a, b) => {
    if (a.status === 'resolved' && b.status !== 'resolved') return 1;
    if (a.status !== 'resolved' && b.status === 'resolved') return -1;
    if (a.unreadForAdmin > 0 && b.unreadForAdmin === 0) return -1;
    if (a.unreadForAdmin === 0 && b.unreadForAdmin > 0) return 1;
    const pa = priorityWeight[a.priority] || 1;
    const pb = priorityWeight[b.priority] || 1;
    if (pa !== pb && a.status !== 'resolved' && b.status !== 'resolved') return pb - pa;
    return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
  });
}

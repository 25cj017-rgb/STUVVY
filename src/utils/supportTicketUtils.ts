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

export type SupportAgentMode = 'auto' | 'online' | 'away';

export interface SupportAgentPresence {
  mode: SupportAgentMode;
  lastActiveAt: string;
}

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
  metaTag?: 'ai_saved_reply' | 'ai_auto_resolved' | 'agent_escalated' | 'inactivity_closed';
}

export interface SupportTicketRecord {
  id: string;
  customerName: string;
  customerMobile: string; // normalized 10 digits
  planName?: string;
  category: SupportTicketCategory;
  priority: SupportPriorityFallback;
  subject: string;
  status: SupportTicketStatus;
  deliveryContext?: SupportDeliveryContext;
  messages: SupportChatMessage[];
  unreadForAdmin: number;
  unreadForCustomer: number;
  resolvedBy?: 'admin' | 'customer' | 'ai_assistant';
  escalatedToAgent?: boolean;
  closedByInactivity?: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

type SupportPriorityFallback = SupportTicketPriority;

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

export const CUSTOMER_SAVED_CHAT_QUESTIONS: Array<{
  label: string;
  category: SupportTicketCategory;
  text: string;
}> = [
  {
    label: 'Delivery ETA?',
    category: 'delivery_delay',
    text: 'Where is my food delivery right now? What is the ETA?',
  },
  {
    label: 'Pause Cutoff Rule?',
    category: 'pause_plan',
    text: 'How do I pause my meal and does it extend my plan end date?',
  },
  {
    label: 'Download Receipt?',
    category: 'payment_receipt',
    text: 'How can I download my official Stuvvy payment receipt and verify approval?',
  },
  {
    label: 'Plans & Deposit?',
    category: 'general',
    text: 'What are the Monthly meal plans, Protein Bowl pricing, and ₹699 box deposit rules?',
  },
  {
    label: 'Connect Live Agent',
    category: 'general',
    text: 'Please connect me directly to a live Stuvvy Admin agent.',
  },
];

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

export function isAdminAgentOnline(
  presence?: SupportAgentPresence | null,
  nowMs: number = Date.now()
): boolean {
  if (!presence) return false;
  if (presence.mode === 'away') return false;
  if (presence.mode === 'online') return true;
  const lastMs = Date.parse(presence.lastActiveAt || '');
  if (!Number.isFinite(lastMs)) return false;
  return nowMs - lastMs <= 45_000;
}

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
  if (/(pause|skip|extend|validity|calendar|resume|tomorrow|cutoff|6 am)/.test(lower)) {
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

export interface SavedAiResolutionResult {
  replyText: string;
  matchedTopic: string;
  confidence: 'high' | 'medium' | 'low';
  canAutoResolve: boolean;
  needsLiveAgent: boolean;
}

/**
 * Saved Q&A AI engine (zero paid external API cost):
 * - Answers common subscriber questions immediately with verified Stuvvy facts & live tracking context.
 * - Directly auto-resolves clear policy/FAQ questions when Admin agent is offline/away.
 * - Escalates urgent delivery problems, complaints, refunds, or explicit human requests straight to Live Admin Agent.
 */
export function resolveQuestionWithSavedAiReplies(params: {
  category: SupportTicketCategory;
  customerMessage: string;
  deliveryContext?: SupportDeliveryContext;
  adminOnline?: boolean;
}): SavedAiResolutionResult {
  const { category, customerMessage, deliveryContext, adminOnline } = params;
  const lower = (customerMessage || '').toLowerCase().trim();

  // Explicit human agent escalation keywords
  if (/(connect.*agent|live agent|human|talk to admin|speak to admin|real person|customer care executive|call me|not resolved|still issue|still waiting)/.test(lower)) {
    return {
      matchedTopic: 'agent_escalation',
      confidence: 'high',
      canAutoResolve: false,
      needsLiveAgent: true,
      replyText:
        'Connecting you directly to a Live Stuvvy Kitchen Admin Agent right now. Your urgent request is flagged at the top of the Admin queue, and you can also reach Kitchen Desk directly on +91 9344795832.',
    };
  }

  const execLine = deliveryContext?.executiveName
    ? `Assigned Executive: ${deliveryContext.executiveName}${
        deliveryContext.executiveMobile ? ` (+91 ${deliveryContext.executiveMobile})` : ''
      }.`
    : '';
  const etaLine =
    deliveryContext?.etaMinutes !== null && deliveryContext?.etaMinutes !== undefined
      ? `Current Live ETA: ~${deliveryContext.etaMinutes} mins${
          deliveryContext.distanceKm ? ` (~${deliveryContext.distanceKm} km away)` : ''
        }.`
      : '';
  const sessionNote = deliveryContext?.mealSession ? `${deliveryContext.mealSession} ` : '';

  const hasMissingOrComplaint = /(missing|wrong|forgot|spilled|cold|spoiled|bad taste|no salt|extra spicy|complaint)/.test(lower);
  const hasDeliveryIntent = /(where.*(food|order|meal|rider|lunch|breakfast|dinner)|eta|\blate\b|delay|track|rider|arriving|not delivered|delivery status)/.test(lower);
  const hasReceiptOrPaymentIntent = /(receipt|invoice|qr|download|upi|approve|verification|utr|bill|refund|payment)/.test(lower);
  const hasPauseIntent = /(pause|cutoff|6\s*am|extend|validity|calendar|skip meal|resume)/.test(lower);
  const hasPlansPricingIntent = /(price|pricing|monthly meal plan|protein bowl|3\+1|loyalty|star|refer|200|menu|sunday|timing|box deposit rule|1399|1899|2499|3499)/.test(lower);
  const hasAddressOrPickupIntent = /(address|location|gate|reception|hostel|pg|pickup|drop off|dropoff)/.test(lower);

  const hasExplicitTextIntent =
    hasMissingOrComplaint ||
    hasDeliveryIntent ||
    hasReceiptOrPaymentIntent ||
    hasPauseIntent ||
    hasPlansPricingIntent ||
    hasAddressOrPickupIntent;

  // 1. Missing / Wrong Item or Food Quality Complaint -> Always escalate to Agent
  if (
    hasMissingOrComplaint ||
    (!hasExplicitTextIntent && (category === 'missing_wrong_item' || category === 'food_quality'))
  ) {
    return {
      matchedTopic: 'complaint_or_missing_item',
      confidence: 'high',
      canAutoResolve: false,
      needsLiveAgent: true,
      replyText: `We sincerely apologize for this issue with your ${sessionNote}meal. I have escalated your ticket directly to our Live Stuvvy Kitchen Admin Agent${
        execLine ? ` (${execLine})` : ''
      } for immediate resolution. You will receive a live reply shortly.`,
    };
  }

  // 2. Delivery ETA / Tracking
  if (hasDeliveryIntent || (!hasExplicitTextIntent && category === 'delivery_delay')) {
    const isUrgentComplaint = /(late|delay|too long|not arrived|haven.?t received|not delivered|1 hour|2 hour)/.test(lower);
    if (!isUrgentComplaint && deliveryContext?.etaMinutes) {
      return {
        matchedTopic: 'live_eta_saved',
        confidence: 'high',
        canAutoResolve: true,
        needsLiveAgent: false,
        replyText: `Live Delivery Update: Your ${sessionNote}order is ${
          deliveryContext.deliveryStatus || 'on route'
        }. ${execLine} ${etaLine} If you need direct gate coordination, click "Connect Live Agent" anytime or call +91 9344795832.`.trim(),
      };
    }

    return {
      matchedTopic: 'delivery_coordination',
      confidence: 'medium',
      canAutoResolve: false,
      needsLiveAgent: true,
      replyText: `Kitchen Desk Update: Your ${sessionNote}delivery request is now queued directly with Live Admin. ${execLine} ${etaLine} For urgent gate coordination right now, call your executive or +91 9344795832.`.trim(),
    };
  }

  // 3. Receipt / Payment Approval / Refund
  if (hasReceiptOrPaymentIntent || (!hasExplicitTextIntent && category === 'payment_receipt')) {
    const isRefundOrProblem = /(refund|failed|pending long|not approved|deducted|missing receipt)/.test(lower);
    return {
      matchedTopic: isRefundOrProblem ? 'payment_escalation' : 'receipt_saved',
      confidence: isRefundOrProblem ? 'medium' : 'high',
      canAutoResolve: !isRefundOrProblem,
      needsLiveAgent: isRefundOrProblem,
      replyText: isRefundOrProblem
        ? 'I have forwarded your payment/refund check to Live Stuvvy Admin so our billing desk can verify your UTR and settle this quickly (eligible refunds settle in 5 to 7 working days).'
        : 'Once Admin verifies your UPI payment, your official watermarked receipt (PNG & PDF with QR) unlocks inside My Account > Subscription Ledger. Want Admin to check a pending UTR? Tap "Connect to Live Agent Now" below.',
    };
  }

  // 4. Meal Pause / Cutoff / Extension
  if (hasPauseIntent || (!hasExplicitTextIntent && category === 'pause_plan')) {
    return {
      matchedTopic: 'pause_rules_saved',
      confidence: 'high',
      canAutoResolve: !/(manual|didn.?t extend|wrong date|error|failed)/.test(lower),
      needsLiveAgent: /(manual|didn.?t extend|wrong date|error|failed)/.test(lower),
      replyText:
        'You can pause meals anytime before 6:00 AM IST inside My Account > Meal Scheduler. Every paused day automatically extends your subscription end date cleanly (up to 5 pause days per Monthly cycle). Need manual help? Tap "Connect to Live Agent Now" below.',
    };
  }

  // 5. Pricing / Plans / Deposit / Loyalty / Referral
  if (hasPlansPricingIntent) {
    return {
      matchedTopic: 'plans_pricing_saved',
      confidence: 'high',
      canAutoResolve: true,
      needsLiveAgent: false,
      replyText:
        'Stuvvy Plans & Perks Summary: Daily (₹149), Weekly (₹689), Monthly (₹1,399 for 1 meal | ₹1,899 for 2 meals | ₹2,499 for all 3 meals), Protein Bowl Plan (₹3,499/mo), and 3+1 Meal Pass (4th month free on 3 consecutive months, plus 12-Star Loyalty & ₹200 Refer & Eat credit). Optional steel insulated box has a refundable ₹699 deposit. Sundays serve Special Lunch Feast only.',
    };
  }

  // 6. Drop-off / Address / Box Pickup
  if (hasAddressOrPickupIntent || (!hasExplicitTextIntent && category === 'address_box')) {
    return {
      matchedTopic: 'address_box_saved',
      confidence: 'medium',
      canAutoResolve: false,
      needsLiveAgent: true,
      replyText:
        'Your drop-off location or tiffin box request has been flagged for Live Kitchen Admin so they can coordinate directly with your Coimbatore route executive.',
    };
  }

  // Fallback: Unmatched custom question -> route to Live Agent if online or offline
  return {
    matchedTopic: 'custom_query_fallback',
    confidence: 'low',
    canAutoResolve: false,
    needsLiveAgent: true,
    replyText: adminOnline
      ? `Your message is live with Coimbatore Kitchen Admin${
          execLine ? ` (${execLine})` : ''
        }. An Admin agent is online and will respond right in this chat shortly.`
      : `Kitchen Admin is currently away from the desk, so I have escalated your message directly to our Live Agent queue with high priority. You can also call +91 9344795832 anytime.`,
  };
}

/**
 * Legacy-compatible helper used by earlier callers/tests: wraps resolveQuestionWithSavedAiReplies.
 */
export function buildInstantSupportAssistantReply(params: {
  category: SupportTicketCategory;
  customerMessage: string;
  customerName?: string;
  deliveryContext?: SupportDeliveryContext;
  adminOnline?: boolean;
}): string {
  return resolveQuestionWithSavedAiReplies(params).replyText;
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
    if (a.escalatedToAgent && !b.escalatedToAgent) return -1;
    if (!a.escalatedToAgent && b.escalatedToAgent) return 1;
    if (a.unreadForAdmin > 0 && b.unreadForAdmin === 0) return -1;
    if (a.unreadForAdmin === 0 && b.unreadForAdmin > 0) return 1;
    const pa = priorityWeight[a.priority] || 1;
    const pb = priorityWeight[b.priority] || 1;
    if (pa !== pb && a.status !== 'resolved' && b.status !== 'resolved') return pb - pa;
    return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
  });
}

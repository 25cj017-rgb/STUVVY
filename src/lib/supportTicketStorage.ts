import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import { normalizeIndianMobile } from '@/lib/authSession';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';
import { dispatchBulkCustomerNotifications } from '@/lib/notificationStorage';
import {
  SUPPORT_CATEGORY_CONFIG,
  SupportAgentMode,
  SupportAgentPresence,
  SupportChatMessage,
  SupportDeliveryContext,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
  generateSupportTicketId,
  inferSupportCategoryFromText,
  isAdminAgentOnline,
  resolveQuestionWithSavedAiReplies,
  sortTicketsForAdmin,
} from '@/utils/supportTicketUtils';

export interface SupportTicketStoreData {
  tickets: SupportTicketRecord[];
  agentPresence?: SupportAgentPresence;
  updatedAt: string;
}

const REPO_TICKETS_PATH = path.join(process.cwd(), 'src', 'data', 'stuvvy_support_tickets.json');
const TMP_TICKETS_PATH = path.join(os.tmpdir(), 'stuvvy_support_tickets.json');
const GIST_FILENAME = 'stuvvy_support_tickets.json';
const GIST_ID = process.env.GITHUB_GIST_ID || 'f4540ccbc3ac842cde8a3083213f6293';
const GITHUB_TOKEN = process.env.GITHUB_STORAGE_TOKEN || '';

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || '';
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const UPSTASH_HASH_KEY = 'stuvvy_support_tickets_v1';
const UPSTASH_PRESENCE_FIELD = '__agent_presence__';
const MAX_TICKETS = 400;

declare global {
  // eslint-disable-next-line no-var
  var __stuvvySupportTicketsStore: SupportTicketStoreData | undefined;
}

async function fetchFromUpstash(): Promise<{
  tickets: SupportTicketRecord[];
  agentPresence?: SupportAgentPresence;
} | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/hgetall/${UPSTASH_HASH_KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.result;
    if (!raw) return { tickets: [] };
    const list: SupportTicketRecord[] = [];
    let agentPresence: SupportAgentPresence | undefined;

    const handleEntry = (k: string, val: unknown) => {
      try {
        const parsed = typeof val === 'string' ? JSON.parse(val) : val;
        if (k === UPSTASH_PRESENCE_FIELD && parsed?.mode) {
          agentPresence = parsed as SupportAgentPresence;
        } else if (parsed && typeof parsed === 'object' && 'id' in parsed) {
          list.push(parsed as SupportTicketRecord);
        }
      } catch {}
    };

    if (Array.isArray(raw)) {
      for (let i = 0; i < raw.length; i += 2) {
        handleEntry(String(raw[i] || ''), raw[i + 1]);
      }
    } else if (typeof raw === 'object') {
      for (const [k, val] of Object.entries(raw)) {
        handleEntry(k, val);
      }
    }
    return { tickets: list, agentPresence };
  } catch {
    return null;
  }
}

async function saveHashFieldsToUpstash(fields: Record<string, string>): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN || Object.keys(fields).length === 0) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/hset/${UPSTASH_HASH_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(fields),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function mergeTicketLists(lists: SupportTicketRecord[][]): SupportTicketRecord[] {
  const byId = new Map<string, SupportTicketRecord>();
  for (const list of lists) {
    for (const item of list) {
      if (!item?.id) continue;
      const existing = byId.get(item.id);
      if (!existing) {
        byId.set(item.id, item);
      } else {
        const existingTs = Date.parse(existing.updatedAt || existing.createdAt) || 0;
        const itemTs = Date.parse(item.updatedAt || item.createdAt) || 0;
        if (itemTs >= existingTs) {
          byId.set(item.id, item);
        }
      }
    }
  }
  return sortTicketsForAdmin(Array.from(byId.values())).slice(0, MAX_TICKETS);
}

function pickNewestPresence(candidates: Array<SupportAgentPresence | undefined>): SupportAgentPresence {
  let best: SupportAgentPresence = {
    mode: 'auto',
    lastActiveAt: '',
  };
  let bestTs = -1;
  for (const c of candidates) {
    if (!c) continue;
    const ts = Date.parse(c.lastActiveAt || '') || 0;
    if (ts >= bestTs) {
      bestTs = ts;
      best = c;
    }
  }
  return best;
}

export async function getSupportTicketStore(): Promise<SupportTicketStoreData> {
  const candidates: SupportTicketRecord[][] = [];
  const presenceCandidates: Array<SupportAgentPresence | undefined> = [];

  const upstashData = await fetchFromUpstash();
  if (upstashData) {
    candidates.push(upstashData.tickets);
    presenceCandidates.push(upstashData.agentPresence);
  }

  if (GIST_ID) {
    const gistStore = await fetchGistJsonFile<SupportTicketStoreData>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_FILENAME,
    });
    if (gistStore && Array.isArray(gistStore.tickets)) {
      candidates.push(gistStore.tickets);
      presenceCandidates.push(gistStore.agentPresence);
    }
  }

  for (const p of [TMP_TICKETS_PATH, REPO_TICKETS_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed && Array.isArray(parsed.tickets)) {
          candidates.push(parsed.tickets);
          presenceCandidates.push(parsed.agentPresence);
        }
      }
    } catch {}
  }

  if (globalThis.__stuvvySupportTicketsStore?.tickets) {
    candidates.push(globalThis.__stuvvySupportTicketsStore.tickets);
    presenceCandidates.push(globalThis.__stuvvySupportTicketsStore.agentPresence);
  }

  const store: SupportTicketStoreData = {
    tickets: mergeTicketLists(candidates),
    agentPresence: pickNewestPresence(presenceCandidates),
    updatedAt: new Date().toISOString(),
  };
  globalThis.__stuvvySupportTicketsStore = store;
  return store;
}

async function persistSupportTicketStore(
  store: SupportTicketStoreData,
  changedTicket?: SupportTicketRecord,
  savePresence?: boolean
): Promise<void> {
  globalThis.__stuvvySupportTicketsStore = store;

  const ops: Array<Promise<unknown>> = [];
  const upstashFields: Record<string, string> = {};
  if (changedTicket) upstashFields[changedTicket.id] = JSON.stringify(changedTicket);
  if (savePresence && store.agentPresence) {
    upstashFields[UPSTASH_PRESENCE_FIELD] = JSON.stringify(store.agentPresence);
  }
  if (Object.keys(upstashFields).length > 0) {
    ops.push(saveHashFieldsToUpstash(upstashFields));
  }

  if (GIST_ID) {
    ops.push(
      patchGistJsonFile({
        gistId: GIST_ID,
        token: GITHUB_TOKEN,
        fileName: GIST_FILENAME,
        data: store,
      })
    );
  }

  try {
    fs.writeFileSync(TMP_TICKETS_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {}

  if (process.env.NODE_ENV !== 'production') {
    try {
      fs.writeFileSync(REPO_TICKETS_PATH, JSON.stringify(store, null, 2), 'utf-8');
    } catch {}
  }

  await Promise.allSettled(ops);
}

export async function touchAdminAgentPresence(mode?: SupportAgentMode): Promise<SupportAgentPresence> {
  const store = await getSupportTicketStore();
  const prev = store.agentPresence || { mode: 'auto', lastActiveAt: '' };
  const nextPresence: SupportAgentPresence = {
    mode: mode || prev.mode || 'auto',
    lastActiveAt: new Date().toISOString(),
  };
  const nextStore: SupportTicketStoreData = {
    ...store,
    agentPresence: nextPresence,
    updatedAt: nextPresence.lastActiveAt,
  };
  await persistSupportTicketStore(nextStore, undefined, true);
  return nextPresence;
}

export async function getTicketsForCustomer(mobile: string): Promise<SupportTicketRecord[]> {
  const cleanMob = normalizeIndianMobile(mobile);
  if (!cleanMob) return [];
  const store = await getSupportTicketStore();
  return store.tickets
    .filter((t) => normalizeIndianMobile(t.customerMobile) === cleanMob)
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt));
}

export async function createSupportTicket(input: {
  customerName: string;
  customerMobile: string;
  planName?: string;
  category?: SupportTicketCategory;
  priority?: SupportTicketPriority;
  subject?: string;
  message: string;
  deliveryContext?: SupportDeliveryContext;
  includeAssistantGreeting?: boolean;
}): Promise<SupportTicketRecord> {
  const store = await getSupportTicketStore();
  const cleanMob = normalizeIndianMobile(input.customerMobile);
  const nowIso = new Date().toISOString();
  const adminOnline = isAdminAgentOnline(store.agentPresence);

  const category: SupportTicketCategory =
    input.category && SUPPORT_CATEGORY_CONFIG[input.category]
      ? input.category
      : inferSupportCategoryFromText(`${input.subject || ''} ${input.message}`);

  const cfg = SUPPORT_CATEGORY_CONFIG[category];
  const trimmedMsg = (input.message || '').trim();
  const resolvedSubject =
    (input.subject || '').trim() || `${cfg.label}${input.deliveryContext?.mealSession ? ` (${input.deliveryContext.mealSession})` : ''}`;

  const messages: SupportChatMessage[] = [
    {
      id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      sender: 'customer',
      senderName: input.customerName.trim() || 'Subscriber',
      text: trimmedMsg,
      createdAt: nowIso,
    },
  ];

  let initialStatus: SupportTicketStatus = 'open';
  let resolvedBy: SupportTicketRecord['resolvedBy'];
  let resolvedAt: string | undefined;
  let escalatedToAgent = false;
  let priority: SupportTicketPriority = input.priority || cfg.defaultPriority;

  if (input.includeAssistantGreeting !== false) {
    const aiResult = resolveQuestionWithSavedAiReplies({
      category,
      customerMessage: trimmedMsg,
      deliveryContext: input.deliveryContext,
      adminOnline,
    });

    const autoResolved = !adminOnline && aiResult.canAutoResolve && !aiResult.needsLiveAgent;
    if (autoResolved) {
      initialStatus = 'resolved';
      resolvedBy = 'ai_assistant';
      resolvedAt = nowIso;
    } else if (aiResult.needsLiveAgent) {
      escalatedToAgent = true;
      if (priority === 'normal') priority = 'high';
    }

    messages.push({
      id: `MSG-${Date.now() + 1}-AST`,
      sender: 'assistant',
      senderName: autoResolved
        ? 'Stuvvy AI Assistant (Auto-Resolved)'
        : 'Stuvvy AI Assistant',
      text: aiResult.replyText,
      metaTag: autoResolved
        ? 'ai_auto_resolved'
        : aiResult.needsLiveAgent
        ? 'agent_escalated'
        : 'ai_saved_reply',
      createdAt: new Date(Date.now() + 100).toISOString(),
    });
  }

  const ticket: SupportTicketRecord = {
    id: generateSupportTicketId(),
    customerName: input.customerName.trim() || 'Subscriber',
    customerMobile: cleanMob,
    planName: input.planName?.trim() || undefined,
    category,
    priority,
    subject: resolvedSubject,
    status: initialStatus,
    deliveryContext: input.deliveryContext,
    messages,
    unreadForAdmin: initialStatus === 'resolved' ? 0 : 1,
    unreadForCustomer: 0,
    resolvedBy,
    escalatedToAgent,
    createdAt: nowIso,
    updatedAt: nowIso,
    resolvedAt,
  };

  const nextStore: SupportTicketStoreData = {
    ...store,
    tickets: sortTicketsForAdmin([ticket, ...store.tickets]).slice(0, MAX_TICKETS),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, ticket);

  if (initialStatus !== 'resolved') {
    try {
      await dispatchAdminNotification({
        category: category === 'delivery_delay' || category === 'missing_wrong_item' ? 'delivery' : 'complaint',
        priority,
        title: `${escalatedToAgent ? 'Agent Requested' : 'New Support Ticket'} (${ticket.id})`,
        message: `${ticket.customerName} (+91 ${cleanMob}): ${trimmedMsg.slice(0, 140)}`,
        createdBy: 'customer',
        dedupeKey: `ticket-new-${ticket.id}`,
        metadata: {
          customerName: ticket.customerName,
          customerMobile: cleanMob,
          planName: ticket.planName,
          ticketId: ticket.id,
          fullMessage: trimmedMsg,
          executiveName: input.deliveryContext?.executiveName,
          targetScreen: 'support-tickets',
        },
      });
    } catch {}
  }

  return ticket;
}

export async function appendSupportTicketMessage(input: {
  ticketId: string;
  sender: 'customer' | 'admin';
  senderName: string;
  text: string;
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const nowIso = new Date().toISOString();
  const cleanText = (input.text || '').trim();
  if (!cleanText) return existing;

  const adminOnline = isAdminAgentOnline(store.agentPresence);

  const nextMsg: SupportChatMessage = {
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    sender: input.sender,
    senderName: input.senderName.trim() || (input.sender === 'admin' ? 'Stuvvy Admin' : existing.customerName),
    text: cleanText,
    createdAt: nowIso,
  };

  const nextMessages = [...existing.messages, nextMsg];

  let nextStatus: SupportTicketStatus =
    input.sender === 'admin'
      ? 'admin_replied'
      : existing.status === 'resolved'
      ? 'open'
      : existing.status;
  let resolvedBy = input.sender === 'admin' ? undefined : existing.resolvedBy;
  let resolvedAt: string | undefined;
  let escalatedToAgent = existing.escalatedToAgent;
  let priority = existing.priority;

  if (input.sender === 'customer' && (!adminOnline || !existing.escalatedToAgent)) {
    const aiResult = resolveQuestionWithSavedAiReplies({
      category: existing.category,
      customerMessage: cleanText,
      deliveryContext: existing.deliveryContext,
      adminOnline,
    });

    if (!adminOnline && aiResult.canAutoResolve && !aiResult.needsLiveAgent && existing.status !== 'admin_replied') {
      nextStatus = 'resolved';
      resolvedBy = 'ai_assistant';
      resolvedAt = nowIso;
      nextMessages.push({
        id: `MSG-${Date.now() + 1}-AST`,
        sender: 'assistant',
        senderName: 'Stuvvy AI Assistant (Auto-Resolved)',
        text: aiResult.replyText,
        metaTag: 'ai_auto_resolved',
        createdAt: new Date(Date.now() + 80).toISOString(),
      });
    } else if (!adminOnline || aiResult.confidence !== 'low' || aiResult.needsLiveAgent) {
      if (aiResult.needsLiveAgent) {
        escalatedToAgent = true;
        nextStatus = 'open';
        if (priority === 'normal') priority = 'high';
      }
      if (!adminOnline || aiResult.needsLiveAgent || aiResult.confidence === 'high') {
        nextMessages.push({
          id: `MSG-${Date.now() + 1}-AST`,
          sender: 'assistant',
          senderName: 'Stuvvy AI Assistant',
          text: aiResult.replyText,
          metaTag: aiResult.needsLiveAgent ? 'agent_escalated' : 'ai_saved_reply',
          createdAt: new Date(Date.now() + 80).toISOString(),
        });
      }
    }
  }

  const updated: SupportTicketRecord = {
    ...existing,
    priority,
    status: nextStatus,
    messages: nextMessages,
    unreadForAdmin: input.sender === 'customer' && nextStatus !== 'resolved' ? (existing.unreadForAdmin || 0) + 1 : 0,
    unreadForCustomer: input.sender === 'admin' ? (existing.unreadForCustomer || 0) + 1 : 0,
    escalatedToAgent,
    closedByInactivity: false,
    resolvedBy: nextStatus === 'resolved' ? resolvedBy : undefined,
    updatedAt: nowIso,
    resolvedAt: nextStatus === 'resolved' ? resolvedAt : undefined,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
    ...store,
    tickets: sortTicketsForAdmin(nextTickets),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, updated);

  if (input.sender === 'customer' && nextStatus !== 'resolved') {
    try {
      await dispatchAdminNotification({
        category: existing.category === 'delivery_delay' || existing.category === 'missing_wrong_item' ? 'delivery' : 'complaint',
        priority: priority === 'urgent' ? 'urgent' : 'high',
        title: `${escalatedToAgent ? 'Live Agent Escalation' : 'Live Chat Message'} (${existing.id})`,
        message: `${existing.customerName}: ${cleanText.slice(0, 140)}`,
        createdBy: 'customer',
        metadata: {
          customerName: existing.customerName,
          customerMobile: existing.customerMobile,
          ticketId: existing.id,
          fullMessage: cleanText,
          targetScreen: 'support-tickets',
        },
      });
    } catch {}
  } else if (input.sender === 'admin') {
    try {
      await dispatchBulkCustomerNotifications([
        {
          customerMobile: existing.customerMobile,
          customerName: existing.customerName,
          category: 'announcement',
          title: `Stuvvy Admin replied on ${existing.id}`,
          message: cleanText.slice(0, 160),
          actionUrl: '/#support',
          createdBy: 'admin',
        },
      ]);
    } catch {}
  }

  return updated;
}

export async function escalateSupportTicketToAgent(input: {
  ticketId: string;
  customerName?: string;
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const nowIso = new Date().toISOString();
  const escalationMsg: SupportChatMessage = {
    id: `MSG-${Date.now()}-ESC`,
    sender: 'assistant',
    senderName: 'Stuvvy AI Assistant',
    text: 'Escalated straight to a Live Stuvvy Admin Agent. Coimbatore Kitchen Desk (+91 9344795832) has been alerted and will join this chat shortly.',
    metaTag: 'agent_escalated',
    createdAt: nowIso,
  };

  const updated: SupportTicketRecord = {
    ...existing,
    status: 'open',
    priority: 'urgent',
    escalatedToAgent: true,
    closedByInactivity: false,
    resolvedBy: undefined,
    resolvedAt: undefined,
    unreadForAdmin: (existing.unreadForAdmin || 0) + 1,
    messages: [...existing.messages, escalationMsg],
    updatedAt: nowIso,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
    ...store,
    tickets: sortTicketsForAdmin(nextTickets),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, updated);

  try {
    await dispatchAdminNotification({
      category: 'complaint',
      priority: 'urgent',
      title: `URGENT Agent Connect (${existing.id})`,
      message: `${input.customerName || existing.customerName} (+91 ${existing.customerMobile}) requested a live Admin agent.`,
      createdBy: 'customer',
      metadata: {
        customerName: existing.customerName,
        customerMobile: existing.customerMobile,
        ticketId: existing.id,
        targetScreen: 'support-tickets',
      },
    });
  } catch {}

  return updated;
}

export async function updateSupportTicketStatus(input: {
  ticketId: string;
  status: SupportTicketStatus;
  updatedBy: 'admin' | 'customer';
  closedByInactivity?: boolean;
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const nowIso = new Date().toISOString();

  const nextMessages = [...existing.messages];
  if (input.status === 'resolved' && input.closedByInactivity) {
    nextMessages.push({
      id: `MSG-${Date.now()}-IDLE`,
      sender: 'assistant',
      senderName: 'Stuvvy Support',
      text: 'Chat closed after inactivity. You can reopen this thread or raise a new ticket anytime.',
      metaTag: 'inactivity_closed',
      createdAt: nowIso,
    });
  }

  const updated: SupportTicketRecord = {
    ...existing,
    status: input.status,
    messages: nextMessages,
    updatedAt: nowIso,
    resolvedAt: input.status === 'resolved' ? nowIso : undefined,
    resolvedBy: input.status === 'resolved' ? input.updatedBy : undefined,
    closedByInactivity: Boolean(input.closedByInactivity),
    unreadForAdmin: input.updatedBy === 'admin' ? 0 : existing.unreadForAdmin,
    unreadForCustomer: input.updatedBy === 'admin' && input.status === 'resolved' ? (existing.unreadForCustomer || 0) + 1 : 0,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
    ...store,
    tickets: sortTicketsForAdmin(nextTickets),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, updated);

  if (input.updatedBy === 'admin' && input.status === 'resolved') {
    try {
      await dispatchBulkCustomerNotifications([
        {
          customerMobile: existing.customerMobile,
          customerName: existing.customerName,
          category: 'announcement',
          title: `Ticket Resolved (${existing.id})`,
          message: `Your ticket "${existing.subject}" was marked resolved by Stuvvy Admin. Reply anytime if you need more help.`,
          actionUrl: '/#support',
          createdBy: 'admin',
        },
      ]);
    } catch {}
  }

  return updated;
}

export async function markSupportTicketRead(input: {
  ticketId: string;
  reader: 'admin' | 'customer';
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const needUpdate =
    (input.reader === 'admin' && existing.unreadForAdmin > 0) ||
    (input.reader === 'customer' && existing.unreadForCustomer > 0);
  if (!needUpdate) return existing;

  const updated: SupportTicketRecord = {
    ...existing,
    unreadForAdmin: input.reader === 'admin' ? 0 : existing.unreadForAdmin,
    unreadForCustomer: input.reader === 'customer' ? 0 : existing.unreadForCustomer,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
    ...store,
    tickets: nextTickets,
    updatedAt: store.updatedAt,
  };

  await persistSupportTicketStore(nextStore, updated);
  return updated;
}

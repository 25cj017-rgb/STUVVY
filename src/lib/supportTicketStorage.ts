import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchGistJsonFile, patchGistJsonFile } from '@/lib/gistClient';
import { normalizeIndianMobile } from '@/lib/authSession';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';
import { dispatchBulkCustomerNotifications } from '@/lib/notificationStorage';
import {
  SUPPORT_CATEGORY_CONFIG,
  SupportChatMessage,
  SupportDeliveryContext,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
  buildInstantSupportAssistantReply,
  generateSupportTicketId,
  inferSupportCategoryFromText,
  sortTicketsForAdmin,
} from '@/utils/supportTicketUtils';

export interface SupportTicketStoreData {
  tickets: SupportTicketRecord[];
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
const MAX_TICKETS = 400;

declare global {
  // eslint-disable-next-line no-var
  var __stuvvySupportTicketsStore: SupportTicketStoreData | undefined;
}

async function fetchTicketsFromUpstash(): Promise<SupportTicketRecord[] | null> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/hgetall/${UPSTASH_HASH_KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.result;
    if (!raw) return [];
    const list: SupportTicketRecord[] = [];
    if (Array.isArray(raw)) {
      for (let i = 0; i < raw.length; i += 2) {
        try {
          const parsed = JSON.parse(raw[i + 1]);
          if (parsed?.id) list.push(parsed);
        } catch {}
      }
    } else if (typeof raw === 'object') {
      for (const val of Object.values(raw)) {
        try {
          const parsed = typeof val === 'string' ? JSON.parse(val) : (val as SupportTicketRecord);
          if (parsed?.id) list.push(parsed);
        } catch {}
      }
    }
    return list;
  } catch {
    return null;
  }
}

async function saveSingleTicketToUpstash(ticket: SupportTicketRecord): Promise<boolean> {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const res = await fetch(`${UPSTASH_URL}/hset/${UPSTASH_HASH_KEY}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ [ticket.id]: JSON.stringify(ticket) }),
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

export async function getSupportTicketStore(): Promise<SupportTicketStoreData> {
  const candidates: SupportTicketRecord[][] = [];

  const upstashList = await fetchTicketsFromUpstash();
  if (upstashList) {
    candidates.push(upstashList);
  }

  if (GIST_ID) {
    const gistStore = await fetchGistJsonFile<SupportTicketStoreData>({
      gistId: GIST_ID,
      token: GITHUB_TOKEN,
      fileName: GIST_FILENAME,
    });
    if (gistStore && Array.isArray(gistStore.tickets)) {
      candidates.push(gistStore.tickets);
    }
  }

  for (const p of [TMP_TICKETS_PATH, REPO_TICKETS_PATH]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (parsed && Array.isArray(parsed.tickets)) {
          candidates.push(parsed.tickets);
        }
      }
    } catch {}
  }

  if (globalThis.__stuvvySupportTicketsStore?.tickets) {
    candidates.push(globalThis.__stuvvySupportTicketsStore.tickets);
  }

  const merged = mergeTicketLists(candidates);
  const store: SupportTicketStoreData = {
    tickets: merged,
    updatedAt: new Date().toISOString(),
  };
  globalThis.__stuvvySupportTicketsStore = store;
  return store;
}

async function persistSupportTicketStore(
  store: SupportTicketStoreData,
  changedTicket?: SupportTicketRecord
): Promise<void> {
  globalThis.__stuvvySupportTicketsStore = store;

  const ops: Array<Promise<unknown>> = [];
  if (changedTicket) {
    ops.push(saveSingleTicketToUpstash(changedTicket));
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

  const category: SupportTicketCategory =
    input.category && SUPPORT_CATEGORY_CONFIG[input.category]
      ? input.category
      : inferSupportCategoryFromText(`${input.subject || ''} ${input.message}`);

  const cfg = SUPPORT_CATEGORY_CONFIG[category];
  const priority: SupportTicketPriority = input.priority || cfg.defaultPriority;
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

  if (input.includeAssistantGreeting !== false) {
    const assistantText = buildInstantSupportAssistantReply({
      category,
      customerMessage: trimmedMsg,
      customerName: input.customerName,
      deliveryContext: input.deliveryContext,
    });
    messages.push({
      id: `MSG-${Date.now() + 1}-AST`,
      sender: 'assistant',
      senderName: 'Stuvvy Kitchen Assistant',
      text: assistantText,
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
    status: 'open',
    deliveryContext: input.deliveryContext,
    messages,
    unreadForAdmin: 1,
    unreadForCustomer: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextStore: SupportTicketStoreData = {
    tickets: sortTicketsForAdmin([ticket, ...store.tickets]).slice(0, MAX_TICKETS),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, ticket);

  try {
    await dispatchAdminNotification({
      category: category === 'delivery_delay' || category === 'missing_wrong_item' ? 'delivery' : 'complaint',
      priority,
      title: `New Support Ticket (${ticket.id})`,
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

  return ticket;
}

export async function appendSupportTicketMessage(input: {
  ticketId: string;
  sender: 'customer' | 'admin';
  senderName: string;
  text: string;
  includeAssistantAutoReply?: boolean;
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const nowIso = new Date().toISOString();
  const cleanText = (input.text || '').trim();
  if (!cleanText) return existing;

  const nextMsg: SupportChatMessage = {
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    sender: input.sender,
    senderName: input.senderName.trim() || (input.sender === 'admin' ? 'Stuvvy Admin' : existing.customerName),
    text: cleanText,
    createdAt: nowIso,
  };

  const nextMessages = [...existing.messages, nextMsg];

  if (
    input.sender === 'customer' &&
    input.includeAssistantAutoReply &&
    existing.status !== 'admin_replied'
  ) {
    const quickContext = buildInstantSupportAssistantReply({
      category: existing.category,
      customerMessage: cleanText,
      customerName: existing.customerName,
      deliveryContext: existing.deliveryContext,
    });
    nextMessages.push({
      id: `MSG-${Date.now() + 1}-AST`,
      sender: 'assistant',
      senderName: 'Stuvvy Kitchen Assistant',
      text: quickContext,
      createdAt: new Date(Date.now() + 80).toISOString(),
    });
  }

  const nextStatus: SupportTicketStatus =
    input.sender === 'admin'
      ? 'admin_replied'
      : existing.status === 'resolved'
      ? 'open'
      : existing.status;

  const updated: SupportTicketRecord = {
    ...existing,
    status: nextStatus,
    messages: nextMessages,
    unreadForAdmin: input.sender === 'customer' ? (existing.unreadForAdmin || 0) + 1 : 0,
    unreadForCustomer: input.sender === 'admin' ? (existing.unreadForCustomer || 0) + 1 : 0,
    updatedAt: nowIso,
    resolvedAt: undefined,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
    tickets: sortTicketsForAdmin(nextTickets),
    updatedAt: nowIso,
  };

  await persistSupportTicketStore(nextStore, updated);

  if (input.sender === 'customer') {
    try {
      await dispatchAdminNotification({
        category: existing.category === 'delivery_delay' || existing.category === 'missing_wrong_item' ? 'delivery' : 'complaint',
        priority: existing.priority === 'urgent' ? 'urgent' : 'high',
        title: `Live Chat Message (${existing.id})`,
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
  } else {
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

export async function updateSupportTicketStatus(input: {
  ticketId: string;
  status: SupportTicketStatus;
  updatedBy: 'admin' | 'customer';
}): Promise<SupportTicketRecord | null> {
  const store = await getSupportTicketStore();
  const idx = store.tickets.findIndex((t) => t.id === input.ticketId);
  if (idx < 0) return null;

  const existing = store.tickets[idx];
  const nowIso = new Date().toISOString();

  const updated: SupportTicketRecord = {
    ...existing,
    status: input.status,
    updatedAt: nowIso,
    resolvedAt: input.status === 'resolved' ? nowIso : undefined,
    unreadForAdmin: input.updatedBy === 'admin' ? 0 : existing.unreadForAdmin,
    unreadForCustomer: input.updatedBy === 'admin' && input.status === 'resolved' ? (existing.unreadForCustomer || 0) + 1 : 0,
  };

  const nextTickets = [...store.tickets];
  nextTickets[idx] = updated;

  const nextStore: SupportTicketStoreData = {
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
    tickets: nextTickets,
    updatedAt: store.updatedAt,
  };

  await persistSupportTicketStore(nextStore, updated);
  return updated;
}

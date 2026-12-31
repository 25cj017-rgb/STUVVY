'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Plus,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  Truck,
  RefreshCw,
  Ticket,
  ShieldCheck,
  RotateCcw,
  X,
  Headphones,
  Bot,
  Clock,
  MessageSquare,
  Search,
  UtensilsCrossed,
  CalendarClock,
  Receipt,
  MapPin,
  PackageX,
  Copy,
  Check,
  Phone,
} from 'lucide-react';
import {
  CUSTOMER_SAVED_CHAT_QUESTIONS,
  SUPPORT_CATEGORY_CONFIG,
  SupportDeliveryContext,
  SupportTicketCategory,
  SupportTicketRecord,
  SupportTicketStatus,
} from '@/utils/supportTicketUtils';

interface CustomerSupportTicketWidgetProps {
  customerName?: string;
  customerMobile?: string;
  planName?: string;
  deliveryContext?: SupportDeliveryContext;
  initialCategory?: SupportTicketCategory;
  onUnreadChange?: (unreadCount: number) => void;
  onRequestCloseWindow?: () => void;
  compact?: boolean;
  externalOpenModalSignal?: number;
  onPresenceChange?: (agentOnline: boolean) => void;
}

const STATUS_BADGE: Record<SupportTicketStatus, { label: string; className: string }> = {
  open: {
    label: 'Open',
    className: 'bg-[#FDF6E7] text-[#8C5B12] border-[#F0D9A8]',
  },
  admin_replied: {
    label: 'Admin Replied',
    className: 'bg-[#EEF6F1] text-[#0D2F22] border-[#C4DFCF]',
  },
  in_progress: {
    label: 'In Progress',
    className: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-[#F4EFE4] text-[#4F5E56] border-[#EAE2D3]',
  },
};

function formatTimeIst(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCategoryIcon(cat: SupportTicketCategory, className = 'w-5 h-5') {
  switch (cat) {
    case 'delivery_delay':
      return <Truck className={className} />;
    case 'missing_wrong_item':
      return <PackageX className={className} />;
    case 'food_quality':
      return <UtensilsCrossed className={className} />;
    case 'pause_plan':
      return <CalendarClock className={className} />;
    case 'payment_receipt':
      return <Receipt className={className} />;
    case 'address_box':
      return <MapPin className={className} />;
    default:
      return <Headphones className={className} />;
  }
}

const INACTIVITY_WARN_MS = 3 * 60 * 1000;
const INACTIVITY_AUTO_CLOSE_MS = 5 * 60 * 1000;

export const CustomerSupportTicketWidget: React.FC<CustomerSupportTicketWidgetProps> = ({
  customerName = '',
  customerMobile = '',
  planName,
  deliveryContext,
  initialCategory,
  onUnreadChange,
  onRequestCloseWindow,
  compact = false,
  externalOpenModalSignal = 0,
  onPresenceChange,
}) => {
  const [guestName, setGuestName] = useState(customerName);
  const [guestMobile, setGuestMobile] = useState(customerMobile);

  useEffect(() => {
    if (customerName) {
      setGuestName(customerName);
    } else if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('stuvvy_support_guest_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.name) setGuestName(String(parsed.name));
        }
      } catch {}
    }
  }, [customerName]);
  useEffect(() => {
    if (customerMobile) {
      setGuestMobile(customerMobile);
    } else if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('stuvvy_support_guest_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.mobile) setGuestMobile(String(parsed.mobile));
        }
      } catch {}
    }
  }, [customerMobile]);

  const cleanMob = (guestMobile || '').replace(/\D/g, '').slice(-10);

  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [agentOnline, setAgentOnline] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [syncSpinning, setSyncSpinning] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Split-panel filters & search
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'resolved'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal & Window states
  const [showNewTicketModal, setShowNewTicketModal] = useState<boolean>(false);
  const [isChatMinimized, setIsChatMinimized] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  // Composer & Form fields
  const [category, setCategory] = useState<SupportTicketCategory>(
    initialCategory || (deliveryContext ? 'delivery_delay' : 'general')
  );
  const [subject, setSubject] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [chatReplyInput, setChatReplyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [showTypingIndicator, setShowTypingIndicator] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const [lastActivityTs, setLastActivityTs] = useState<number>(() => Date.now());
  const [idleWarningVisible, setIdleWarningVisible] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2500);
  }, []);

  useEffect(() => {
    if (externalOpenModalSignal > 0) {
      setIsChatMinimized(false);
      setShowNewTicketModal(true);
    }
  }, [externalOpenModalSignal]);

  const touchActivity = () => {
    setLastActivityTs(Date.now());
    setIdleWarningVisible(false);
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterMode === 'open' && t.status === 'resolved') return false;
      if (filterMode === 'resolved' && t.status !== 'resolved') return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        (t.messages[t.messages.length - 1]?.text || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, filterMode, searchQuery]);

  // Always start on a fresh New Chat Space on load; user must click a log to view/resume past chats.
  const activeTicket = useMemo(
    () => (selectedTicketId ? tickets.find((t) => t.id === selectedTicketId) || null : null),
    [tickets, selectedTicketId]
  );

  const fetchTickets = useCallback(
    async (silent = true) => {
      if (!silent) {
        setLoading(true);
        setSyncSpinning(true);
      }
      try {
        const qs = /^[6-9]\d{9}$/.test(cleanMob) ? `?mobile=${encodeURIComponent(cleanMob)}` : '';
        const res = await fetch(`/api/support-tickets${qs}`, { cache: 'no-store' });
        const json = await res.json();
        if (json?.success) {
          if (typeof json.agentOnline === 'boolean') {
            setAgentOnline(json.agentOnline);
            onPresenceChange?.(json.agentOnline);
          }
          if (Array.isArray(json.tickets)) {
            setTickets(json.tickets);
            onUnreadChange?.(Number(json.unreadCustomerTotal || 0));
            setSelectedTicketId((prev) =>
              prev && json.tickets.some((t: SupportTicketRecord) => t.id === prev) ? prev : null
            );
          }
        }
      } catch {
      } finally {
        if (!silent) {
          setLoading(false);
          setTimeout(() => setSyncSpinning(false), 350);
        }
      }
    },
    [cleanMob, onPresenceChange, onUnreadChange]
  );

  useEffect(() => {
    fetchTickets(false);
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchTickets(true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [fetchTickets]);

  useEffect(() => {
    if (!activeTicket || !activeTicket.unreadForCustomer) return;
    fetch('/api/support-tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'mark_read',
        ticketId: activeTicket.id,
        reader: 'customer',
      }),
    })
      .then(() => {
        setTickets((prev) =>
          prev.map((t) => (t.id === activeTicket.id ? { ...t, unreadForCustomer: 0 } : t))
        );
      })
      .catch(() => {});
  }, [activeTicket?.id, activeTicket?.unreadForCustomer]);

  useEffect(() => {
    if (activeTicket?.messages?.length || showTypingIndicator) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeTicket?.messages?.length, showTypingIndicator]);

  const handleCloseChatSession = useCallback(
    async (opts?: { resolveTicket?: boolean; dueToInactivity?: boolean }) => {
      const resolveTicket = opts?.resolveTicket ?? false;
      if (resolveTicket && activeTicket && activeTicket.status !== 'resolved') {
        try {
          const res = await fetch('/api/support-tickets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'update_status',
              ticketId: activeTicket.id,
              status: 'resolved',
              updatedBy: 'customer',
              closedByInactivity: Boolean(opts?.dueToInactivity),
            }),
          });
          const json = await res.json();
          if (json?.success && json?.ticket) {
            setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
            showToast(`Ticket ${json.ticket.id} closed cleanly`);
          }
        } catch {}
      }
      setIdleWarningVisible(false);
      if (onRequestCloseWindow) {
        onRequestCloseWindow();
      } else {
        setIsChatMinimized(true);
      }
    },
    [activeTicket, onRequestCloseWindow, showToast]
  );

  useEffect(() => {
    if (
      isChatMinimized ||
      showNewTicketModal ||
      !activeTicket ||
      activeTicket.status === 'resolved'
    ) {
      setIdleWarningVisible(false);
      return;
    }

    const tick = setInterval(() => {
      const elapsed = Date.now() - lastActivityTs;
      if (elapsed >= INACTIVITY_AUTO_CLOSE_MS) {
        handleCloseChatSession({ resolveTicket: true, dueToInactivity: true });
      } else if (elapsed >= INACTIVITY_WARN_MS) {
        setIdleWarningVisible(true);
      }
    }, 15_000);

    return () => clearInterval(tick);
  }, [isChatMinimized, showNewTicketModal, activeTicket, lastActivityTs, handleCloseChatSession]);

  const handleCreateTicket = async (
    e?: React.FormEvent,
    quickText?: string,
    quickCat?: SupportTicketCategory
  ) => {
    e?.preventDefault();
    touchActivity();
    setErrorBanner('');

    const textToSend = (quickText ?? messageInput).trim();
    const catToUse = quickCat ?? category;

    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      setErrorBanner('Please enter your 10-digit mobile number first.');
      return;
    }
    if (!textToSend) {
      setErrorBanner('Please enter your question or issue details.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_ticket',
          customerName: guestName.trim() || 'Subscriber',
          customerMobile: cleanMob,
          planName,
          category: catToUse,
          subject: subject.trim() || undefined,
          message: textToSend,
          deliveryContext,
          includeAssistantGreeting: true,
        }),
      });
      const json = await res.json();
      if (!json?.success || !json?.ticket) {
        setErrorBanner(json?.error || 'Could not create ticket right now.');
        return;
      }

      if (typeof json.agentOnline === 'boolean') {
        setAgentOnline(json.agentOnline);
        onPresenceChange?.(json.agentOnline);
      }
      if (typeof window !== 'undefined' && /^[6-9]\d{9}$/.test(cleanMob)) {
        try {
          localStorage.setItem(
            'stuvvy_support_guest_v1',
            JSON.stringify({ name: guestName.trim() || 'Subscriber', mobile: cleanMob })
          );
        } catch {}
      }
      setTickets((prev) => [json.ticket, ...prev]);
      setSelectedTicketId(json.ticket.id);
      setShowNewTicketModal(false);
      setIsChatMinimized(false);
      setFilterMode('all');
      setSubject('');
      setMessageInput('');
      showToast(`Ticket ${json.ticket.id} created`);
    } catch {
      setErrorBanner('Network error while creating ticket. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendChatReply = async (e?: React.FormEvent, quickText?: string) => {
    e?.preventDefault();
    const text = (quickText ?? chatReplyInput).trim();
    if (!activeTicket || !text || sendingReply) return;

    touchActivity();
    if (!quickText) setChatReplyInput('');
    setSendingReply(true);
    setShowTypingIndicator(true);
    setErrorBanner('');

    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_message',
          ticketId: activeTicket.id,
          sender: 'customer',
          senderName: guestName.trim() || activeTicket.customerName,
          customerMobile: cleanMob,
          text,
        }),
      });
      const json = await res.json();
      if (json?.success && json?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
      } else {
        setErrorBanner(json?.error || 'Could not send message.');
        if (!quickText) setChatReplyInput(text);
      }
    } catch {
      setErrorBanner('Network error while sending reply.');
      if (!quickText) setChatReplyInput(text);
    } finally {
      setShowTypingIndicator(false);
      setSendingReply(false);
    }
  };

  const handleEscalateToAgent = async () => {
    if (!activeTicket || escalating) return;
    touchActivity();
    setEscalating(true);
    setShowTypingIndicator(true);
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'escalate_to_agent',
          ticketId: activeTicket.id,
          customerName: guestName.trim() || activeTicket.customerName,
        }),
      });
      const json = await res.json();
      if (json?.success && json?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
        showToast('Escalated straight to Live Stuvvy Admin');
      }
    } catch {
      setErrorBanner('Could not escalate right now. Call +91 9344795832 directly.');
    } finally {
      setShowTypingIndicator(false);
      setEscalating(false);
    }
  };

  const handleUpdateTicketStatus = async (status: SupportTicketStatus) => {
    if (!activeTicket) return;
    touchActivity();
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          ticketId: activeTicket.id,
          status,
          updatedBy: 'customer',
        }),
      });
      const json = await res.json();
      if (json?.success && json?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
        showToast(
          status === 'resolved'
            ? `Ticket ${json.ticket.id} marked resolved`
            : `Ticket ${json.ticket.id} reopened`
        );
      }
    } catch {}
  };

  const handleCopyTicketId = (tid: string) => {
    navigator.clipboard?.writeText(tid).catch(() => {});
    setCopiedId(true);
    showToast(`Copied ${tid}`);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const visibleQuickQuestions = deliveryContext
    ? [
        {
          label: 'Delivery ETA?',
          category: 'delivery_delay' as SupportTicketCategory,
          text: `Checking live status for my ${deliveryContext.mealSession || 'meal'} delivery. What is the ETA?`,
        },
        ...CUSTOMER_SAVED_CHAT_QUESTIONS.slice(1),
      ]
    : CUSTOMER_SAVED_CHAT_QUESTIONS;

  if (isChatMinimized) {
    return (
      <div className="rounded-3xl border border-[#EAE2D3] bg-[#FAF6EE] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#0D2F22] text-[#D99B26] flex items-center justify-center shrink-0 shadow-xs">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#0D2F22]">Support Chat Closed</div>
            <div className="text-xs text-[#4F5E56]">
              {tickets.length > 0
                ? `${tickets.length} ticket${tickets.length > 1 ? 's' : ''} in your history. Reopen or message AI / Live Admin anytime.`
                : 'Need help with a meal order or delivery? Open support anytime.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setIsChatMinimized(false);
              touchActivity();
            }}
            className="px-4 py-2 rounded-full bg-[#0D2F22] hover:bg-[#164633] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#D99B26]" />
            <span>Reopen Support Chat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsChatMinimized(false);
              setShowNewTicketModal(true);
              touchActivity();
            }}
            className="px-4 py-2 rounded-full bg-[#D99B26] hover:bg-[#e5a833] text-[#0D2F22] text-xs font-bold cursor-pointer transition-colors"
          >
            + Raise New Ticket
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-3.5 text-left">
      {/* Subtle Non-Intrusive Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[120] inline-flex items-center gap-2 rounded-2xl bg-[#0D2F22] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="w-4 h-4 text-[#D99B26] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorBanner && (
        <div className="px-4 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* SPLIT-PANEL SUPPORT HUB */}
      <section className="rounded-3xl border border-[#EAE2D3] bg-white shadow-[0_20px_50px_-22px_rgba(13,47,34,0.12)] overflow-hidden">
        {/* Top Presence & Control Strip in Compact Mode or Dashboard */}
        {!compact && tickets.length === 0 && (
          <div className="px-5 sm:px-6 py-3.5 bg-[#FAF6EE]/80 border-b border-[#EAE2D3] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              {agentOnline ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF6F1] border border-[#C4DFCF] text-[#0D2F22] text-[11px] font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live Admin Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF6E7] border border-[#F0D9A8] text-[#8C5B12] text-[11px] font-bold">
                  <Bot className="w-3.5 h-3.5 text-[#D99B26]" />
                  <span>Stuvvy AI Instant Desk</span>
                </span>
              )}
              <span className="text-xs font-semibold text-[#4F5E56]">
                Ask a quick question or raise a ticket below
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewTicketModal(true)}
                className="px-4 py-1.5 rounded-full bg-[#D99B26] hover:bg-[#e5a833] text-[#0D2F22] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Raise New Ticket</span>
              </button>
              <button
                type="button"
                onClick={() => handleCloseChatSession({ resolveTicket: false })}
                className="px-3 py-1.5 rounded-full bg-white border border-[#EAE2D3] hover:border-red-200 text-xs font-semibold text-[#4F5E56] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close Chat</span>
              </button>
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 ${tickets.length > 0 && !compact ? 'lg:grid-cols-12 min-h-[580px]' : ''}`}>
          {/* LEFT SIDEBAR: Saved Chat Logs */}
          {tickets.length > 0 && (
            <aside
              className={`${
                compact ? 'border-b border-[#EAE2D3] p-3.5' : 'lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EAE2D3] p-4 sm:p-5'
              } bg-[#FAF6EE]/65 flex flex-col gap-3`}
            >
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="font-heading text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0D2F22]">
                  Chat Logs ({filteredTickets.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(null);
                      setIsChatMinimized(false);
                      touchActivity();
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                      selectedTicketId === null
                        ? 'bg-[#D99B26] text-[#0D2F22] shadow-xs'
                        : 'bg-[#0D2F22] hover:bg-[#164633] text-white'
                    }`}
                  >
                    <Plus className={`w-3 h-3 ${selectedTicketId === null ? 'text-[#0D2F22]' : 'text-[#D99B26]'}`} />
                    <span>New Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      fetchTickets(false);
                      showToast('Synced with Stuvvy Kitchen Desk');
                    }}
                    title="Sync tickets"
                    className="inline-flex items-center gap-1 rounded-full border border-[#EAE2D3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F5E56] hover:text-[#0D2F22] hover:border-[#C4DFCF] transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 transition-transform duration-500 ${syncSpinning || loading ? 'animate-spin' : ''}`} />
                    <span>Sync</span>
                  </button>
                </div>
              </div>

              {!compact && (
                <>
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#7D8B83] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search ticket ID or topic..."
                      className="w-full rounded-2xl border border-[#EAE2D3] bg-white pl-10 pr-3.5 py-2.5 text-xs font-medium text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:border-[#0D2F22]/45 transition"
                    />
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'open', label: 'Open' },
                        { id: 'resolved', label: 'Resolved' },
                      ] as const
                    ).map((f) => {
                      const active = filterMode === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFilterMode(f.id)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                            active
                              ? 'bg-[#0D2F22] text-white'
                              : 'bg-white border border-[#EAE2D3] text-[#4F5E56] hover:text-[#0D2F22]'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Tickets Stream */}
              <div className={`space-y-2 overflow-y-auto pr-1 ${compact ? 'max-h-32' : 'max-h-[430px]'}`}>
                {filteredTickets.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#EAE2D3] bg-white/75 p-5 text-center text-xs text-[#7D8B83]">
                    No tickets match this filter.
                  </div>
                ) : (
                  filteredTickets.map((t) => {
                    const isSelected = activeTicket?.id === t.id;
                    const badge = STATUS_BADGE[t.status] || STATUS_BADGE.open;
                    const isResolved = t.status === 'resolved';
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTicketId(t.id);
                          touchActivity();
                        }}
                        className={`w-full text-left rounded-2xl border p-3.5 block cursor-pointer transition-all ${
                          isSelected
                            ? 'stuvvy-ticket-active'
                            : 'bg-white/85 border-[#EAE2D3] hover:bg-white hover:border-[#C4DFCF]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-[#B87D14] truncate">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isResolved ? 'bg-slate-400' : 'bg-emerald-500 animate-pulse'
                              }`}
                            />
                            <span>{t.id}</span>
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {t.unreadForCustomer > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold">
                                {t.unreadForCustomer}
                              </span>
                            )}
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                        </div>

                        <div className="font-heading font-bold text-[13.5px] text-[#12211A] truncate">
                          {t.subject}
                        </div>

                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#4F5E56] truncate flex-1">
                            {t.messages[t.messages.length - 1]?.text || ''}
                          </span>
                          <span className="font-mono text-[10px] text-[#7D8B83] shrink-0">
                            {formatTimeIst(t.updatedAt)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>
          )}

          {/* RIGHT MAIN PANEL: New Chat Space (default) or Selected Chat Log */}
          <div
            className={`${
              tickets.length > 0 && !compact
                ? `lg:col-span-8 ${activeTicket ? 'h-[610px]' : 'min-h-[580px]'}`
                : 'col-span-full w-full'
            } flex flex-col bg-white`}
          >
            {activeTicket ? (
              <>
                {/* Crisp Chat Top Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] px-4 sm:px-6 py-3.5 bg-white shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex w-11 h-11 shrink-0 items-center justify-center rounded-2xl bg-[#0D2F22] text-[#D99B26] shadow-xs">
                      {getCategoryIcon(activeTicket.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <button
                          type="button"
                          onClick={() => handleCopyTicketId(activeTicket.id)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#B87D14] hover:text-[#0D2F22] cursor-pointer"
                          title="Copy Ticket ID"
                        >
                          <span>{activeTicket.id}</span>
                          {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-60" />}
                        </button>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                            (STATUS_BADGE[activeTicket.status] || STATUS_BADGE.open).className
                          }`}
                        >
                          {(STATUS_BADGE[activeTicket.status] || STATUS_BADGE.open).label}
                        </span>
                        {agentOnline ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF6F1] border border-[#C4DFCF] px-2 py-0.5 text-[10px] font-semibold text-[#0D2F22]">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Live Admin</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF6E7] border border-[#F0D9A8] px-2 py-0.5 text-[10px] font-semibold text-[#8C5B12]">
                            <Bot className="w-3 h-3" />
                            <span>AI Instant</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-heading text-base sm:text-lg font-extrabold text-[#12211A] truncate">
                        {activeTicket.subject}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTicketId(null);
                        touchActivity();
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#F0D9A8] bg-[#FDF6E7] hover:bg-[#D99B26] px-3 py-2 text-xs font-bold text-[#0D2F22] transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Chat</span>
                    </button>
                    {activeTicket.status === 'resolved' ? (
                      <button
                        type="button"
                        onClick={() => handleUpdateTicketStatus('open')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#F0D9A8] bg-[#FDF6E7] px-3.5 py-2 text-xs font-bold text-[#0D2F22] hover:bg-[#D99B26] transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reopen Chat</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCloseChatSession({ resolveTicket: true })}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C4DFCF] bg-[#EEF6F1] px-3.5 py-2 text-xs font-bold text-[#0D2F22] hover:bg-[#0D2F22] hover:text-white transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>End &amp; Close</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCloseChatSession({ resolveTicket: false })}
                      className="inline-flex items-center gap-1 rounded-full border border-[#EAE2D3] bg-white hover:bg-red-50 hover:border-red-200 px-3 py-2 text-xs font-semibold text-[#4F5E56] hover:text-red-700 transition cursor-pointer"
                      title="Close Chat Window"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Close</span>
                    </button>
                  </div>
                </div>

                {/* Live Delivery Context Strip */}
                {activeTicket.deliveryContext?.mealSession && (
                  <div className="px-5 py-2 bg-[#EEF6F1] border-b border-[#C4DFCF] text-[11px] text-[#0D2F22] font-semibold flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#D99B26]" />
                      <span>
                        Tracking <strong>{activeTicket.deliveryContext.mealSession}</strong>
                        {activeTicket.deliveryContext.executiveName
                          ? ` • Rider: ${activeTicket.deliveryContext.executiveName}`
                          : ''}
                        {activeTicket.deliveryContext.etaMinutes
                          ? ` • ETA ~${activeTicket.deliveryContext.etaMinutes}m`
                          : ''}
                      </span>
                    </span>
                    {activeTicket.deliveryContext.executiveMobile && (
                      <a
                        href={`tel:+91${activeTicket.deliveryContext.executiveMobile}`}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-[#C4DFCF] px-2.5 py-0.5 text-[10px] font-bold text-[#0D2F22] hover:bg-[#0D2F22] hover:text-white transition"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Call Rider</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Inactivity Prompt Bar */}
                {idleWarningVisible && activeTicket.status !== 'resolved' && (
                  <div className="px-5 py-2.5 bg-[#FDF6E7] border-b border-[#F0D9A8] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#8C5B12]">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>No recent activity in this chat. Close chat cleanly?</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCloseChatSession({ resolveTicket: true, dueToInactivity: true })}
                        className="px-3 py-1 rounded-full bg-[#0D2F22] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Close Chat
                      </button>
                      <button
                        type="button"
                        onClick={touchActivity}
                        className="px-3 py-1 rounded-full bg-white border border-[#F0D9A8] text-[#8C5B12] text-[11px] font-bold cursor-pointer"
                      >
                        Keep Open
                      </button>
                    </div>
                  </div>
                )}

                {/* Message Stream */}
                <div className={`flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 bg-[#FAF6EE]/45 ${compact ? 'max-h-[280px] min-h-[210px]' : 'min-h-[280px]'}`}>
                  {activeTicket.messages.map((msg, idx) => {
                    const isCust = msg.sender === 'customer';
                    const isAdmin = msg.sender === 'admin';
                    const isLatestAssistant = !isCust && !isAdmin && idx === activeTicket.messages.length - 1;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCust ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          {isAdmin ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0D2F22]">
                              <span className="inline-flex w-4 h-4 items-center justify-center rounded-full bg-[#EEF6F1] text-[#0D2F22]">
                                <ShieldCheck className="w-2.5 h-2.5" />
                              </span>
                              <span>{msg.senderName}</span>
                            </span>
                          ) : !isCust ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B87D14]">
                              <span className="inline-flex w-4 h-4 items-center justify-center rounded-full bg-[#FDF6E7] text-[#D99B26]">
                                <Sparkles className="w-2.5 h-2.5" />
                              </span>
                              <span>{msg.senderName}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-[#12211A]">You</span>
                          )}
                          <span className="font-mono text-[10px] text-[#7D8B83]">
                            • {formatTimeIst(msg.createdAt)}
                          </span>
                        </div>

                        <div
                          className={`max-w-[85%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed shadow-[0_4px_16px_-6px_rgba(13,47,34,0.08)] ${
                            isCust
                              ? 'bg-[#0D2F22] text-white rounded-tr-xs'
                              : isAdmin
                              ? 'bg-[#EEF6F1] border border-[#C4DFCF] text-[#12211A] rounded-tl-xs font-medium'
                              : 'bg-[#FDF6E7] border border-[#F0D9A8] text-[#12211A] rounded-tl-xs'
                          }`}
                        >
                          {msg.text}
                        </div>

                        {isLatestAssistant && msg.metaTag !== 'inactivity_closed' && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {activeTicket.status !== 'resolved' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateTicketStatus('resolved')}
                                className="px-3 py-1 rounded-full bg-[#EEF6F1] hover:bg-[#0D2F22] border border-[#C4DFCF] text-[11px] font-bold text-[#0D2F22] hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>This Solved My Query</span>
                              </button>
                            )}
                            {!activeTicket.escalatedToAgent && (
                              <button
                                type="button"
                                disabled={escalating}
                                onClick={handleEscalateToAgent}
                                className="px-3 py-1 rounded-full bg-white hover:bg-[#FDF6E7] border border-[#F0D9A8] text-[11px] font-bold text-[#8C5B12] inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Headphones className="w-3 h-3" />
                                <span>
                                  {escalating
                                    ? 'Connecting Live Agent...'
                                    : activeTicket.status === 'resolved'
                                    ? 'Not Resolved? Connect to Live Agent'
                                    : 'Connect to Live Agent Now'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Typing Indicator */}
                  {showTypingIndicator && (
                    <div className="flex items-center gap-2 pl-1">
                      <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#F0D9A8] bg-[#FDF6E7] px-4 py-2.5 shadow-xs">
                        <span className="text-[11px] font-semibold text-[#B87D14] mr-1">
                          Stuvvy AI is responding
                        </span>
                        <span className="stuvvy-typing-dot stuvvy-typing-dot-1" />
                        <span className="stuvvy-typing-dot stuvvy-typing-dot-2" />
                        <span className="stuvvy-typing-dot" />
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Questions + Sleek Pill Composer */}
                <div className="border-t border-[#EAE2D3] bg-white px-4 sm:px-6 pt-3 pb-4 space-y-2.5 shrink-0">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {visibleQuickQuestions.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        disabled={sendingReply}
                        onClick={() => handleSendChatReply(undefined, qp.text)}
                        className="shrink-0 rounded-full border border-[#EAE2D3] bg-[#FAF6EE]/90 px-3.5 py-1.5 text-xs font-semibold text-[#12211A] hover:border-[#0D2F22] hover:bg-[#EEF6F1] hover:text-[#0D2F22] transition cursor-pointer"
                      >
                        + {qp.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={(e) => handleSendChatReply(e)} className="flex items-center gap-2.5">
                    <input
                      type="text"
                      value={chatReplyInput}
                      onChange={(e) => {
                        setChatReplyInput(e.target.value);
                        touchActivity();
                      }}
                      placeholder={
                        agentOnline
                          ? 'Message Live Stuvvy Kitchen Admin...'
                          : 'Ask Stuvvy AI Instant Desk or message Kitchen Admin...'
                      }
                      className="flex-1 min-w-0 rounded-full border border-[#EAE2D3] bg-[#FAF6EE]/70 px-5 py-3 text-xs sm:text-sm text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#0D2F22]/50 transition"
                    />
                    <button
                      type="submit"
                      disabled={!chatReplyInput.trim() || sendingReply}
                      className="inline-flex items-center gap-2 rounded-full bg-[#0D2F22] hover:bg-[#164633] disabled:opacity-50 px-5 py-3 text-xs sm:text-sm font-semibold text-white shadow-xs transition cursor-pointer shrink-0"
                    >
                      <span>{sendingReply ? 'Sending' : 'Send'}</span>
                      <Send className="w-4 h-4 text-[#D99B26]" />
                    </button>
                  </form>
                </div>
              </>
            ) : (
              /* Clean Inline Start-Ticket Card when user has 0 tickets so far */
              <form onSubmit={(e) => handleCreateTicket(e)} className="p-5 sm:p-8 space-y-5 max-w-3xl w-full mx-auto">
                <div className="flex items-center justify-between gap-2 border-b border-[#EAE2D3] pb-3.5 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="flex w-11 h-11 items-center justify-center rounded-2xl bg-[#0D2F22] text-[#D99B26]">
                      <Ticket className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className="font-heading text-base sm:text-lg font-extrabold text-[#0D2F22]">
                        {tickets.length > 0 ? 'New Support Chat Space' : 'Start Your First Support Chat'}
                      </h5>
                      <p className="text-xs text-[#4F5E56]">
                        {tickets.length > 0
                          ? `Fresh conversation ready. Your ${tickets.length} previous chat ${tickets.length === 1 ? 'log is' : 'logs are'} saved alongside.`
                          : 'Instant AI resolution with direct connection to Coimbatore Kitchen Admin'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quick Question Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#B87D14]">
                    Quick Questions
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {visibleQuickQuestions.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleCreateTicket(undefined, qp.text, qp.category)}
                        className="rounded-full border border-[#EAE2D3] bg-[#FAF6EE] hover:bg-[#EEF6F1] hover:border-[#0D2F22] px-3.5 py-1.5 text-xs font-semibold text-[#12211A] inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#D99B26]" />
                        <span>{qp.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {(!customerMobile || !/^[6-9]\d{9}$/.test(customerMobile.replace(/\D/g, '').slice(-10))) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs font-bold text-[#12211A] block mb-1.5">Your Name</label>
                      <input
                        type="text"
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Full name"
                        className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm font-medium text-[#12211A] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#12211A] block mb-1.5">10-Digit Mobile</label>
                      <input
                        type="tel"
                        required
                        value={guestMobile}
                        onChange={(e) => setGuestMobile(e.target.value)}
                        placeholder="9876543210"
                        className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm font-mono font-medium text-[#12211A] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#12211A] block">Issue Category</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(SUPPORT_CATEGORY_CONFIG) as SupportTicketCategory[]).map((catKey) => {
                      const active = category === catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => setCategory(catKey)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-[#0D2F22] text-white border-[#0D2F22]'
                              : 'bg-[#FAF6EE] text-[#4F5E56] border-[#EAE2D3] hover:text-[#0D2F22]'
                          }`}
                        >
                          {SUPPORT_CATEGORY_CONFIG[catKey].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#12211A] block mb-1.5">Subject (Optional)</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={SUPPORT_CATEGORY_CONFIG[category].shortHint}
                    className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#12211A] block mb-1.5">Message</label>
                  <textarea
                    rows={3}
                    required
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Ask any question for instant AI resolution, or message Stuvvy Kitchen Admin..."
                    className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-[#0D2F22] hover:bg-[#164633] disabled:opacity-60 px-6 py-3 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
                  >
                    <Send className="w-4 h-4 text-[#D99B26]" />
                    <span>{submitting ? 'Starting Chat...' : 'Submit Ticket & Chat'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* INTERACTIVE "+ RAISE NEW TICKET" MODAL */}
      {showNewTicketModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0D2F22]/45 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Raise a new support ticket"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewTicketModal(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#EAE2D3] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-[#FAF6EE]/90 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B87D14]">
                  Stuvvy Kitchen Desk
                </p>
                <h3 className="font-heading text-xl font-extrabold text-[#0D2F22]">
                  Raise a New Ticket
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewTicketModal(false)}
                aria-label="Close modal"
                className="flex w-9 h-9 items-center justify-center rounded-full border border-[#EAE2D3] bg-white text-[#4F5E56] hover:text-[#0D2F22] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => handleCreateTicket(e)} className="p-6 space-y-4">
              {(!customerMobile || !/^[6-9]\d{9}$/.test(customerMobile.replace(/\D/g, '').slice(-10))) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12211A] mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-3.5 py-2 text-xs font-medium text-[#12211A] focus:outline-none focus:bg-white focus:border-[#0D2F22]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12211A] mb-1">10-Digit Mobile</label>
                    <input
                      type="tel"
                      required
                      value={guestMobile}
                      onChange={(e) => setGuestMobile(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-3.5 py-2 text-xs font-mono font-medium text-[#12211A] focus:outline-none focus:bg-white focus:border-[#0D2F22]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#12211A] mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm font-medium text-[#12211A] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition"
                >
                  {(Object.keys(SUPPORT_CATEGORY_CONFIG) as SupportTicketCategory[]).map((catKey) => (
                    <option key={catKey} value={catKey}>
                      {SUPPORT_CATEGORY_CONFIG[catKey].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#12211A] mb-1.5">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Less spice requested for tomorrow's lunch"
                  className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#12211A] mb-1.5">Message</label>
                <textarea
                  rows={3}
                  required
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Share meal slot (Breakfast/Lunch/Dinner) or details..."
                  className="w-full rounded-2xl border border-[#EAE2D3] bg-[#FAF6EE]/60 px-4 py-2.5 text-sm text-[#12211A] placeholder:text-[#7D8B83] focus:outline-none focus:bg-white focus:border-[#0D2F22] transition resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTicketModal(false)}
                  className="rounded-full border border-[#EAE2D3] bg-white px-5 py-2.5 text-xs font-semibold text-[#4F5E56] hover:text-[#12211A] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#0D2F22] hover:bg-[#164633] disabled:opacity-60 px-6 py-2.5 text-xs font-bold text-white transition shadow-sm cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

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
}

const STATUS_BADGE: Record<SupportTicketStatus, { label: string; className: string }> = {
  open: {
    label: 'Open',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  admin_replied: {
    label: 'Admin Replied',
    className: 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]',
  },
  in_progress: {
    label: 'In Progress',
    className: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  resolved: {
    label: 'Resolved',
    className: 'bg-zinc-100 text-zinc-700 border-zinc-200',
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

const INACTIVITY_WARN_MS = 3 * 60 * 1000; // 3 minutes idle shows prompt
const INACTIVITY_AUTO_CLOSE_MS = 5 * 60 * 1000; // 5 minutes idle auto-closes inactive chat

export const CustomerSupportTicketWidget: React.FC<CustomerSupportTicketWidgetProps> = ({
  customerName = '',
  customerMobile = '',
  planName,
  deliveryContext,
  initialCategory,
  onUnreadChange,
  onRequestCloseWindow,
  compact = false,
}) => {
  const [guestName, setGuestName] = useState(customerName);
  const [guestMobile, setGuestMobile] = useState(customerMobile);

  useEffect(() => {
    if (customerName) setGuestName(customerName);
  }, [customerName]);
  useEffect(() => {
    if (customerMobile) setGuestMobile(customerMobile);
  }, [customerMobile]);

  const cleanMob = (guestMobile || '').replace(/\D/g, '').slice(-10);

  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [agentOnline, setAgentOnline] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showNewTicketForm, setShowNewTicketForm] = useState<boolean>(false);
  const [isChatMinimized, setIsChatMinimized] = useState<boolean>(false);

  const [category, setCategory] = useState<SupportTicketCategory>(
    initialCategory || (deliveryContext ? 'delivery_delay' : 'general')
  );
  const [subject, setSubject] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [chatReplyInput, setChatReplyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  // Inactivity monitoring for active non-resolved chat
  const [lastActivityTs, setLastActivityTs] = useState<number>(() => Date.now());
  const [idleWarningVisible, setIdleWarningVisible] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const touchActivity = () => {
    setLastActivityTs(Date.now());
    setIdleWarningVisible(false);
  };

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || tickets[0] || null,
    [tickets, selectedTicketId]
  );

  const fetchTickets = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true);
      try {
        const qs = /^[6-9]\d{9}$/.test(cleanMob) ? `?mobile=${encodeURIComponent(cleanMob)}` : '';
        const res = await fetch(`/api/support-tickets${qs}`, { cache: 'no-store' });
        const json = await res.json();
        if (json?.success) {
          if (typeof json.agentOnline === 'boolean') setAgentOnline(json.agentOnline);
          if (Array.isArray(json.tickets)) {
            setTickets(json.tickets);
            onUnreadChange?.(Number(json.unreadCustomerTotal || 0));
            setSelectedTicketId((prev) => {
              if (prev && json.tickets.some((t: SupportTicketRecord) => t.id === prev)) {
                return prev;
              }
              return json.tickets[0]?.id || null;
            });
          }
        }
      } catch {
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [cleanMob, onUnreadChange]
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
    if (activeTicket?.messages?.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeTicket?.messages?.length]);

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
    [activeTicket, onRequestCloseWindow]
  );

  // Automatic inactivity monitor on open live chats
  useEffect(() => {
    if (
      isChatMinimized ||
      showNewTicketForm ||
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
  }, [isChatMinimized, showNewTicketForm, activeTicket, lastActivityTs, handleCloseChatSession]);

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
      setErrorBanner('Please enter your question or delivery issue details.');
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
        setErrorBanner(json?.error || 'Could not raise support ticket right now.');
        return;
      }

      if (typeof json.agentOnline === 'boolean') setAgentOnline(json.agentOnline);
      setTickets((prev) => [json.ticket, ...prev]);
      setSelectedTicketId(json.ticket.id);
      setShowNewTicketForm(false);
      setIsChatMinimized(false);
      setSubject('');
      setMessageInput('');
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
      setSendingReply(false);
    }
  };

  const handleEscalateToAgent = async () => {
    if (!activeTicket || escalating) return;
    touchActivity();
    setEscalating(true);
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
      }
    } catch {
      setErrorBanner('Could not escalate right now. Call +91 9344795832 directly.');
    } finally {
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
      }
    } catch {}
  };

  if (isChatMinimized) {
    return (
      <div className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-[#0B261A]">
              Support Chat Closed
            </div>
            <div className="text-[11px] text-[#525B55]">
              {tickets.length > 0
                ? `${tickets.length} saved ticket${tickets.length > 1 ? 's' : ''} in history. Reopen or ask AI / Live Admin anytime.`
                : 'Need help with a meal order or delivery? Open support anytime.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsChatMinimized(false);
              setShowNewTicketForm(tickets.length === 0);
              touchActivity();
            }}
            className="px-4 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Reopen Support Chat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsChatMinimized(false);
              setShowNewTicketForm(true);
              touchActivity();
            }}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFF7F1] border border-[#DFD4BE] text-[#144D2E] text-xs font-bold cursor-pointer"
          >
            + New Ticket
          </button>
        </div>
      </div>
    );
  }

  const showCreateView = showNewTicketForm || tickets.length === 0;
  const visibleQuickQuestions = deliveryContext
    ? [
        {
          label: 'Where is my food right now?',
          category: 'delivery_delay' as SupportTicketCategory,
          text: `Checking live status for my ${deliveryContext.mealSession || 'meal'} delivery. What is the ETA?`,
        },
        ...CUSTOMER_SAVED_CHAT_QUESTIONS.slice(1),
      ]
    : CUSTOMER_SAVED_CHAT_QUESTIONS;

  return (
    <div className="space-y-3.5 text-left">
      {/* Structured Presence & Chat Control Bar */}
      <div className="bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {agentOnline ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1E8E3E] animate-pulse" />
                <span>Live Admin Online</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A] text-[10px] font-black uppercase tracking-wider">
                <Bot className="w-3 h-3" />
                <span>AI Instant Desk (Agent Away)</span>
              </span>
            )}
            {deliveryContext?.mealSession && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#DFD4BE] text-[#144D2E] text-[10px] font-bold">
                <Truck className="w-3 h-3" />
                <span>
                  {deliveryContext.mealSession}
                  {deliveryContext.executiveName ? ` • ${deliveryContext.executiveName}` : ''}
                </span>
              </span>
            )}
          </div>
          <h4 className="text-sm sm:text-base font-black font-heading text-[#0B261A]">
            Stuvvy Support Tickets &amp; Live Chat
          </h4>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowNewTicketForm((v) => !v);
                touchActivity();
              }}
              className="px-3 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showNewTicketForm ? 'Open Live Chat' : 'Raise New Ticket'}</span>
            </button>
          )}
          {cleanMob && (
            <button
              type="button"
              onClick={() => fetchTickets(false)}
              title="Refresh messages"
              className="p-2 rounded-xl bg-white border border-[#E4D9C5] hover:border-[#82CAA0] text-[#0B261A] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCloseChatSession({ resolveTicket: false })}
            className="px-3 py-2 rounded-xl bg-white hover:bg-red-50 border border-[#E4D9C5] hover:border-red-200 text-xs font-bold text-[#525B55] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
            title="Close support chat window"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close Chat</span>
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Main Split Frame */}
      <div
        className={`grid grid-cols-1 ${
          tickets.length > 0 && !compact ? 'lg:grid-cols-12' : ''
        } gap-4 items-start`}
      >
        {/* Tickets List */}
        {tickets.length > 0 && (
          <div className={`${compact ? 'w-full' : 'lg:col-span-5'} space-y-2`}>
            <div className="text-[10px] font-black uppercase tracking-wider text-[#5A6D61] px-1">
              Your Tickets ({tickets.length})
            </div>
            <div className={`space-y-2 ${compact ? 'max-h-36 overflow-y-auto pr-1' : 'max-h-[460px] overflow-y-auto pr-1'}`}>
              {tickets.map((t) => {
                const isSelected = !showCreateView && activeTicket?.id === t.id;
                const badge = STATUS_BADGE[t.status] || STATUS_BADGE.open;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setShowNewTicketForm(false);
                      setSelectedTicketId(t.id);
                      touchActivity();
                    }}
                    className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#EFF7F1] border-[#144D2E] shadow-2xs'
                        : 'bg-white border-[#E4D9C5] hover:border-[#82CAA0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#6E470A]">
                        {t.id}
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {t.unreadForCustomer > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black">
                            {t.unreadForCustomer} New
                          </span>
                        )}
                        {t.resolvedBy === 'ai_assistant' && t.status === 'resolved' && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A] text-[9px] font-bold">
                            AI Solved
                          </span>
                        )}
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <div className="text-xs font-extrabold text-[#0B261A] line-clamp-1">
                      {t.subject}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#525B55]">
                      <span className="truncate max-w-[65%]">
                        {t.messages[t.messages.length - 1]?.text || ''}
                      </span>
                      <span className="font-mono shrink-0">{formatTimeIst(t.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Right Panel: New Ticket Composer OR Rich Live Chat Window */}
        <div
          className={`${
            tickets.length > 0 && !compact ? 'lg:col-span-7' : 'col-span-full w-full'
          } bg-white border border-[#DFD4BE] rounded-3xl overflow-hidden shadow-xs`}
        >
          {showCreateView ? (
            <form onSubmit={(e) => handleCreateTicket(e)} className="p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D5] pb-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-[#144D2E]" />
                  <h5 className="text-sm font-black text-[#0B261A]">Raise a Support Ticket</h5>
                </div>
                <span className="text-[10px] font-bold text-[#144D2E] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#BBF7D0]">
                  Saved AI Answers + Live Admin Connect
                </span>
              </div>

              {/* 1-Tap Instant Questions */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6E470A]">
                  Instant Answers (1-Tap Saved Questions)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {visibleQuickQuestions.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleCreateTicket(undefined, qp.text, qp.category)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F2] hover:bg-[#DCF2E3] border border-[#E4D9C5] hover:border-[#82CAA0] text-[11px] font-bold text-[#1A3B2A] transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[#D49B35]" />
                      <span>{qp.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Visitor Name/Mobile inputs if not signed in */}
              {(!customerMobile || !/^[6-9]\d{9}$/.test(customerMobile.replace(/\D/g, '').slice(-10))) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#525B55] block mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4BE] bg-[#FFFEFA] text-xs font-semibold outline-none focus:border-[#144D2E]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#525B55] block mb-1">
                      10-Digit Mobile
                    </label>
                    <input
                      type="tel"
                      required
                      value={guestMobile}
                      onChange={(e) => setGuestMobile(e.target.value)}
                      placeholder="9876543210"
                      className="w-full px-3 py-2 rounded-xl border border-[#DFD4BE] bg-[#FFFEFA] text-xs font-semibold font-mono outline-none focus:border-[#144D2E]"
                    />
                  </div>
                </div>
              )}

              {/* Category Chips */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#525B55] block">
                  Issue Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(SUPPORT_CATEGORY_CONFIG) as SupportTicketCategory[]).map((catKey) => {
                    const active = category === catKey;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() => setCategory(catKey)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#144D2E] text-white border-[#144D2E]'
                            : 'bg-[#FAF8F2] text-[#3C4B42] border-[#E4D9C5] hover:border-[#82CAA0]'
                        }`}
                      >
                        {SUPPORT_CATEGORY_CONFIG[catKey].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#525B55] block mb-1">
                  Subject (Optional)
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={SUPPORT_CATEGORY_CONFIG[category].shortHint}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DFD4BE] bg-[#FFFEFA] text-xs font-semibold outline-none focus:border-[#144D2E]"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#525B55] block mb-1">
                  Describe Your Question or Issue
                </label>
                <textarea
                  rows={3}
                  required
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Ask any question for instant AI resolution, or message Stuvvy Kitchen Admin..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD4BE] bg-[#FFFEFA] text-xs font-medium outline-none focus:border-[#144D2E] resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Opening Chat...' : 'Start Support Chat'}</span>
                </button>
                {tickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNewTicketForm(false)}
                    className="px-4 py-2 rounded-xl bg-[#FAF8F2] border border-[#E4D9C5] text-xs font-bold text-[#525B55] cursor-pointer"
                  >
                    Back to Active Chat
                  </button>
                )}
              </div>
            </form>
          ) : activeTicket ? (
            <div className="flex flex-col">
              {/* Polished Chat Header */}
              <div className="px-4 py-3 bg-gradient-to-r from-[#EFF7F1] to-[#FAF8F2] border-b border-[#DFD4BE] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[#144D2E] text-[#F7D774] flex items-center justify-center shrink-0">
                    {agentOnline ? <Headphones className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-black text-[#6E470A]">
                        {activeTicket.id}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${
                          (STATUS_BADGE[activeTicket.status] || STATUS_BADGE.open).className
                        }`}
                      >
                        {(STATUS_BADGE[activeTicket.status] || STATUS_BADGE.open).label}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-black text-[#0B261A] truncate">
                      {activeTicket.subject}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeTicket.status !== 'resolved' ? (
                    <button
                      type="button"
                      onClick={() => handleCloseChatSession({ resolveTicket: true })}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#C6E1CF] text-[11px] font-bold text-[#144D2E] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>End &amp; Close Chat</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUpdateTicketStatus('open')}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen Chat</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Delivery Tracking Attachment Bar */}
              {activeTicket.deliveryContext?.mealSession && (
                <div className="px-4 py-2 bg-[#EFF7F1] border-b border-[#D2E7D8] text-[11px] text-[#144D2E] font-semibold flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    <span>
                      Linked to <strong>{activeTicket.deliveryContext.mealSession}</strong>
                      {activeTicket.deliveryContext.executiveName
                        ? ` • Rider: ${activeTicket.deliveryContext.executiveName}`
                        : ''}
                    </span>
                  </span>
                  {activeTicket.deliveryContext.etaMinutes ? (
                    <span className="font-mono text-[10px] font-black">
                      ETA ~{activeTicket.deliveryContext.etaMinutes}m
                    </span>
                  ) : null}
                </div>
              )}

              {/* Inactivity Warning Prompt Bar */}
              {idleWarningVisible && activeTicket.status !== 'resolved' && (
                <div className="px-4 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#92400E]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>No recent activity in this chat. Would you like to close it?</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCloseChatSession({ resolveTicket: true, dueToInactivity: true })}
                      className="px-2.5 py-1 rounded-lg bg-[#92400E] text-white font-bold cursor-pointer"
                    >
                      Close Chat
                    </button>
                    <button
                      type="button"
                      onClick={touchActivity}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#FDE68A] text-[#92400E] font-bold cursor-pointer"
                    >
                      Keep Open
                    </button>
                  </div>
                </div>
              )}

              {/* Chat Message Feed */}
              <div className="p-4 space-y-3.5 bg-[#FFFEFA] max-h-[340px] min-h-[240px] overflow-y-auto">
                {activeTicket.messages.map((msg, idx) => {
                  const isCust = msg.sender === 'customer';
                  const isAdmin = msg.sender === 'admin';
                  const isLatestAssistant = !isCust && !isAdmin && idx === activeTicket.messages.length - 1;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCust ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#6B726C] mb-1 px-1">
                        {isAdmin ? (
                          <span className="inline-flex items-center gap-1 text-[#144D2E] font-black">
                            <ShieldCheck className="w-3 h-3 text-[#D49B35]" />
                            <span>{msg.senderName}</span>
                          </span>
                        ) : !isCust ? (
                          <span className="inline-flex items-center gap-1 text-[#8C5B12] font-extrabold">
                            <Sparkles className="w-3 h-3" />
                            <span>{msg.senderName}</span>
                          </span>
                        ) : (
                          <span>You</span>
                        )}
                        <span>•</span>
                        <span>{formatTimeIst(msg.createdAt)}</span>
                      </div>

                      <div
                        className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                          isCust
                            ? 'bg-[#144D2E] text-white rounded-tr-xs'
                            : isAdmin
                            ? 'bg-[#ECFDF5] border border-[#82CAA0] text-[#0B261A] rounded-tl-xs font-medium'
                            : 'bg-[#FAF6EC] border border-[#E4D9C5] text-[#2B3E33] rounded-tl-xs'
                        }`}
                      >
                        {msg.text}
                      </div>

                      {/* Resolution / Escalation Action Chips under Latest AI Reply */}
                      {isLatestAssistant && msg.metaTag !== 'inactivity_closed' && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {activeTicket.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateTicketStatus('resolved')}
                              className="px-2.5 py-1 rounded-full bg-[#ECFDF5] hover:bg-[#DCF2E3] border border-[#BBF7D0] text-[10.5px] font-bold text-[#144D2E] inline-flex items-center gap-1 cursor-pointer"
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
                              className="px-2.5 py-1 rounded-full bg-white hover:bg-[#FEF4D6] border border-[#D49B35]/60 text-[10.5px] font-bold text-[#6E470A] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Headphones className="w-3 h-3" />
                              <span>
                                {escalating
                                  ? 'Connecting Agent...'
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
                <div ref={messagesEndRef} />
              </div>

              {/* 1-Tap Saved Questions Strip Inside Active Chat */}
              <div className="px-3 pt-2.5 pb-1 bg-[#FAF8F2] border-t border-[#E4D9C5] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {visibleQuickQuestions.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    disabled={sendingReply}
                    onClick={() => handleSendChatReply(undefined, qp.text)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#DFD4BE] hover:border-[#82CAA0] text-[10.5px] font-bold text-[#144D2E] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + {qp.label}
                  </button>
                ))}
              </div>

              {/* Structured Chat Composer */}
              <form
                onSubmit={(e) => handleSendChatReply(e)}
                className="p-3 bg-[#FAF8F2] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatReplyInput}
                  onChange={(e) => {
                    setChatReplyInput(e.target.value);
                    touchActivity();
                  }}
                  placeholder={
                    agentOnline
                      ? 'Message Live Stuvvy Admin...'
                      : 'Ask any question (AI Instant Desk) or request an agent...'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD4BE] text-xs font-medium text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
                <button
                  type="submit"
                  disabled={!chatReplyInput.trim() || sendingReply}
                  className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingReply ? 'Sending' : 'Send'}</span>
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

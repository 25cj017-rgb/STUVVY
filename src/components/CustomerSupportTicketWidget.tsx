'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertTriangle,
  Truck,
  RefreshCw,
  Ticket,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import {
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
  compact?: boolean;
}

const STATUS_BADGE: Record<
  SupportTicketStatus,
  { label: string; className: string }
> = {
  open: {
    label: 'Open • Waiting Admin',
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

export const CustomerSupportTicketWidget: React.FC<CustomerSupportTicketWidgetProps> = ({
  customerName = '',
  customerMobile = '',
  planName,
  deliveryContext,
  initialCategory,
  onUnreadChange,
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
  const [loading, setLoading] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showNewTicketForm, setShowNewTicketForm] = useState<boolean>(false);

  const [category, setCategory] = useState<SupportTicketCategory>(
    initialCategory || (deliveryContext ? 'delivery_delay' : 'general')
  );
  const [subject, setSubject] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [chatReplyInput, setChatReplyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || tickets[0] || null,
    [tickets, selectedTicketId]
  );

  const fetchTickets = useCallback(
    async (silent = true) => {
      if (!/^[6-9]\d{9}$/.test(cleanMob)) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/support-tickets?mobile=${encodeURIComponent(cleanMob)}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (json?.success && Array.isArray(json.tickets)) {
          setTickets(json.tickets);
          onUnreadChange?.(Number(json.unreadCustomerTotal || 0));
          setSelectedTicketId((prev) => {
            if (prev && json.tickets.some((t: SupportTicketRecord) => t.id === prev)) {
              return prev;
            }
            return json.tickets[0]?.id || null;
          });
        }
      } catch {
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [cleanMob, onUnreadChange]
  );

  useEffect(() => {
    if (!/^[6-9]\d{9}$/.test(cleanMob)) return;
    fetchTickets(false);
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchTickets(true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [cleanMob, fetchTickets]);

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

  const handleCreateTicket = async (e: React.FormEvent, quickText?: string, quickCat?: SupportTicketCategory) => {
    e.preventDefault();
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

      setTickets((prev) => [json.ticket, ...prev]);
      setSelectedTicketId(json.ticket.id);
      setShowNewTicketForm(false);
      setSubject('');
      setMessageInput('');
    } catch {
      setErrorBanner('Network error while creating ticket. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendChatReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeTicket || !chatReplyInput.trim() || sendingReply) return;

    const text = chatReplyInput.trim();
    setChatReplyInput('');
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
        setChatReplyInput(text);
      }
    } catch {
      setErrorBanner('Network error while sending reply.');
      setChatReplyInput(text);
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateTicketStatus = async (status: SupportTicketStatus) => {
    if (!activeTicket) return;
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

  const quickPrompts: Array<{ label: string; cat: SupportTicketCategory; text: string }> = deliveryContext
    ? [
        {
          label: 'Where is my food right now?',
          cat: 'delivery_delay',
          text: `Checking live status for my ${deliveryContext.mealSession || 'meal'} delivery. Please share update from the executive.`,
        },
        {
          label: 'Missing / wrong item',
          cat: 'missing_wrong_item',
          text: `Missing or wrong item in my ${deliveryContext.mealSession || 'today'} delivery box. Need quick kitchen support.`,
        },
        {
          label: 'Drop at gate / call me',
          cat: 'address_box',
          text: 'Please ask the delivery executive to call me on arrival or leave at reception/gate.',
        },
      ]
    : [
        {
          label: 'Check today delivery ETA',
          cat: 'delivery_delay',
          text: 'Hi Admin, please check my delivery executive ETA for today.',
        },
        {
          label: 'Help with meal pause',
          cat: 'pause_plan',
          text: 'I need help pausing or adjusting my upcoming meal schedule.',
        },
        {
          label: 'Payment / receipt check',
          cat: 'payment_receipt',
          text: 'Please verify my recent subscription payment or help unlock my receipt.',
        },
      ];

  const showCreateView = showNewTicketForm || tickets.length === 0;

  return (
    <div className="space-y-4 text-left">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FAF8F2] border border-[#E4D9C5] rounded-2xl p-3.5 sm:p-4">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1E8E3E] animate-pulse" />
              <span>Live Admin + Assistant Chat</span>
            </span>
            {deliveryContext?.mealSession && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF0C7] border border-[#E6C26B] text-[#6E470A] text-[10px] font-bold">
                <Truck className="w-3 h-3" />
                <span>
                  {deliveryContext.mealSession}
                  {deliveryContext.executiveName ? ` • ${deliveryContext.executiveName}` : ''}
                </span>
              </span>
            )}
          </div>
          <h4 className="text-sm sm:text-base font-black font-heading text-[#0B261A]">
            Raise Support Ticket &amp; Chat Live with Admin
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => setShowNewTicketForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showNewTicketForm ? 'View Live Chat' : 'Raise New Ticket'}</span>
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
        </div>
      </div>

      {errorBanner && (
        <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Main Layout */}
      <div
        className={`grid grid-cols-1 ${
          tickets.length > 0 && !compact ? 'lg:grid-cols-12' : ''
        } gap-4 items-start`}
      >
        {/* Tickets List (shown when not compact OR alongside desktop chat) */}
        {tickets.length > 0 && (
          <div className={`${compact ? 'w-full' : 'lg:col-span-5'} space-y-2`}>
            <div className="text-[10px] font-black uppercase tracking-wider text-[#5A6D61] px-1">
              Your Tickets ({tickets.length})
            </div>
            <div className={`space-y-2 ${compact ? 'max-h-40 overflow-y-auto pr-1' : 'max-h-[420px] overflow-y-auto pr-1'}`}>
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
                      <div className="flex items-center gap-1.5">
                        {t.unreadForCustomer > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black">
                            {t.unreadForCustomer} New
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

        {/* Right Panel: Either Raise New Ticket Form OR Live Chat Thread */}
        <div
          className={`${
            tickets.length > 0 && !compact ? 'lg:col-span-7' : 'col-span-full w-full'
          } bg-white border border-[#E4D9C5] rounded-2xl overflow-hidden shadow-2xs`}
        >
          {showCreateView ? (
            <form onSubmit={(e) => handleCreateTicket(e)} className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#F2E9D5] pb-2.5">
                <div className="flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-[#144D2E]" />
                  <h5 className="text-sm font-black text-[#0B261A]">Raise a Support Ticket</h5>
                </div>
                <span className="text-[10px] font-bold text-[#144D2E] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#BBF7D0]">
                  Instant Assistant + Live Admin
                </span>
              </div>

              {/* 1-Tap Quick Prompts */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6E470A]">
                  1-Tap Instant Start
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      disabled={submitting}
                      onClick={(e) => handleCreateTicket(e, qp.text, qp.cat)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F2] hover:bg-[#DCF2E3] border border-[#E4D9C5] hover:border-[#82CAA0] text-[11px] font-bold text-[#1A3B2A] transition-colors cursor-pointer inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[#D49B35]" />
                      <span>{qp.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Visitor Name/Mobile inputs only if not passed in auth context */}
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
                  Describe Your Request
                </label>
                <textarea
                  rows={3}
                  required
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Type your message for Stuvvy Kitchen Admin..."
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
                  <span>{submitting ? 'Opening Live Ticket...' : 'Submit Ticket & Open Live Chat'}</span>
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
              {/* Ticket Chat Top Bar */}
              <div className="px-4 py-3 bg-[#FAF8F2] border-b border-[#E4D9C5] flex flex-wrap items-center justify-between gap-2">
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

                {activeTicket.status !== 'resolved' ? (
                  <button
                    type="button"
                    onClick={() => handleUpdateTicketStatus('resolved')}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-[#C6E1CF] text-[11px] font-bold text-[#144D2E] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Resolved</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleUpdateTicketStatus('open')}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reopen Ticket</span>
                  </button>
                )}
              </div>

              {/* Delivery Tracking Attachment Chip if present */}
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

              {/* Chat Message Feed */}
              <div className="p-4 space-y-3 bg-[#FFFEFA] max-h-[320px] min-h-[220px] overflow-y-auto">
                {activeTicket.messages.map((msg) => {
                  const isCust = msg.sender === 'customer';
                  const isAdmin = msg.sender === 'admin';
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
                          <span className="inline-flex items-center gap-1 text-[#8C5B12]">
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
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Composer */}
              <form
                onSubmit={handleSendChatReply}
                className="p-3 bg-[#FAF8F2] border-t border-[#E4D9C5] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatReplyInput}
                  onChange={(e) => setChatReplyInput(e.target.value)}
                  placeholder="Write a message to Stuvvy Kitchen Admin..."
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

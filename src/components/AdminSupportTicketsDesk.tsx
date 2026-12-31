'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Truck,
  Phone,
  Sparkles,
  ShieldCheck,
  RotateCcw,
  Radio,
  Bot,
} from 'lucide-react';
import {
  ADMIN_SUPPORT_QUICK_REPLIES,
  SUPPORT_CATEGORY_CONFIG,
  SupportAgentMode,
  SupportTicketRecord,
  SupportTicketStatus,
} from '@/utils/supportTicketUtils';

interface AdminSupportTicketsDeskProps {
  onShowToast?: (msg: string, isError?: boolean) => void;
  onCountsChange?: (stats: { openCount: number; unreadCount: number }) => void;
}

const ADMIN_PIN = '8825';

function formatIst(iso?: string): string {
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

export const AdminSupportTicketsDesk: React.FC<AdminSupportTicketsDeskProps> = ({
  onShowToast,
  onCountsChange,
}) => {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'unread' | 'urgent' | 'open' | 'resolved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [agentMode, setAgentMode] = useState<SupportAgentMode>('auto');
  const [agentOnline, setAgentOnline] = useState<boolean>(true);
  const [updatingPresence, setUpdatingPresence] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const fetchAllTickets = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/support-tickets?admin=true', {
          headers: { 'x-admin-pin': ADMIN_PIN },
          cache: 'no-store',
        });
        const json = await res.json();
        if (json?.success && Array.isArray(json.tickets)) {
          setTickets(json.tickets);
          if (json.agentMode) setAgentMode(json.agentMode);
          if (typeof json.agentOnline === 'boolean') setAgentOnline(json.agentOnline);
          onCountsChange?.({
            openCount: Number(json.openCount || 0),
            unreadCount: Number(json.unreadAdminTotal || 0),
          });
          setSelectedId((prev) => {
            if (prev && json.tickets.some((t: SupportTicketRecord) => t.id === prev)) return prev;
            return json.tickets[0]?.id || null;
          });
        }
      } catch {
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onCountsChange]
  );

  useEffect(() => {
    fetchAllTickets(false);
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchAllTickets(true);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchAllTickets]);

  const handleToggleAgentMode = async (nextMode: SupportAgentMode) => {
    setUpdatingPresence(true);
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': ADMIN_PIN },
        body: JSON.stringify({
          action: 'set_agent_presence',
          mode: nextMode,
          adminPin: ADMIN_PIN,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setAgentMode(json.agentMode);
        setAgentOnline(Boolean(json.agentOnline));
        onShowToast?.(
          nextMode === 'away'
            ? 'Desk set to Away: AI Assistant will auto-reply & auto-resolve routine FAQs.'
            : 'Desk set to Live Agent Online: Customers see live human agent availability.'
        );
      }
    } catch {
      onShowToast?.('Could not update Agent status', true);
    } finally {
      setUpdatingPresence(false);
    }
  };

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterMode === 'unread' && !(t.unreadForAdmin > 0)) return false;
      if (filterMode === 'urgent' && !t.escalatedToAgent && t.priority !== 'urgent' && t.category !== 'delivery_delay' && t.category !== 'missing_wrong_item') {
        return false;
      }
      if (filterMode === 'open' && t.status === 'resolved') return false;
      if (filterMode === 'resolved' && t.status !== 'resolved') return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.customerMobile.includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [tickets, filterMode, searchQuery]);

  const activeTicket = useMemo(
    () => filteredTickets.find((t) => t.id === selectedId) || filteredTickets[0] || null,
    [filteredTickets, selectedId]
  );

  useEffect(() => {
    if (!activeTicket || !activeTicket.unreadForAdmin) return;
    fetch('/api/support-tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-pin': ADMIN_PIN },
      body: JSON.stringify({
        action: 'mark_read',
        ticketId: activeTicket.id,
        reader: 'admin',
        adminPin: ADMIN_PIN,
      }),
    })
      .then(() => {
        setTickets((prev) =>
          prev.map((t) => (t.id === activeTicket.id ? { ...t, unreadForAdmin: 0 } : t))
        );
      })
      .catch(() => {});
  }, [activeTicket?.id, activeTicket?.unreadForAdmin]);

  useEffect(() => {
    if (activeTicket?.messages?.length) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeTicket?.messages?.length]);

  const handleAdminReply = async (e?: React.FormEvent, customText?: string) => {
    e?.preventDefault();
    const text = (customText ?? replyText).trim();
    if (!activeTicket || !text || sending) return;

    if (!customText) setReplyText('');
    setSending(true);
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': ADMIN_PIN },
        body: JSON.stringify({
          action: 'send_message',
          ticketId: activeTicket.id,
          sender: 'admin',
          senderName: 'Stuvvy Kitchen Admin',
          adminPin: ADMIN_PIN,
          text,
        }),
      });
      const json = await res.json();
      if (json?.success && json?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
        onShowToast?.(`Live reply sent to ${activeTicket.customerName}`);
      } else {
        onShowToast?.(json?.error || 'Could not send reply', true);
      }
    } catch {
      onShowToast?.('Network error sending live chat reply', true);
    } finally {
      setSending(false);
    }
  };

  const handleStatusUpdate = async (status: SupportTicketStatus) => {
    if (!activeTicket) return;
    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-pin': ADMIN_PIN },
        body: JSON.stringify({
          action: 'update_status',
          ticketId: activeTicket.id,
          status,
          updatedBy: 'admin',
          adminPin: ADMIN_PIN,
        }),
      });
      const json = await res.json();
      if (json?.success && json?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === json.ticket.id ? json.ticket : t)));
        onShowToast?.(`Ticket ${activeTicket.id} updated to ${status.replace('_', ' ')}`);
      }
    } catch {
      onShowToast?.('Failed to update ticket status', true);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Top Toolbar + Agent Presence Control */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2E9D5]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black border ${
                agentOnline
                  ? 'bg-[#DCF2E3] border-[#82CAA0] text-[#144D2E]'
                  : 'bg-[#FEF4D6] border-[#E5C166] text-[#6E470A]'
              }`}
            >
              {agentOnline ? (
                <Radio className="w-3.5 h-3.5 text-[#1E8E3E]" />
              ) : (
                <Bot className="w-3.5 h-3.5 text-[#8C5B12]" />
              )}
              <span>
                {agentOnline
                  ? 'Live Agent Active • Customers See You Online'
                  : 'Away Mode • AI Handles & Resolves Queries Live'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-[#FAF8F2] p-1 rounded-xl border border-[#DFD4BE]">
            {[
              { id: 'auto' as const, label: 'Auto (Active Tab)' },
              { id: 'online' as const, label: 'Always Online' },
              { id: 'away' as const, label: 'Away (AI Auto-Reply)' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={updatingPresence}
                onClick={() => handleToggleAgentMode(m.id)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                  agentMode === m.id
                    ? 'bg-[#144D2E] text-white'
                    : 'text-[#525B55] hover:text-[#0B261A]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: `All (${tickets.length})` },
              { id: 'unread', label: `Unread (${tickets.filter((t) => t.unreadForAdmin > 0).length})` },
              {
                id: 'urgent',
                label: `Escalated & Urgent (${
                  tickets.filter(
                    (t) =>
                      t.status !== 'resolved' &&
                      (t.escalatedToAgent || t.priority === 'urgent' || t.category === 'delivery_delay')
                  ).length
                })`,
              },
              { id: 'open', label: `Open (${tickets.filter((t) => t.status !== 'resolved').length})` },
              { id: 'resolved', label: `Resolved (${tickets.filter((t) => t.status === 'resolved').length})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  filterMode === f.id
                    ? 'bg-[#144D2E] text-white border-[#144D2E]'
                    : 'bg-[#FAF8F2] text-[#3C4B42] border-[#E4D9C5] hover:border-[#82CAA0]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Ticket ID, name, mobile..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DFD4BE] bg-[#FAF8F2] text-xs font-semibold outline-none focus:border-[#144D2E]"
              />
            </div>
            <button
              type="button"
              onClick={() => fetchAllTickets(false)}
              className="p-2 rounded-xl bg-[#FAF8F2] border border-[#DFD4BE] hover:border-[#82CAA0] text-[#0B261A] cursor-pointer"
              title="Refresh Tickets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split View */}
      {filteredTickets.length === 0 ? (
        <div className="bg-white border border-[#E4D9C5] rounded-2xl p-10 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-zinc-300 mx-auto" />
          <div className="text-sm font-black text-zinc-900">No Support Tickets Found</div>
          <p className="text-xs text-zinc-500">
            Customer tickets and live delivery chats appear here automatically in real time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Ticket Queue */}
          <div className="lg:col-span-5 space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredTickets.map((t) => {
              const selected = activeTicket?.id === t.id;
              const catLabel = SUPPORT_CATEGORY_CONFIG[t.category]?.label || t.category;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                    selected
                      ? 'bg-[#EFF7F1] border-[#144D2E] shadow-xs'
                      : 'bg-white border-[#E4D9C5] hover:border-[#82CAA0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono text-[10px] font-black text-[#6E470A]">
                      {t.id}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {t.escalatedToAgent && t.status !== 'resolved' && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black uppercase">
                          Agent Requested
                        </span>
                      )}
                      {t.resolvedBy === 'ai_assistant' && t.status === 'resolved' && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A] text-[9px] font-black uppercase">
                          AI Resolved
                        </span>
                      )}
                      {t.unreadForAdmin > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[9px] font-black">
                          {t.unreadForAdmin} New
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                          t.status === 'resolved'
                            ? 'bg-zinc-100 text-zinc-700 border-zinc-200'
                            : t.status === 'admin_replied'
                            ? 'bg-[#DCF2E3] text-[#144D2E] border-[#82CAA0]'
                            : 'bg-amber-50 text-amber-900 border-amber-200'
                        }`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#0B261A] truncate">
                      {t.customerName}
                    </span>
                    <span className="font-mono text-[10px] text-[#525B55] shrink-0">
                      +91 {t.customerMobile}
                    </span>
                  </div>

                  <div className="text-[11px] font-bold text-[#144D2E] truncate">{t.subject}</div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                    <span className="truncate">{catLabel}</span>
                    <span className="font-mono shrink-0">{formatIst(t.updatedAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Live Chat Console */}
          {activeTicket && (
            <div className="lg:col-span-7 bg-white border border-[#E4D9C5] rounded-2xl overflow-hidden shadow-2xs flex flex-col">
              {/* Ticket Info Header */}
              <div className="p-4 bg-[#FAF8F2] border-b border-[#E4D9C5] space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black text-[#6E470A]">
                        {activeTicket.id}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#DFD4BE] text-[#1A3B2A]">
                        {SUPPORT_CATEGORY_CONFIG[activeTicket.category]?.label || activeTicket.category}
                      </span>
                      {activeTicket.resolvedBy === 'ai_assistant' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF4D6] border border-[#E5C166] text-[#6E470A]">
                          Auto-Resolved by Stuvvy AI
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm sm:text-base font-black text-[#0B261A] mt-0.5">
                      {activeTicket.customerName} (+91 {activeTicket.customerMobile})
                    </h4>
                    {activeTicket.planName && (
                      <div className="text-[11px] font-semibold text-[#525B55]">
                        Plan: {activeTicket.planName}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a
                      href={`tel:+91${activeTicket.customerMobile}`}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#C6E1CF] text-[#144D2E] text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      <span>Call Customer</span>
                    </a>
                    {activeTicket.status !== 'resolved' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate('in_progress')}
                          className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Clock className="w-3 h-3" />
                          <span>In Progress</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate('resolved')}
                          className="px-3 py-1.5 rounded-xl bg-[#DCF2E3] hover:bg-[#CBEAD5] border border-[#82CAA0] text-[#144D2E] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Resolve</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate('open')}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reopen</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Delivery Context Card if Ticket Came From Tracking */}
                {activeTicket.deliveryContext && (
                  <div className="p-2.5 rounded-xl bg-[#EFF7F1] border border-[#C6E1CF] text-[11px] text-[#144D2E] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeTicket.deliveryContext.mealSession || 'Delivery'} •{' '}
                        {activeTicket.deliveryContext.deliveryStatus || 'Active'}
                        {activeTicket.deliveryContext.executiveName
                          ? ` • Executive: ${activeTicket.deliveryContext.executiveName}`
                          : ''}
                      </span>
                    </span>
                    {activeTicket.deliveryContext.executiveMobile && (
                      <a
                        href={`tel:+91${activeTicket.deliveryContext.executiveMobile}`}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#82CAA0] text-[10px] font-black inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Call Executive</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Conversation Thread */}
              <div className="p-4 space-y-3 bg-[#FFFEFA] max-h-[340px] min-h-[240px] overflow-y-auto">
                {activeTicket.messages.map((m) => {
                  const isAdmin = m.sender === 'admin';
                  const isAssist = m.sender === 'assistant';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 mb-1 px-1">
                        {isAdmin ? (
                          <span className="inline-flex items-center gap-1 text-[#144D2E] font-black">
                            <ShieldCheck className="w-3 h-3 text-[#D49B35]" />
                            <span>You (Admin)</span>
                          </span>
                        ) : isAssist ? (
                          <span className="inline-flex items-center gap-1 text-[#8C5B12]">
                            <Sparkles className="w-3 h-3" />
                            <span>{m.senderName}</span>
                          </span>
                        ) : (
                          <span className="font-extrabold text-[#0B261A]">{m.senderName}</span>
                        )}
                        <span>•</span>
                        <span>{formatIst(m.createdAt)}</span>
                      </div>

                      <div
                        className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                          isAdmin
                            ? 'bg-[#144D2E] text-white rounded-tr-xs'
                            : isAssist
                            ? 'bg-[#FAF6EC] border border-[#E4D9C5] text-[#525B55] rounded-tl-xs italic'
                            : 'bg-white border border-[#DFD4BE] text-[#0B261A] rounded-tl-xs font-medium'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* 1-Click Quick Replies */}
              <div className="px-3.5 pt-2.5 pb-1 bg-[#FAF8F2] border-t border-[#E4D9C5] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {ADMIN_SUPPORT_QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr.label}
                    type="button"
                    disabled={sending}
                    onClick={() => handleAdminReply(undefined, qr.text)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-[#DCF2E3] border border-[#DFD4BE] hover:border-[#82CAA0] text-[10px] font-bold text-[#144D2E] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + {qr.label}
                  </button>
                ))}
              </div>

              {/* Admin Reply Input */}
              <form
                onSubmit={(e) => handleAdminReply(e)}
                className="p-3 bg-[#FAF8F2] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply live to ${activeTicket.customerName}...`}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD4BE] text-xs font-medium text-[#0B261A] outline-none focus:border-[#144D2E]"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sending}
                  className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sending ? 'Sending' : 'Reply Live'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import { Megaphone, Send, Users, User } from 'lucide-react';

interface AdminNotificationCenterCardProps {
  customers: Array<{ name: string; mobile: string }>;
  onShowToast?: (msg: string) => void;
}

export const AdminNotificationCenterCard: React.FC<AdminNotificationCenterCardProps> = ({
  customers,
  onShowToast,
}) => {
  const [targetMode, setTargetMode] = useState<'ALL' | 'SINGLE'>('ALL');
  const [selectedMobile, setSelectedMobile] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [actionUrl, setActionUrl] = useState('/#delivery-logs');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    if (targetMode === 'SINGLE' && !selectedMobile) {
      onShowToast?.('Please select a customer first.');
      return;
    }

    setSending(true);
    try {
      const targetCust = customers.find((c) => c.mobile === selectedMobile);
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': '8825',
        },
        body: JSON.stringify({
          action: 'admin_send',
          targetMobile: targetMode === 'ALL' ? 'ALL' : selectedMobile,
          targetName: targetCust?.name,
          category: 'announcement',
          title: title.trim(),
          message: message.trim(),
          actionUrl,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onShowToast?.(data.message || 'Notification sent!');
        setTitle('');
        setMessage('');
      } else {
        onShowToast?.(data.error || 'Failed to send notification');
      }
    } catch (err: any) {
      onShowToast?.(err?.message || 'Network error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE6DF] p-5 sm:p-6 shadow-xs space-y-4 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2]">
            <Megaphone className="w-3 h-3" />
            <span>Free Customer Notification Broadcast</span>
          </span>
          <h3 className="text-base sm:text-lg font-black font-heading text-zinc-950 mt-1">
            Customer Broadcasts
          </h3>
          <p className="text-xs text-zinc-500">
            Out for Delivery, Delivered, Pause, and Loyalty alerts send automatically. Use this to broadcast custom announcements at ₹0 cost.
          </p>
        </div>
      </div>

      <form onSubmit={handleSend} className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTargetMode('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border ${
              targetMode === 'ALL'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                : 'bg-zinc-50 text-zinc-700 border-zinc-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>All Subscribers</span>
          </button>
          <button
            type="button"
            onClick={() => setTargetMode('SINGLE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border ${
              targetMode === 'SINGLE'
                ? 'bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] border-[#82CAA0]'
                : 'bg-zinc-50 text-zinc-700 border-zinc-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Specific Customer</span>
          </button>

          {targetMode === 'SINGLE' && (
            <select
              value={selectedMobile}
              onChange={(e) => setSelectedMobile(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-50 border border-zinc-200 text-zinc-900 outline-none max-w-xs"
            >
              <option value="">Choose customer...</option>
              {customers.map((c, idx) => (
                <option key={`${c.mobile}-${idx}`} value={c.mobile}>
                  {c.name} (+91 {c.mobile})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Sunday Lunch Reminder)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-900 outline-none focus:border-[#82CAA0]"
          />
          <input
            type="text"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message for customers..."
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold text-zinc-900 outline-none focus:border-[#82CAA0]"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-zinc-500">Redirect Customer To:</span>
            <select
              value={actionUrl}
              onChange={(e) => setActionUrl(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-900 outline-none"
            >
              <option value="/#delivery-logs">Delivery Logs</option>
              <option value="/#calendar-schedule">Meal Scheduler</option>
              <option value="/#stuvvy-cards">Stuvvy Card</option>
              <option value="/#subscription-logs">Subscription Ledger</option>
              <option value="/menu">Daily Menu</option>
              <option value="/plans">Meal Plans</option>
              <option value="/#support">Customer Care</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] disabled:opacity-60 text-[#144D2E] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending...' : 'Send Notification'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

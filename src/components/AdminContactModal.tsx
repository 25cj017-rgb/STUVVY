'use client';

import React from 'react';
import { X, Phone, Mail, MessageSquare, ShieldCheck, UserCheck, Clock, ArrowRight } from 'lucide-react';

interface AdminContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLogin: () => void;
}

export const AdminContactModal: React.FC<AdminContactModalProps> = ({
  isOpen,
  onClose,
  onOpenLogin,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-in fade-in duration-200 select-none overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-[32px] w-full max-w-lg max-h-[92dvh] overflow-y-auto p-5 sm:p-7 shadow-2xl relative space-y-4 my-auto">
        
        {/* CLOSE BUTTON */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* HEADER */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 bg-zinc-100 border border-zinc-200 px-3 py-1 rounded-full text-xs font-black text-zinc-900">
            <ShieldCheck className="w-4 h-4 text-zinc-950" />
            <span>Stuvvy Administrator Support</span>
          </div>
          <h2 className="text-2xl font-black font-heading text-zinc-950 tracking-tight">
            Contact Stuvvy Administrator
          </h2>
          <p className="text-xs text-zinc-500 font-medium">
            Contact our hotline or support team to get registered, activate a custom subscription plan, or unlock full 7-day menu access.
          </p>
        </div>

        {/* CONTACT DIRECTORY CARDS */}
        <div className="space-y-2.5">
          {/* STUVVY KITCHEN TEAM */}
          <div className="bg-zinc-50 border border-zinc-200/90 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Stuvvy Kitchen Team</span>
                <span className="text-sm font-black text-zinc-950">+91 9344795832</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
              <a
                href="tel:+919344795832"
                className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold px-3 py-2 rounded-xl transition-all cursor-pointer text-center"
              >
                Call
              </a>
              <a
                href="https://wa.me/919344795832"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* CORPORATE TEAM */}
          <div className="bg-zinc-50 border border-zinc-200/90 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Corporate Desk</span>
                <span className="text-sm font-black text-zinc-950">+91 8438714796</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
              <a
                href="tel:+918438714796"
                className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold px-3 py-2 rounded-xl transition-all cursor-pointer text-center"
              >
                Call
              </a>
              <a
                href="https://wa.me/918438714796"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* ORDERS EMAIL */}
          <div className="bg-zinc-50 border border-zinc-200/90 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Orders Email</span>
                <span className="text-sm font-black text-zinc-950 break-all">Orders@stuvvy.in</span>
              </div>
            </div>
            <a
              href="mailto:Orders@stuvvy.in"
              className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold px-3.5 py-2 rounded-xl transition-all cursor-pointer shrink-0 text-center"
            >
              Email
            </a>
          </div>

          {/* OFFICIAL SUPPORT EMAIL */}
          <div className="bg-zinc-50 border border-zinc-200/90 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Support Email</span>
                <span className="text-sm font-black text-zinc-950 break-all">Stuvvy.in@gmail.com</span>
              </div>
            </div>
            <a
              href="mailto:Stuvvy.in@gmail.com"
              className="bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] text-xs font-extrabold px-3.5 py-2 rounded-xl transition-all cursor-pointer shrink-0 text-center"
            >
              Email
            </a>
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
          <button
            onClick={() => {
              onClose();
              onOpenLogin();
            }}
            className="w-full bg-[#DCF2E3] border border-[#82CAA0] hover:bg-[#CBEAD5] text-[#144D2E] font-extrabold text-xs py-3.5 px-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>Log In / Register Now</span>
          </button>
          
          <button
            onClick={onClose}
            className="w-full sm:w-auto bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold text-xs py-3.5 px-5 rounded-2xl transition-all cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

'use client';

import React, { useEffect, useState } from 'react';
import {
  Users, Mail, Phone, CheckCircle2, RefreshCw, Upload,
  Save, MessageSquare, Clock, AlertCircle
} from 'lucide-react';
import type { CustomerEnquiryRecord, TeamMemberProfile } from '../config/corporateConfig';

interface AdminWebsiteSettingsProps {
  onShowToast?: (msg: string) => void;
}

export const AdminWebsiteSettings: React.FC<AdminWebsiteSettingsProps> = ({ onShowToast }) => {
  const [members, setMembers] = useState<TeamMemberProfile[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [savingTeam, setSavingTeam] = useState(false);

  const [enquiries, setEnquiries] = useState<CustomerEnquiryRecord[]>([]);
  const [loadingEnquiries, setLoadingEnquiries] = useState(true);
  const [updatingEnqId, setUpdatingEnqId] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoadingTeam(true);
    setLoadingEnquiries(true);
    try {
      const [teamRes, enqRes] = await Promise.all([
        fetch('/api/team', { cache: 'no-store' }),
        fetch('/api/enquiries?adminCode=8825', { cache: 'no-store' }),
      ]);
      const teamData = await teamRes.json();
      if (teamData?.success && Array.isArray(teamData.members)) {
        setMembers(teamData.members);
      }
      const enqData = await enqRes.json();
      if (enqData?.success && Array.isArray(enqData.enquiries)) {
        setEnquiries(enqData.enquiries);
      }
    } catch {
      onShowToast?.('Notice: Failed to load team or enquiries.');
    } finally {
      setLoadingTeam(false);
      setLoadingEnquiries(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handlePhotoUpload = (idx: number, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 600;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Center-crop square without distorting face proportions
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = Math.max(0, (img.height - minDim) * 0.25);
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        setMembers((prev) =>
          prev.map((m, i) => (i === idx ? { ...m, photoUrl: dataUrl } : m))
        );
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTeam = async () => {
    setSavingTeam(true);
    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ members, adminCode: '8825' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        onShowToast?.(data?.error || 'Could not save team updates.');
        return;
      }
      setMembers(data.members || members);
      onShowToast?.('Our Team profiles & portraits saved cleanly!');
    } catch {
      onShowToast?.('Network error saving team profiles.');
    } finally {
      setSavingTeam(false);
    }
  };

  const handleEnquiryStatus = async (id: string, status: 'new' | 'in_review' | 'resolved') => {
    setUpdatingEnqId(id);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, adminCode: '8825' }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setEnquiries(data.enquiries || []);
        onShowToast?.(`Enquiry updated to ${status.replace('_', ' ')}`);
      } else {
        onShowToast?.(data?.error || 'Could not update enquiry status');
      }
    } catch {
      onShowToast?.('Failed to update enquiry status.');
    } finally {
      setUpdatingEnqId(null);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* SECTION 1: MANAGE CUSTOMER ENQUIRIES */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h2 className="text-lg font-black font-heading text-zinc-950 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#134E26]" />
              <span>Customer &amp; Corporate Enquiries</span>
            </h2>
            <p className="text-xs text-zinc-500">
              All messages submitted through the Contact Us enquiry form appear here cleanly.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAll}
            className="px-3 py-2 rounded-xl bg-[#FAF8F4] hover:bg-zinc-100 border border-[#EAE6DF] text-xs font-black text-zinc-800 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {loadingEnquiries ? (
          <div className="py-8 text-center text-xs text-zinc-500 font-bold">
            Loading customer enquiries...
          </div>
        ) : enquiries.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500 space-y-1">
            <AlertCircle className="w-6 h-6 text-zinc-300 mx-auto" />
            <div className="font-bold text-zinc-700">No Enquiries Received Yet</div>
            <p>Submissions from /contact-us will be saved and shown here automatically.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {enquiries.map((enq) => (
              <div
                key={enq.id}
                className="p-4 rounded-2xl border border-[#EAE6DF] bg-[#FAF8F4]/70 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-sm text-zinc-950">{enq.fullName}</span>
                    <span className="text-[10px] font-mono font-bold bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded-md">
                      {enq.id}
                    </span>
                    <span className="text-[10px] font-black uppercase bg-[#EAF7EE] text-[#134E26] border border-[#C9E7D2] px-2.5 py-0.5 rounded-full">
                      {enq.department}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-zinc-400 font-mono inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(enq.createdAt).toLocaleString('en-IN')}
                    </span>
                    <select
                      disabled={updatingEnqId === enq.id}
                      value={enq.status}
                      onChange={(e) =>
                        handleEnquiryStatus(enq.id, e.target.value as 'new' | 'in_review' | 'resolved')
                      }
                      className={`text-[11px] font-black px-2.5 py-1 rounded-lg border cursor-pointer ${
                        enq.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : enq.status === 'in_review'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-blue-100 text-blue-900 border-blue-300'
                      }`}
                    >
                      <option value="new">New</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <div className="font-black text-zinc-900">Subject: {enq.subject}</div>
                  <p className="text-zinc-700 leading-relaxed whitespace-pre-wrap">{enq.message}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
                  <a href={`tel:+91${enq.mobileNumber}`} className="inline-flex items-center gap-1 text-[#134E26] hover:underline">
                    <Phone className="w-3.5 h-3.5" />
                    <span>+91 {enq.mobileNumber}</span>
                  </a>
                  <a href={`mailto:${enq.email}`} className="inline-flex items-center gap-1 text-zinc-800 hover:underline">
                    <Mail className="w-3.5 h-3.5" />
                    <span>{enq.email}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: EASY OUR TEAM PROFILE & PHOTOGRAPH EDITOR */}
      <div className="bg-white border border-[#EAE6DF] rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h2 className="text-lg font-black font-heading text-zinc-950 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#134E26]" />
              <span>Manage Our Team Profiles &amp; Photographs</span>
            </h2>
            <p className="text-xs text-zinc-500">
              Update founder portraits, designations, biographies, or key highlights shown on the public /our-team page.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveTeam}
            disabled={savingTeam || loadingTeam}
            className="px-4 py-2.5 rounded-xl bg-[#134E26] hover:bg-[#0E3A1C] disabled:bg-zinc-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingTeam ? 'Saving...' : 'Save Team Changes'}</span>
          </button>
        </div>

        {loadingTeam ? (
          <div className="py-8 text-center text-xs text-zinc-500 font-bold">Loading team profiles...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {members.map((member, idx) => (
              <div key={member.id || idx} className="p-5 rounded-2xl border border-[#EAE6DF] bg-[#FAF8F4]/70 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#C9E7D2] bg-white shrink-0">
                    <img
                      src={member.photoUrl}
                      alt={member.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="space-y-2 flex-1 min-w-0">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-50 border border-[#EAE6DF] text-xs font-black text-zinc-800 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#134E26]" />
                      <span>Upload New Square Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handlePhotoUpload(idx, file);
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={member.photoUrl}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, photoUrl: e.target.value } : m))
                        )
                      }
                      placeholder="Photo URL or /team/..."
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-[11px] font-mono text-zinc-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-zinc-500 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={member.name}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-zinc-500 mb-1">Designation</label>
                    <input
                      type="text"
                      value={member.designation}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, designation: e.target.value } : m))
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 mb-1">
                    Profile Bio (one paragraph per line)
                  </label>
                  <textarea
                    rows={4}
                    value={member.bioParagraphs.join('\n')}
                    onChange={(e) =>
                      setMembers((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, bioParagraphs: e.target.value.split('\n') } : m
                        )
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 mb-1">
                    {member.highlightsTitle} (one point per line)
                  </label>
                  <textarea
                    rows={4}
                    value={member.highlights.join('\n')}
                    onChange={(e) =>
                      setMembers((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, highlights: e.target.value.split('\n') } : m
                        )
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-medium"
                  />
                </div>

                {member.quote !== undefined && (
                  <div>
                    <label className="block text-[10px] font-black uppercase text-zinc-500 mb-1">
                      Founder / Personal Message
                    </label>
                    <textarea
                      rows={3}
                      value={member.quote || ''}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, quote: e.target.value } : m))
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs italic"
                    />
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Live preview on /our-team updates immediately after Save Team Changes.</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

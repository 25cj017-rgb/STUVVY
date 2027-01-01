'use client';

import React, { useState } from 'react';
import {
  Dumbbell,
  Download,
  Utensils,
  Tag,
  Award,
  Truck,
  Check,
  QrCode,
  Globe,
  Mail,
  FileText,
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Building2,
  MapPin,
} from 'lucide-react';
import QRCode from 'qrcode';

const OFFERINGS = [
  {
    title: 'Protein-Focused Meals',
    desc: 'Freshly prepared meals with chicken, eggs, paneer, soya and other protein-rich ingredients.',
    icon: Utensils,
  },
  {
    title: 'Member Benefits',
    desc: 'Monthly 24-bowl packs (₹5,699) and Single Trial Bowls (₹237) built exclusively for gym communities.',
    icon: Tag,
  },
  {
    title: 'Trainer Ambassador Programme',
    desc: 'Referral rewards and benefits for personal trainers guiding member nutrition.',
    icon: Award,
  },
  {
    title: 'Direct Food Delivery',
    desc: 'Scheduled Breakfast or Dinner deliveries across Coimbatore with Sunday off (or your chosen rest day).',
    icon: Truck,
  },
];

const WORKFLOW_STEPS = [
  { code: 'STEP 01: PARTNER', text: 'Submit your gym details below to join with zero kitchen setup or equipment.' },
  { code: 'STEP 02: RECEPTION QR', text: 'Keep our STUVVY PRO QR code at your reception counter for gym members.' },
  { code: 'STEP 03: ORDER', text: 'Members scan, choose ₹237 Trial or ₹5,699 Monthly, and enter your Gym Name & Location.' },
  { code: 'STEP 04: EARN', text: 'Referred gym member orders go straight to Stuvvy Admin for partner commission payouts.' },
];

const BENEFITS = [
  'Recurring referral commission opportunity on every linked gym member plan.',
  'No kitchen setup, staff hiring, or cooking equipment required.',
  'No food wastage or cold-storage inventory management.',
  'Convenient ₹237 single trial bowls so new members can taste immediately.',
  'Reception counter QR code kit and co-branded materials provided.',
  'Complimentary product tasting for your trainers and members.',
  'Direct support from our Coimbatore Partner Desk (+91 84387 14796).',
];

export const StuvvyProGymSection: React.FC = () => {
  const [activeSlide, setActiveSlide] = useState<'all' | 1 | 2 | 3 | 4 | 5 | 6>('all');

  // Direct Gym Partner Application Form State
  const [gymName, setGymName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Coimbatore');
  const [area, setArea] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [mapLocationUrl, setMapLocationUrl] = useState('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [memberNotes, setMemberNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedApp, setSubmittedApp] = useState<{
    trackingId: string;
    gymName: string;
    areaCity: string;
    scannerUrl: string;
    qrDataUrl: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSubmitError('GPS location is not supported on this device. Please paste a Google Maps link or enter your address.');
      return;
    }
    setDetectingGps(true);
    setSubmitError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setMapLocationUrl(`https://maps.google.com/?q=${lat},${lng}`);
        setDetectingGps(false);
      },
      () => {
        setDetectingGps(false);
        setSubmitError('Could not read GPS permission. You can paste your gym Google Maps link directly.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleGymApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const digits = mobileNumber.replace(/\D/g, '').slice(-10);
    if (gymName.trim().length < 2) {
      setSubmitError('Please enter your Gym or Fitness Studio Name.');
      return;
    }
    if (ownerName.trim().length < 2) {
      setSubmitError('Please enter the Owner or Manager Name.');
      return;
    }
    if (digits.length !== 10) {
      setSubmitError('Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (area.trim().length < 2 || fullAddress.trim().length < 8) {
      setSubmitError('Please enter your Gym Area / Locality and Complete Address.');
      return;
    }
    if (mapLocationUrl.trim().length < 6) {
      setSubmitError('Please paste your Gym Google Maps link or tap "Use My GPS Map Pin".');
      return;
    }

    setSubmitting(true);
    try {
      const savedGymName = gymName.trim();
      const savedAreaCity = `${area.trim()}, ${city.trim() || 'Coimbatore'}`;
      const res = await fetch('/api/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationType: 'gym_partner',
          businessOrKitchenName: savedGymName,
          applicantName: ownerName.trim(),
          mobileNumber: digits,
          whatsappNumber: digits,
          email: email.trim(),
          city: city.trim() || 'Coimbatore',
          state: 'Tamil Nadu',
          primaryArea: area.trim(),
          pincode: '',
          fullAddress: fullAddress.trim(),
          mapLocationUrl: mapLocationUrl.trim(),
          serviceableAreas: [area.trim()],
          fssaiStatus: 'not_yet',
          notes: memberNotes.trim() || `STUVVY PRO Gym Partner Application from ${savedGymName}`,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setSubmitError(json?.error || 'Could not submit your gym partnership application. Please try again.');
        return;
      }
      const trackingId = json.application?.id || 'SUBMITTED';
      const scannerUrl =
        json.application?.scannerUrl ||
        `https://stuvvy.in/pro?gym=${encodeURIComponent(savedGymName)}&loc=${encodeURIComponent(savedAreaCity)}&partner=${encodeURIComponent(trackingId)}`;
      const qrDataUrl = await QRCode.toDataURL(scannerUrl, {
        width: 720,
        margin: 2,
        color: { dark: '#144D2E', light: '#FFFFFF' },
        errorCorrectionLevel: 'H',
      });
      setSubmittedApp({
        trackingId,
        gymName: savedGymName,
        areaCity: savedAreaCity,
        scannerUrl,
        qrDataUrl,
      });
      setGymName('');
      setOwnerName('');
      setMobileNumber('');
      setEmail('');
      setArea('');
      setFullAddress('');
      setMapLocationUrl('');
      setMemberNotes('');
    } catch {
      setSubmitError('Network error submitting your application. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Corporate Header Card */}
      <div className="bg-[#FBF7EE] text-[#144D2E] border border-[#D8C79D] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl bg-white p-1.5 border border-[#D8C79D] shrink-0 flex items-center justify-center">
            <img
              src="/stuvvy-full-logo.png"
              alt="STUVVY Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
              <Dumbbell className="w-3.5 h-3.5" />
              <span>STUVVY PRO &bull; YOUR WORKOUT. OUR FUEL.</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#144D2E]">
              STUVVY PRO Gym &amp; Trainer Partnership
            </h2>
            <p className="text-xs sm:text-sm text-[#3D5245] max-w-2xl">
              Offer freshly cooked high-protein meal bowls to your gym members, receive partner commissions, and onboard with zero kitchen setup.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/brochures/stuvvy-pro-fitness-partnership-brochure.pdf"
            download="STUVVY-PRO-Fitness-Partnership-Brochure.pdf"
            className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Partner Brochure (PDF)</span>
          </a>
        </div>
      </div>

      {/* DIRECT GYM PARTNER APPLICATION FORM */}
      <section className="bg-white border border-[#E4D9C5] rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4D9C5] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] text-[10px] font-black uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5" />
              <span>Gym Partner Registration</span>
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#144D2E] mt-2">
              Apply to Partner Your Gym with Stuvvy
            </h3>
            <p className="text-xs text-[#4D6155] mt-0.5">
              Enter your gym name, address, and contact number. Our Coimbatore team reviews applications and activates your commission profile.
            </p>
          </div>
        </div>

        {submittedApp ? (
          <div className="bg-[#ECFDF5] border border-[#82CAA0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#144D2E] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-[#144D2E]">
                      Gym Registered &amp; Dedicated Reception QR Generated for {submittedApp.gymName}
                    </div>
                    <p className="text-xs text-[#3D5245]">
                      Your gym name, map location, address, and contact number are now saved with Stuvvy Admin. Members scanning your custom QR below will auto-tag <strong>{submittedApp.gymName}</strong> for partner commissions.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <div className="flex items-center gap-2 bg-white border border-[#96D4AE] rounded-xl px-3.5 py-2">
                    <div>
                      <div className="text-[9.5px] font-bold uppercase text-[#4D6155]">Tracking ID</div>
                      <div className="text-xs font-mono font-black text-[#144D2E]">{submittedApp.trackingId}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          navigator.clipboard.writeText(submittedApp.trackingId);
                          setCopiedId(true);
                          setTimeout(() => setCopiedId(false), 2000);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-[#FBF7EE] hover:bg-[#DCF2E3] text-[#144D2E] cursor-pointer"
                      title="Copy Tracking ID"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <a
                    href={submittedApp.qrDataUrl}
                    download={`STUVVY-PRO-${submittedApp.gymName.replace(/[^a-zA-Z0-9]+/g, '-')}-QR.png`}
                    className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-extrabold inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {submittedApp.gymName} QR PNG</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setSubmittedApp(null)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FBF7EE] border border-[#C6E1CF] text-[#144D2E] text-xs font-bold cursor-pointer"
                  >
                    Register Another Gym
                  </button>
                </div>
              </div>

              <div className="bg-white border-2 border-[#144D2E] rounded-2xl p-4 flex flex-col items-center justify-center text-center shrink-0">
                <img
                  src={submittedApp.qrDataUrl}
                  alt={`QR Code for ${submittedApp.gymName}`}
                  className="w-32 h-32 object-contain"
                />
                <span className="text-[11px] font-black text-[#144D2E] mt-2">{submittedApp.gymName}</span>
                <span className="text-[9.5px] font-semibold text-[#C2410C]">{submittedApp.areaCity}</span>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGymApplySubmit} className="space-y-4">
            {submitError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Gym / Fitness Studio Name *
                </label>
                <input
                  type="text"
                  required
                  value={gymName}
                  onChange={(e) => setGymName(e.target.value)}
                  placeholder="e.g. Iron Core Fitness"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Owner / Manager Name *
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Karthik R"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Contact Mobile / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Coimbatore"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Area / Locality *
                </label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. RS Puram, Peelamedu"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="gym@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Complete Gym Address *
                </label>
                <input
                  type="text"
                  required
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="Door No, Building / Floor, Street, Landmark, Coimbatore"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-bold text-[#144D2E]">
                    Map Location Link / Pin (Stored in Admin for QR Distribution) *
                  </label>
                  <button
                    type="button"
                    disabled={detectingGps}
                    onClick={handleUseCurrentGps}
                    className="px-3 py-1 rounded-lg bg-[#EFF7F1] hover:bg-[#DCF2E3] border border-[#82CAA0] text-[#144D2E] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                    <span>{detectingGps ? 'Detecting GPS...' : 'Use My GPS Map Pin'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={mapLocationUrl}
                  onChange={(e) => setMapLocationUrl(e.target.value)}
                  placeholder="Paste Google Maps URL (e.g. https://maps.google.com/?q=11.0168,76.9558) or tap GPS Pin"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-[#144D2E] mb-1">
                  Note / Active Members (Optional)
                </label>
                <input
                  type="text"
                  value={memberNotes}
                  onChange={(e) => setMemberNotes(e.target.value)}
                  placeholder="e.g. 250 active members, need counter standee for reception"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] border border-[#D8C79D] text-xs font-semibold text-[#163022] outline-none focus:border-[#1F7A47]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-[11px] text-[#4D6155]">
                Zero kitchen setup required. Our partnership desk will reach out within 24 hours.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting Application...' : 'Submit Gym Partner Application'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Gym Reception Desk QR Card */}
      <div className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[1fr_180px] gap-6 items-center shadow-xs">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[10px] font-black uppercase tracking-wider">
            <QrCode className="w-3.5 h-3.5" />
            <span>Reception Counter QR Kit</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-[#144D2E]">
            Gym Reception Desk QR Code
          </h3>
          <p className="text-xs sm:text-sm text-[#3D5245] leading-relaxed">
            Display this QR code at your gym reception desk so members can order a{' '}
            <strong>Single Trial Bowl (₹237)</strong> or <strong>Monthly 24-Bowl Pack (₹5,699 &bull; 6 bowls/week &bull; Sunday off or chosen day)</strong> and tag your gym name for referral commissions.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href="/brochures/stuvvy-pro-gym-reception-qr-standee.pdf"
              download="STUVVY-PRO-Gym-Reception-QR-Standee.pdf"
              className="px-4 py-2.5 rounded-xl bg-[#144D2E] hover:bg-[#0F3B22] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-[#DCF2E3]" />
              <span>Download Desk QR Poster (PDF)</span>
            </a>
            <a
              href="/images/stuvvy-pro-qr.png"
              download="STUVVY-PRO-Reception-QR.png"
              className="px-4 py-2.5 rounded-xl bg-[#FBF7EE] hover:bg-[#F2E9D5] border border-[#D8C79D] text-[#144D2E] text-xs font-bold inline-flex items-center gap-2 transition-colors"
            >
              <QrCode className="w-4 h-4" />
              <span>Download QR Image</span>
            </a>
            <a
              href="/pro"
              className="px-4 py-2.5 rounded-xl border border-[#EA580C] text-[#C2410C] hover:bg-[#FFF7ED] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>View STUVVY PRO Order Page</span>
            </a>
          </div>
        </div>

        <div className="bg-[#EFF7F1] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-[#82CAA0]">
          <div className="bg-white rounded-xl p-2 border border-[#C6E1CF]">
            <img
              src="/images/stuvvy-pro-qr.png"
              alt="STUVVY PRO Gym Reception QR Code"
              className="w-28 h-28 object-contain"
            />
          </div>
          <span className="font-mono text-[10px] font-bold text-[#144D2E] mt-2">stuvvy.in/pro</span>
          <span className="text-[9px] font-black uppercase tracking-wider text-[#C2410C]">
            Scan &bull; Gym Exclusive
          </span>
        </div>
      </div>

      {/* Proposal Overview Filter Tabs */}
      <div className="bg-white border border-[#E4D9C5] rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all' as const, label: 'All Overview Pages' },
          { id: 1 as const, label: 'Cover' },
          { id: 2 as const, label: 'Opportunity' },
          { id: 3 as const, label: 'Offerings & Pricing' },
          { id: 4 as const, label: 'How It Works' },
          { id: 5 as const, label: 'Benefits' },
          { id: 6 as const, label: 'Contact & QR' },
        ].map((tab) => (
          <button
            key={String(tab.id)}
            type="button"
            onClick={() => setActiveSlide(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
              activeSlide === tab.id
                ? 'bg-[#DCF2E3] text-[#144D2E] border border-[#82CAA0]'
                : 'text-[#4D6155] hover:bg-[#FBF7EE] hover:text-[#144D2E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 6 PROPOSAL CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(activeSlide === 'all' || activeSlide === 1) && (
          <article className="bg-[#FBF7EE] text-[#144D2E] rounded-2xl border border-[#D8C79D] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-white border border-[#D8C79D] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.16em] uppercase text-[#144D2E]">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.12em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E]">
                  Page 01 / 06
                </span>
              </div>

              <div className="space-y-2">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C2410C]">
                  Stuvvy Fitness Partner Proposal &bull; Coimbatore
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-[1.05] text-[#144D2E]">
                  YOU BUILD STRONGER PEOPLE. <span className="text-[#C2410C]">WE FUEL THEIR JOURNEY.</span>
                </h3>
                <p className="text-xs text-[#3D5245]">
                  Fresh protein meals prepared in our Coimbatore kitchen and delivered on schedule for gyms and athletes.
                </p>
              </div>

              <div className="rounded-xl overflow-hidden border border-[#D8C79D] aspect-[16/10] bg-white">
                <img
                  src="/images/stuvvy-pro-chicken-bowl.jpg"
                  alt="Grilled chicken protein rice bowl with vegetables and eggs"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="grid grid-cols-12 gap-3 items-stretch">
                <div className="col-span-5 rounded-xl overflow-hidden border border-[#D8C79D] h-28 bg-white">
                  <img
                    src="/images/stuvvy-pro-athlete.jpg"
                    alt="Post-workout gym athlete"
                    className="w-full h-full object-cover object-[center_20%]"
                  />
                </div>
                <div className="col-span-7 rounded-xl bg-white border border-[#82CAA0] border-l-4 border-l-[#144D2E] p-3.5 flex flex-col justify-center">
                  <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C2410C]">
                    Gym Member Plans
                  </div>
                  <div className="text-sm font-extrabold text-[#144D2E] mt-0.5">Monthly ₹5,699 &bull; Trial ₹237</div>
                </div>
              </div>
            </div>
          </article>
        )}

        {(activeSlide === 'all' || activeSlide === 2) && (
          <article className="bg-white text-[#144D2E] rounded-2xl border border-[#E4D9C5] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E4D9C5] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 02 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C2410C]">The Opportunity</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">LET&apos;S GROW TOGETHER.</h3>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-[#3D5245] leading-relaxed">
                <p className="font-semibold text-[#163022]">
                  Your members invest time, dedication and effort into their fitness journeys, and consistent protein intake makes training results last.
                </p>
                <p>
                  Stuvvy prepares fresh high-protein bowls in our Coimbatore kitchen and delivers them cleanly to your gym members.
                </p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#C6E1CF]">
              <div className="aspect-[16/8]">
                <img
                  src="/images/stuvvy-pro-protein-spread.jpg"
                  alt="Protein-focused bowls"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#EFF7F1] text-[#144D2E] px-4 py-2.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider border-t border-[#C6E1CF]">
                <span>Bridging Fitness &amp; Nutrition</span>
                <span className="text-[#C2410C]">STUVVY PRO</span>
              </div>
            </div>
          </article>
        )}

        {(activeSlide === 'all' || activeSlide === 3) && (
          <article className="bg-white text-[#144D2E] rounded-2xl border border-[#E4D9C5] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E4D9C5] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 03 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C2410C]">What We Offer</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">A COMPLETE FOOD PARTNERSHIP.</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {OFFERINGS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className={`p-4 rounded-xl bg-[#FBF7EE] border border-[#E4D9C5] border-t-[3px] ${
                        idx % 2 === 0 ? 'border-t-[#144D2E]' : 'border-t-[#EA580C]'
                      } space-y-2`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#EFF7F1] border border-[#82CAA0] text-[#144D2E] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#144D2E]">{item.title}</h4>
                      <p className="text-[11px] text-[#3D5245] leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl overflow-hidden border border-[#E4D9C5] h-28">
                <img src="/bowls/paneer-bell-pepper.jpg" alt="Paneer protein bowl" className="w-full h-full object-cover" />
              </div>
              <div className="rounded-xl overflow-hidden border border-[#E4D9C5] h-28">
                <img src="/bowls/soya-chilla-protein.jpg" alt="Soya chunks protein bowl" className="w-full h-full object-cover" />
              </div>
            </div>
          </article>
        )}

        {(activeSlide === 'all' || activeSlide === 4) && (
          <article className="bg-white text-[#144D2E] rounded-2xl border border-[#E4D9C5] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E4D9C5] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 04 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C2410C]">How the Partnership Works</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  SIMPLE FOR YOUR GYM. CONVENIENT FOR MEMBERS.
                </h3>
              </div>

              <div className="space-y-2.5">
                {WORKFLOW_STEPS.map((st, idx) => (
                  <div key={st.code} className="grid grid-cols-[64px_1fr] border border-[#E4D9C5] rounded-xl overflow-hidden">
                    <div
                      className={`flex flex-col items-center justify-center py-3 font-mono font-bold border-r ${
                        idx % 2 === 0
                          ? 'bg-[#EFF7F1] text-[#144D2E] border-[#C6E1CF]'
                          : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
                      }`}
                    >
                      <span className="text-[8px] tracking-widest opacity-80">STEP</span>
                      <span className="text-lg leading-none">0{idx + 1}</span>
                    </div>
                    <div className="p-3 bg-[#FBF7EE] flex flex-col justify-center">
                      <div className="text-[11px] font-extrabold tracking-wider uppercase text-[#144D2E]">{st.code}</div>
                      <div className="text-xs text-[#3D5245] mt-0.5">{st.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FFF7ED] text-[#163022] border border-[#FDBA74] border-l-4 border-l-[#EA580C] text-xs font-medium">
              Flexible partnership models and commission structures can be discussed based on your gym requirements.
            </div>
          </article>
        )}

        {(activeSlide === 'all' || activeSlide === 5) && (
          <article className="bg-white text-[#144D2E] rounded-2xl border border-[#E4D9C5] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#E4D9C5] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 05 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <div className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C2410C]">Partnership Benefits</div>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">WHY PARTNER WITH STUVVY?</h3>
              </div>

              <div className="space-y-2">
                {BENEFITS.map((b, idx) => (
                  <div
                    key={b}
                    className={`px-3.5 py-2.5 rounded-lg bg-[#FBF7EE] border border-[#E4D9C5] border-l-4 ${
                      idx % 2 === 0 ? 'border-l-[#EA580C]' : 'border-l-[#144D2E]'
                    } flex items-center gap-2.5 text-xs font-semibold text-[#163022]`}
                  >
                    <Check className="w-3.5 h-3.5 text-[#C2410C] shrink-0" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#EFF7F1] text-[#144D2E] border border-[#82CAA0] border-t-4 border-t-[#144D2E]">
              <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#C2410C] mb-1">
                STUVVY PRO PROMISE
              </div>
              <div className="text-lg font-extrabold tracking-tight">
                &ldquo;YOU FOCUS ON FITNESS. <span className="text-[#C2410C]">WE TAKE CARE OF THE FOOD.</span>&rdquo;
              </div>
            </div>
          </article>
        )}

        {(activeSlide === 'all' || activeSlide === 6) && (
          <article className="bg-[#FBF7EE] text-[#144D2E] rounded-2xl border border-[#D8C79D] p-6 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4D9C5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#D8C79D] p-1 shrink-0 flex items-center justify-center">
                    <img src="/stuvvy-full-logo.png" alt="STUVVY Logo" className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold tracking-[0.14em] uppercase text-[#144D2E]">STUVVY PRO</div>
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase text-[#C2410C]">YOUR WORKOUT. OUR FUEL.</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D6155]">Page 06 / 06</span>
              </div>

              <div className="space-y-1.5">
                <div className="w-10 h-1 bg-[#EA580C]" />
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-[#144D2E]">
                  LET&apos;S BUILD A STRONGER <span className="text-[#C2410C]">FITNESS COMMUNITY.</span>
                </h3>
                <p className="text-xs font-semibold text-[#3D5245]">Direct contact desk &amp; official Stuvvy Coimbatore details.</p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#96D4AE] border-l-4 border-l-[#144D2E] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] block">Orders Desk</span>
                  <strong className="font-mono text-[#144D2E]">+91 93447 95832 &bull; orders@stuvvy.in</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] block">Gym Partnerships</span>
                  <strong className="font-mono text-[#144D2E]">+91 84387 14796 &bull; stuvvy.in@gmail.com</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] flex items-center gap-1">
                    <Globe className="w-3 h-3 text-[#C2410C]" /> Website &amp; Member Orders
                  </span>
                  <strong className="font-mono text-[#144D2E]">www.stuvvy.in &bull; stuvvy.in/pro</strong>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#4D6155] flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#C2410C]" /> Kitchen Address
                  </span>
                  <strong className="text-[#163022]">Coimbatore 641653 &bull; FSSAI 22426558000927</strong>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#FDBA74] text-[#163022] grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-4 items-center">
                <div className="space-y-2 text-xs">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#C2410C]">
                    Official Reception Order QR
                  </div>
                  <p className="text-xs text-[#3D5245] leading-relaxed">
                    Gym members scan this code to view STUVVY PRO Monthly (₹5,699) and Trial (₹237) bowls and tag your gym during registration.
                  </p>
                </div>
                <div className="border border-[#82CAA0] rounded-lg bg-[#EFF7F1] p-2 flex flex-col items-center justify-center text-center h-28">
                  <div className="bg-white p-1 rounded">
                    <img
                      src="/images/stuvvy-pro-qr.png"
                      alt="STUVVY PRO QR Code"
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <span className="text-[8.5px] font-extrabold uppercase text-[#144D2E] mt-1">STUVVY.IN/PRO</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4D9C5] flex items-center justify-between gap-3">
              <div className="text-xs font-extrabold tracking-tight text-[#144D2E]">
                &ldquo;BETTER FOOD. <span className="text-[#C2410C]">BETTER FUEL.</span> STRONGER COMMUNITIES.&rdquo;
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#4D6155] shrink-0">
                <FileText className="w-3 h-3 text-[#C2410C]" /> PDF
              </span>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};

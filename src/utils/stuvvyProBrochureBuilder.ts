export interface StuvvyProBrochureCustomFields {
  contactPhone?: string;
  instagramHandle?: string;
  representativeName?: string;
}

export interface StuvvyProBrochureAssets {
  logoUrl: string;
  chickenBowlUrl: string;
  athleteUrl: string;
  proteinSpreadUrl: string;
  paneerBowlUrl: string;
  qrCodeUrl?: string;
}

function escapeBrochureHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a print-ready, exact 6-page A4 Portrait (210mm x 297mm) HTML document
 * for the STUVVY PRO — Fitness Partner Programme corporate brochure.
 * Strictly obeys: black/white + subtle orange palette, unmodified Stuvvy logo,
 * realistic photography, and zero invented stats/certifications/phone numbers.
 */
export function buildStuvvyProBrochureHtml(
  assets: StuvvyProBrochureAssets,
  custom?: StuvvyProBrochureCustomFields
): string {
  const phoneVal = (custom?.contactPhone || '').trim();
  const instaVal = (custom?.instagramHandle || '').trim();
  const repVal = (custom?.representativeName || '').trim();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>STUVVY PRO — Fitness Partner Programme Brochure</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 210mm;
      background: #EAEAEA;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      color: #0B0B0C;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .font-display {
      font-family: 'Bebas Neue', 'Plus Jakarta Sans', Arial, sans-serif;
      letter-spacing: 0.03em;
    }
    .font-mono-tech {
      font-family: 'JetBrains Mono', Consolas, monospace;
    }
    .a4-page {
      width: 210mm;
      height: 297mm;
      background: #FFFFFF;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 13mm 15mm 12mm;
      margin: 0 auto 10mm;
      page-break-after: always;
      break-after: page;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .a4-page:last-child {
      page-break-after: auto;
      break-after: auto;
      margin-bottom: 0;
    }
    .a4-page-dark {
      background: #0B0B0C;
      color: #FFFFFF;
    }
    @media print {
      html, body {
        width: 210mm;
        background: #FFFFFF !important;
      }
      .a4-page {
        margin: 0 !important;
        box-shadow: none !important;
      }
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 4.5mm;
      border-bottom: 1px solid #E2E2E5;
    }
    .a4-page-dark .top-bar {
      border-bottom-color: #27272A;
    }
    .brand-lockup {
      display: flex;
      align-items: center;
      gap: 3.5mm;
    }
    .logo-plate {
      width: 12.5mm;
      height: 12.5mm;
      background: #FFFFFF;
      border: 1px solid #E2E2E5;
      border-radius: 2mm;
      padding: 1mm;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .logo-plate img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    .brand-meta-title {
      font-size: 9pt;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #0B0B0C;
    }
    .a4-page-dark .brand-meta-title {
      color: #FFFFFF;
    }
    .brand-meta-sub {
      font-size: 7.5pt;
      font-weight: 600;
      color: #EA580C;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-top: 0.4mm;
    }
    .page-index {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #52525B;
    }
    .a4-page-dark .page-index {
      color: #A1A1AA;
    }
    .accent-bar {
      width: 14mm;
      height: 1.1mm;
      background: #EA580C;
      margin-bottom: 3.5mm;
    }
    .footer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-top: 3.5mm;
      border-top: 1px solid #E2E2E5;
      font-size: 7.5pt;
      color: #52525B;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 600;
    }
    .a4-page-dark .footer-bar {
      border-top-color: #27272A;
      color: #A1A1AA;
    }
    .orange-text {
      color: #EA580C;
    }
  </style>
</head>
<body>

  <!-- =================================================================== -->
  <!-- PAGE 1 — COVER                                                      -->
  <!-- =================================================================== -->
  <section class="a4-page a4-page-dark">
    <div>
      <!-- Top Brand Header -->
      <div class="top-bar" style="padding-bottom: 5mm;">
        <div class="brand-lockup">
          <div class="logo-plate" style="width: 16mm; height: 16mm; padding: 1.2mm;">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Official Logo" />
          </div>
          <div>
            <div class="brand-meta-title" style="font-size: 11pt; letter-spacing: 0.18em;">STUVVY PRO</div>
            <div class="brand-meta-sub" style="font-size: 8pt;">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index" style="border: 1px solid #3F3F46; padding: 1.5mm 3.5mm; border-radius: 999px; color: #FFFFFF;">
          FITNESS PARTNER PROGRAMME
        </div>
      </div>

      <!-- Cover Editorial Headline -->
      <div style="margin-top: 7mm;">
        <div class="accent-bar" style="width: 18mm; height: 1.3mm;"></div>
        <div style="font-size: 8.5pt; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2.5mm;">
          Introducing the Stuvvy Fitness Partner Programme
        </div>
        <h1 class="font-display" style="font-size: 40pt; line-height: 0.96; color: #FFFFFF; margin-bottom: 4mm;">
          YOU BUILD STRONGER PEOPLE.<br />
          <span class="orange-text">WE FUEL THEIR JOURNEY.</span>
        </h1>
        <p style="font-size: 11pt; line-height: 1.5; color: #D4D4D8; max-width: 158mm; font-weight: 500;">
          A smarter food partnership for gyms, trainers and fitness communities.
        </p>
      </div>

      <!-- Cover Realistic Visual Grid: Hero Chicken Protein Bowl + Gym Athlete -->
      <div style="margin-top: 7mm; position: relative;">
        <div style="width: 100%; height: 122mm; border-radius: 3mm; overflow: hidden; border: 1px solid #27272A; position: relative; background: #141416;">
          <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="Grilled chicken protein rice bowl with vegetables and eggs" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
        </div>

        <div style="display: grid; grid-template-columns: 78mm 1fr; gap: 5mm; margin-top: 4.5mm; align-items: stretch;">
          <div style="height: 44mm; border-radius: 2.5mm; overflow: hidden; border: 1px solid #27272A; background: #141416;">
            <img src="${escapeBrochureHtml(assets.athleteUrl)}" alt="Post-workout gym athlete" style="width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block;" />
          </div>
          <div style="border: 1px solid #27272A; border-left: 2.5mm solid #EA580C; background: #141416; border-radius: 2.5mm; padding: 5mm 6mm; display: flex; flex-direction: column; justify-content: center;">
            <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
              BUSINESS PARTNERSHIP PROPOSAL
            </div>
            <div class="font-display" style="font-size: 19pt; line-height: 1.05; color: #FFFFFF; margin-bottom: 2mm;">
              STUVVY PRO • GYM COLLABORATION
            </div>
            <div style="font-size: 8.8pt; line-height: 1.45; color: #A1A1AA;">
              Protein-focused daily nutrition designed around training schedules — zero kitchen setup required at your facility.
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Cover Footer -->
    <div class="footer-bar">
      <span>STUVVY PRO &bull; YOUR WORKOUT. OUR FUEL.</span>
      <span class="font-mono-tech">PAGE 01 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 2 — THE OPPORTUNITY                                            -->
  <!-- =================================================================== -->
  <section class="a4-page">
    <div>
      <div class="top-bar">
        <div class="brand-lockup">
          <div class="logo-plate">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" />
          </div>
          <div>
            <div class="brand-meta-title">STUVVY PRO</div>
            <div class="brand-meta-sub">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index">02 &bull; THE OPPORTUNITY</div>
      </div>

      <div style="margin-top: 10mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
          THE OPPORTUNITY
        </div>
        <h2 class="font-display" style="font-size: 38pt; line-height: 0.98; color: #0B0B0C; margin-bottom: 7mm;">
          LET&apos;S GROW TOGETHER.
        </h2>

        <div style="display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 7mm; align-items: stretch;">
          <!-- Left Editorial Copy -->
          <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 5mm;">
            <div style="space-y: 4mm;">
              <p style="font-size: 11.5pt; line-height: 1.65; color: #18181B; font-weight: 600; margin-bottom: 5mm;">
                Your members invest time, dedication and effort into their fitness journeys. But nutrition is equally important.
              </p>
              <p style="font-size: 10.5pt; line-height: 1.7; color: #3F3F46; margin-bottom: 5mm;">
                Stuvvy wants to bridge the gap between fitness and everyday nutrition by bringing convenient, protein-focused meals directly to gym communities.
              </p>
              <p style="font-size: 10.5pt; line-height: 1.7; color: #0B0B0C; font-weight: 700;">
                We are inviting gyms and fitness centres to become official Stuvvy Fitness Partners.
              </p>
            </div>

            <div style="border-top: 1px solid #E4E4E7; padding-top: 5mm; display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
              <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 2px solid #0B0B0C; padding: 4mm;">
                <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
                  INSIDE THE GYM
                </div>
                <div style="font-size: 9.5pt; font-weight: 700; color: #0B0B0C; margin-bottom: 1mm;">
                  Dedicated Training
                </div>
                <div style="font-size: 8.5pt; line-height: 1.45; color: #52525B;">
                  Strength, conditioning and coaching led by your facility team.
                </div>
              </div>
              <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 2px solid #EA580C; padding: 4mm;">
                <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
                  OUTSIDE THE GYM
                </div>
                <div style="font-size: 9.5pt; font-weight: 700; color: #0B0B0C; margin-bottom: 1mm;">
                  Consistent Nutrition
                </div>
                <div style="font-size: 8.5pt; line-height: 1.45; color: #52525B;">
                  Protein-focused daily meals prepared fresh and delivered on schedule.
                </div>
              </div>
            </div>
          </div>

          <!-- Right Tall Athlete Editorial Portrait -->
          <div style="border-radius: 2.5mm; overflow: hidden; border: 1px solid #E4E4E7; height: 112mm; background: #141416;">
            <img src="${escapeBrochureHtml(assets.athleteUrl)}" alt="Post-workout fitness athlete" style="width: 100%; height: 100%; object-fit: cover; object-position: center 15%; display: block;" />
          </div>
        </div>

        <!-- Bottom Wide Editorial Food Photography Strip -->
        <div style="margin-top: 8mm; border: 1px solid #E4E4E7; border-radius: 2.5mm; overflow: hidden;">
          <div style="height: 62mm; overflow: hidden;">
            <img src="${escapeBrochureHtml(assets.proteinSpreadUrl)}" alt="Chicken, paneer and egg protein bowls" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
          </div>
          <div style="background: #0B0B0C; color: #FFFFFF; padding: 3.5mm 5mm; display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 8.5pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;">
              Bridging Fitness &amp; Everyday Nutrition
            </span>
            <span style="font-size: 8pt; font-weight: 700; color: #EA580C; letter-spacing: 0.1em; text-transform: uppercase;">
              STUVVY PRO PARTNER NETWORK
            </span>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; THE OPPORTUNITY</span>
      <span class="font-mono-tech">PAGE 02 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 3 — WHAT WE OFFER                                              -->
  <!-- =================================================================== -->
  <section class="a4-page">
    <div>
      <div class="top-bar">
        <div class="brand-lockup">
          <div class="logo-plate">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" />
          </div>
          <div>
            <div class="brand-meta-title">STUVVY PRO</div>
            <div class="brand-meta-sub">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index">03 &bull; WHAT WE OFFER</div>
      </div>

      <div style="margin-top: 9mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
          WHAT WE OFFER
        </div>
        <h2 class="font-display" style="font-size: 36pt; line-height: 0.98; color: #0B0B0C; margin-bottom: 7mm;">
          A COMPLETE FOOD PARTNERSHIP.
        </h2>

        <!-- 4 Structured Offering Cards -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5mm;">
          <!-- 1 -->
          <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 1.5mm solid #0B0B0C; border-radius: 2mm; padding: 6mm;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4mm;">
              <div style="width: 10mm; height: 10mm; background: #0B0B0C; border-radius: 2mm; display: flex; align-items: center; justify-content: center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>
                </svg>
              </div>
              <span class="font-mono-tech" style="font-size: 9pt; font-weight: 700; color: #EA580C;">01</span>
            </div>
            <h3 style="font-size: 10.5pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #0B0B0C; margin-bottom: 2mm;">
              PROTEIN-FOCUSED MEALS
            </h3>
            <p style="font-size: 9.5pt; line-height: 1.55; color: #3F3F46;">
              Freshly prepared meals with chicken, eggs, paneer, soya and other protein-rich ingredients.
            </p>
          </div>

          <!-- 2 -->
          <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 1.5mm solid #EA580C; border-radius: 2mm; padding: 6mm;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4mm;">
              <div style="width: 10mm; height: 10mm; background: #0B0B0C; border-radius: 2mm; display: flex; align-items: center; justify-content: center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg>
              </div>
              <span class="font-mono-tech" style="font-size: 9pt; font-weight: 700; color: #EA580C;">02</span>
            </div>
            <h3 style="font-size: 10.5pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #0B0B0C; margin-bottom: 2mm;">
              EXCLUSIVE MEMBER BENEFITS
            </h3>
            <p style="font-size: 9.5pt; line-height: 1.55; color: #3F3F46;">
              Special discounts and offers exclusively for your gym members.
            </p>
          </div>

          <!-- 3 -->
          <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 1.5mm solid #EA580C; border-radius: 2mm; padding: 6mm;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4mm;">
              <div style="width: 10mm; height: 10mm; background: #0B0B0C; border-radius: 2mm; display: flex; align-items: center; justify-content: center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
                </svg>
              </div>
              <span class="font-mono-tech" style="font-size: 9pt; font-weight: 700; color: #EA580C;">03</span>
            </div>
            <h3 style="font-size: 10.5pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #0B0B0C; margin-bottom: 2mm;">
              TRAINER AMBASSADOR PROGRAMME
            </h3>
            <p style="font-size: 9.5pt; line-height: 1.55; color: #3F3F46;">
              Referral rewards and exclusive benefits for personal trainers.
            </p>
          </div>

          <!-- 4 -->
          <div style="background: #F7F7F8; border: 1px solid #E4E4E7; border-top: 1.5mm solid #0B0B0C; border-radius: 2mm; padding: 6mm;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4mm;">
              <div style="width: 10mm; height: 10mm; background: #0B0B0C; border-radius: 2mm; display: flex; align-items: center; justify-content: center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>
                </svg>
              </div>
              <span class="font-mono-tech" style="font-size: 9pt; font-weight: 700; color: #EA580C;">04</span>
            </div>
            <h3 style="font-size: 10.5pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #0B0B0C; margin-bottom: 2mm;">
              DIRECT FOOD DELIVERY
            </h3>
            <p style="font-size: 9.5pt; line-height: 1.55; color: #3F3F46;">
              Convenient ordering and scheduled deliveries for gym members.
            </p>
          </div>
        </div>

        <!-- Realistic Food Photography Gallery -->
        <div style="margin-top: 7mm;">
          <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #52525B; margin-bottom: 2.5mm;">
            FRESH PROTEIN PREPARATION &bull; REAL KITCHEN PHOTOGRAPHY
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
            <div style="border: 1px solid #E4E4E7; border-radius: 2mm; overflow: hidden;">
              <div style="height: 55mm; overflow: hidden;">
                <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="Grilled chicken and egg protein bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
              </div>
              <div style="padding: 2.5mm 3.5mm; background: #0B0B0C; color: #FFFFFF; font-size: 8pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
                Grilled Chicken &amp; Egg Bowl
              </div>
            </div>
            <div style="border: 1px solid #E4E4E7; border-radius: 2mm; overflow: hidden;">
              <div style="height: 55mm; overflow: hidden;">
                <img src="${escapeBrochureHtml(assets.paneerBowlUrl)}" alt="Seared paneer protein bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
              </div>
              <div style="padding: 2.5mm 3.5mm; background: #0B0B0C; color: #FFFFFF; font-size: 8pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
                Seared Paneer Protein Bowl
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; WHAT WE OFFER</span>
      <span class="font-mono-tech">PAGE 03 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 4 — HOW THE PARTNERSHIP WORKS                                  -->
  <!-- =================================================================== -->
  <section class="a4-page">
    <div>
      <div class="top-bar">
        <div class="brand-lockup">
          <div class="logo-plate">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" />
          </div>
          <div>
            <div class="brand-meta-title">STUVVY PRO</div>
            <div class="brand-meta-sub">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index">04 &bull; HOW IT WORKS</div>
      </div>

      <div style="margin-top: 9mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
          HOW THE PARTNERSHIP WORKS
        </div>
        <h2 class="font-display" style="font-size: 34pt; line-height: 1.0; color: #0B0B0C; margin-bottom: 8mm;">
          SIMPLE FOR YOU.<br />
          CONVENIENT FOR YOUR MEMBERS.
        </h2>

        <!-- Clean 4-Step Vertical Architectural Flow -->
        <div style="display: flex; flex-direction: column; gap: 4.5mm;">
          ${[
            {
              num: '01',
              stepLabel: 'STEP 01 — PARTNER',
              desc: 'Your gym joins the Stuvvy Fitness Partner Programme.',
              accent: '#0B0B0C',
            },
            {
              num: '02',
              stepLabel: 'STEP 02 — PROMOTE',
              desc: 'We provide branded QR codes, posters and promotional materials.',
              accent: '#EA580C',
            },
            {
              num: '03',
              stepLabel: 'STEP 03 — ORDER',
              desc: 'Gym members scan, browse our menu and place their orders.',
              accent: '#0B0B0C',
            },
            {
              num: '04',
              stepLabel: 'STEP 04 — EARN',
              desc: 'Your gym receives agreed referral commissions on qualifying orders.',
              accent: '#EA580C',
            },
          ]
            .map(
              (s) => `
            <div style="display: grid; grid-template-columns: 24mm 1fr; border: 1px solid #E4E4E7; border-radius: 2mm; overflow: hidden; background: #FFFFFF;">
              <div style="background: ${s.accent}; color: #FFFFFF; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 5mm 2mm;">
                <span style="font-size: 7pt; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.85;">STEP</span>
                <span class="font-display" style="font-size: 26pt; line-height: 1;">${s.num}</span>
              </div>
              <div style="padding: 5.5mm 6mm; display: flex; flex-direction: column; justify-content: center; background: #F7F7F8;">
                <div style="font-size: 9.5pt; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #0B0B0C; margin-bottom: 1.5mm;">
                  ${s.stepLabel}
                </div>
                <div style="font-size: 10.5pt; line-height: 1.5; color: #27272A; font-weight: 500;">
                  ${s.desc}
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <!-- Subtle Commercial Flexibility Note -->
        <div style="margin-top: 7mm; background: #0B0B0C; color: #FFFFFF; border-left: 2mm solid #EA580C; border-radius: 2mm; padding: 5mm 6mm;">
          <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.2mm;">
            PARTNERSHIP TERMS
          </div>
          <p style="font-size: 10pt; line-height: 1.5; color: #F4F4F5; font-weight: 500;">
            &ldquo;Flexible partnership models and commission structures can be discussed based on gym requirements.&rdquo;
          </p>
        </div>

        <!-- Visual Separator Strip -->
        <div style="margin-top: 6mm; height: 40mm; border-radius: 2mm; overflow: hidden; border: 1px solid #E4E4E7;">
          <img src="${escapeBrochureHtml(assets.proteinSpreadUrl)}" alt="Protein meal selection" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; HOW THE PARTNERSHIP WORKS</span>
      <span class="font-mono-tech">PAGE 04 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 5 — PARTNERSHIP BENEFITS                                       -->
  <!-- =================================================================== -->
  <section class="a4-page">
    <div>
      <div class="top-bar">
        <div class="brand-lockup">
          <div class="logo-plate">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" />
          </div>
          <div>
            <div class="brand-meta-title">STUVVY PRO</div>
            <div class="brand-meta-sub">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index">05 &bull; PARTNERSHIP BENEFITS</div>
      </div>

      <div style="margin-top: 9mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
          PARTNERSHIP BENEFITS
        </div>
        <h2 class="font-display" style="font-size: 38pt; line-height: 0.98; color: #0B0B0C; margin-bottom: 6mm;">
          WHY PARTNER WITH STUVVY?
        </h2>

        <div style="display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 6mm; align-items: stretch;">
          <!-- 7 Structured Operational & Commercial Benefits -->
          <div style="display: flex; flex-direction: column; gap: 2.8mm;">
            ${[
              'Additional revenue opportunity for your gym.',
              'No need to operate a kitchen.',
              'No food inventory management.',
              'Exclusive member discounts.',
              'Complimentary product tasting.',
              'Co-branded promotional campaigns.',
              'Dedicated partnership support.',
            ]
              .map(
                (item, idx) => `
              <div style="display: flex; align-items: center; gap: 3.5mm; padding: 3.5mm 4.5mm; background: #F7F7F8; border: 1px solid #E4E4E7; border-left: 1.3mm solid ${idx % 2 === 0 ? '#EA580C' : '#0B0B0C'}; border-radius: 1.5mm;">
                <span class="font-mono-tech" style="font-size: 8.5pt; font-weight: 700; color: #EA580C; min-width: 6mm;">0${idx + 1}</span>
                <span style="font-size: 10pt; font-weight: 600; color: #18181B;">${item}</span>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- Vertical Visual Pair -->
          <div style="display: flex; flex-direction: column; gap: 4mm;">
            <div style="flex: 1; border-radius: 2mm; overflow: hidden; border: 1px solid #E4E4E7; min-height: 58mm;">
              <img src="${escapeBrochureHtml(assets.paneerBowlUrl)}" alt="Paneer protein bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
            <div style="flex: 1; border-radius: 2mm; overflow: hidden; border: 1px solid #E4E4E7; min-height: 58mm;">
              <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="Chicken and egg protein bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
          </div>
        </div>

        <!-- Highlight Manifesto Box -->
        <div style="margin-top: 8mm; background: #0B0B0C; color: #FFFFFF; border-radius: 2.5mm; padding: 8mm 8mm; border-top: 2mm solid #EA580C;">
          <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
            THE STUVVY PRO PROMISE
          </div>
          <div class="font-display" style="font-size: 27pt; line-height: 1.05; color: #FFFFFF;">
            &ldquo;YOU FOCUS ON FITNESS. <span class="orange-text">WE TAKE CARE OF THE FOOD.</span>&rdquo;
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; PARTNERSHIP BENEFITS</span>
      <span class="font-mono-tech">PAGE 05 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 6 — LET'S CONNECT                                              -->
  <!-- =================================================================== -->
  <section class="a4-page a4-page-dark">
    <div>
      <div class="top-bar">
        <div class="brand-lockup">
          <div class="logo-plate" style="width: 14mm; height: 14mm;">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Official Logo" />
          </div>
          <div>
            <div class="brand-meta-title">STUVVY PRO</div>
            <div class="brand-meta-sub">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index">06 &bull; LET&apos;S CONNECT</div>
      </div>

      <div style="margin-top: 10mm;">
        <div class="accent-bar" style="width: 18mm; height: 1.3mm;"></div>
        <h2 class="font-display" style="font-size: 38pt; line-height: 0.98; color: #FFFFFF; margin-bottom: 3.5mm;">
          LET&apos;S BUILD A STRONGER<br />
          <span class="orange-text">FITNESS COMMUNITY.</span>
        </h2>
        <p style="font-size: 12pt; font-weight: 600; color: #E4E4E7; margin-bottom: 8mm;">
          Become an Official STUVVY PRO Fitness Partner.
        </p>

        <!-- Primary Official Contact Information -->
        <div style="background: #141416; border: 1px solid #27272A; border-left: 2mm solid #EA580C; border-radius: 2.5mm; padding: 6mm; margin-bottom: 6mm;">
          <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 4mm;">
            OFFICIAL PARTNER DESK
          </div>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm;">
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #A1A1AA; margin-bottom: 1mm;">
                BRAND
              </div>
              <div style="font-size: 12pt; font-weight: 800; color: #FFFFFF;">STUVVY</div>
            </div>
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #A1A1AA; margin-bottom: 1mm;">
                WEBSITE
              </div>
              <div class="font-mono-tech" style="font-size: 10.5pt; font-weight: 700; color: #FFFFFF;">www.stuvvy.in</div>
            </div>
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #A1A1AA; margin-bottom: 1mm;">
                EMAIL
              </div>
              <div class="font-mono-tech" style="font-size: 10.5pt; font-weight: 700; color: #FFFFFF;">orders@stuvvy.in</div>
            </div>
          </div>
        </div>

        <!-- Defined Placeholders Grid (Never Invent Phone Numbers / Fake QR) -->
        <div style="background: #FFFFFF; color: #0B0B0C; border-radius: 2.5mm; padding: 6.5mm; display: grid; grid-template-columns: 1fr 44mm; gap: 6mm; align-items: stretch;">
          <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 4.5mm;">
            <div>
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
                BUSINESS CONTACT NUMBER
              </div>
              <div style="border-bottom: 1.5px dashed #A1A1AA; padding: 2mm 0 2.5mm; font-family: 'JetBrains Mono', monospace; font-size: 11pt; font-weight: 700; color: ${phoneVal ? '#0B0B0C' : '#A1A1AA'};">
                ${phoneVal ? escapeBrochureHtml(phoneVal) : '[ +91 ____ ______ ]'}
              </div>
            </div>

            <div>
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
                INSTAGRAM HANDLE
              </div>
              <div style="border-bottom: 1.5px dashed #A1A1AA; padding: 2mm 0 2.5mm; font-family: 'JetBrains Mono', monospace; font-size: 11pt; font-weight: 700; color: ${instaVal ? '#0B0B0C' : '#A1A1AA'};">
                ${instaVal ? escapeBrochureHtml(instaVal) : '[ @__________________ ]'}
              </div>
            </div>

            <div>
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
                GYM PARTNERSHIP REPRESENTATIVE
              </div>
              <div style="border-bottom: 1.5px dashed #A1A1AA; padding: 2mm 0 2.5mm; font-size: 11pt; font-weight: 700; color: ${repVal ? '#0B0B0C' : '#A1A1AA'};">
                ${repVal ? escapeBrochureHtml(repVal) : '[ Representative Name & Role ]'}
              </div>
            </div>
          </div>

          <!-- Dedicated QR Code Placement Frame -->
          <div style="border: 1.5px ${assets.qrCodeUrl ? 'solid #0B0B0C' : 'dashed #52525B'}; border-radius: 2mm; background: ${assets.qrCodeUrl ? '#FFFFFF' : '#F7F7F8'}; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 3mm;">
            ${
              assets.qrCodeUrl
                ? `<img src="${escapeBrochureHtml(assets.qrCodeUrl)}" alt="Scan STUVVY PRO Reception QR" style="width: 34mm; height: 34mm; object-fit: contain; display: block;" />
                   <div style="font-size: 6.8pt; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #EA580C; margin-top: 1.5mm;">
                     SCAN &bull; STUVVY.IN/PRO
                   </div>`
                : `<div style="width: 10mm; height: 10mm; border: 1.5px solid #0B0B0C; margin-bottom: 3mm; display: flex; align-items: center; justify-content: center;">
                     <div style="width: 4mm; height: 4mm; background: #EA580C;"></div>
                   </div>
                   <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #0B0B0C;">
                     QR CODE
                   </div>
                   <div style="font-size: 7pt; color: #71717A; margin-top: 1mm;">
                     Partner Onboarding Scan
                   </div>`
            }
          </div>
        </div>

        <!-- Original Brand Logo Signature + Food Visual Strip -->
        <div style="margin-top: 7mm; display: grid; grid-template-columns: 36mm 1fr; gap: 5mm; align-items: center;">
          <div style="background: #FFFFFF; border-radius: 2.5mm; padding: 4mm; text-align: center;">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Original Logo" style="width: 24mm; height: 24mm; object-fit: contain; margin: 0 auto; display: block;" />
          </div>
          <div style="border-left: 1.5mm solid #EA580C; padding-left: 5mm;">
            <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #EA580C; margin-bottom: 1.5mm;">
              OFFICIAL CORPORATE PROPOSAL &bull; STUVVY PRO
            </div>
            <div class="font-display" style="font-size: 24pt; line-height: 1.05; color: #FFFFFF;">
              &ldquo;BETTER FOOD. BETTER FUEL. STRONGER COMMUNITIES.&rdquo;
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; WWW.STUVVY.IN &bull; ORDERS@STUVVY.IN</span>
      <span class="font-mono-tech">PAGE 06 / 06</span>
    </div>
  </section>

</body>
</html>`;
}

/**
 * Generates a print-ready 1-page A4 Portrait Gym Reception Counter QR Standee
 * directing members straight to https://stuvvy.in/pro for Single Trial (₹237)
 * or Monthly Pack (₹5,699 • 24 Bowls • 6/wk) protein bowl subscriptions.
 */
export function buildGymReceptionQrStandeeHtml(assets: {
  logoUrl: string;
  qrCodeUrl: string;
  chickenBowlUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>STUVVY PRO — Gym Reception QR Standee</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #0B0B0C;
      color: #FFFFFF;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .standee-sheet {
      width: 210mm;
      height: 297mm;
      padding: 13mm 15mm;
      background: #0B0B0C;
      color: #FFFFFF;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .font-display { font-family: 'Bebas Neue', 'Inter', sans-serif; letter-spacing: 0.03em; }
    .font-mono-tech { font-family: 'JetBrains Mono', monospace; }
  </style>
</head>
<body>
  <section class="standee-sheet">
    <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #27272A; padding-bottom: 4.5mm;">
      <div style="display: flex; align-items: center; gap: 3.5mm;">
        <div style="width: 14mm; height: 14mm; background: #FFFFFF; border-radius: 2mm; padding: 1.4mm; display: flex; align-items: center; justify-content: center;">
          <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" style="width: 100%; height: 100%; object-fit: contain;" />
        </div>
        <div>
          <div style="font-size: 10pt; font-weight: 900; letter-spacing: 0.14em; color: #FFFFFF;">STUVVY PRO</div>
          <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.14em; color: #EA580C;">YOUR WORKOUT. OUR FUEL.</div>
        </div>
      </div>
      <div style="padding: 1.8mm 3.5mm; border-radius: 999px; border: 1px solid #EA580C; font-size: 7.5pt; font-weight: 800; letter-spacing: 0.16em; color: #FB923C; text-transform: uppercase;">
        EXCLUSIVE FOR GYM MEMBERS
      </div>
    </div>

    <div style="margin-top: 6mm; text-align: center;">
      <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase; color: #EA580C; margin-bottom: 2mm;">
        GYM RECEPTION ORDER SCANNER
      </div>
      <h1 class="font-display" style="font-size: 46pt; line-height: 0.94; color: #FFFFFF;">
        SCAN FOR <span style="color: #EA580C;">PROTEIN BOWLS</span>
      </h1>
      <p style="font-size: 10.5pt; color: #D4D4D8; margin-top: 2.5mm;">
        Freshly cooked Chicken, Eggs, Paneer &amp; Soya Bowls &bull; Breakfast OR Dinner Delivery
      </p>
    </div>

    <!-- Center QR Hero Box -->
    <div style="margin: 6mm auto 0; width: 108mm; background: #FFFFFF; color: #0B0B0C; border-radius: 4mm; padding: 6mm; border: 2mm solid #EA580C; text-align: center;">
      <img src="${escapeBrochureHtml(assets.qrCodeUrl)}" alt="Scan to open STUVVY PRO" style="width: 78mm; height: 78mm; object-fit: contain; margin: 0 auto; display: block;" />
      <div class="font-mono-tech" style="font-size: 10pt; font-weight: 800; color: #0B0B0C; margin-top: 3mm; letter-spacing: 0.04em;">
        HTTPS://STUVVY.IN/PRO
      </div>
      <div style="font-size: 8pt; font-weight: 700; color: #EA580C; text-transform: uppercase; letter-spacing: 0.12em; margin-top: 1mm;">
        SCAN WITH CAMERA &bull; ORDER IN 60 SECONDS
      </div>
    </div>

    <!-- Dual Pricing + Weekly Schedule Cards -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4.5mm; margin-top: 6mm;">
      <div style="background: #141416; border: 1px solid #27272A; border-top: 1.5mm solid #EA580C; border-radius: 2.5mm; padding: 4.5mm 5mm;">
        <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #EA580C;">
          MONTHLY PACK
        </div>
        <div class="font-display" style="font-size: 30pt; line-height: 1; color: #FFFFFF; margin-top: 1.5mm;">
          &#8377;5,699 <span style="font-family: 'Inter', sans-serif; font-size: 9pt; font-weight: 600; color: #A1A1AA;">/ MONTH</span>
        </div>
        <p style="font-size: 8.5pt; color: #D4D4D8; margin-top: 1.5mm; line-height: 1.4;">
          24 Protein Bowls (6 bowls/week). Sunday off by default, or choose any weekday rest day.
        </p>
      </div>

      <div style="background: #141416; border: 1px solid #27272A; border-top: 1.5mm solid #FFFFFF; border-radius: 2.5mm; padding: 4.5mm 5mm;">
        <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #E4E4E7;">
          SINGLE TRIAL BOWL
        </div>
        <div class="font-display" style="font-size: 30pt; line-height: 1; color: #FFFFFF; margin-top: 1.5mm;">
          &#8377;237 <span style="font-family: 'Inter', sans-serif; font-size: 9pt; font-weight: 600; color: #A1A1AA;">/ TRIAL BOWL</span>
        </div>
        <p style="font-size: 8.5pt; color: #D4D4D8; margin-top: 1.5mm; line-height: 1.4;">
          Try a fresh single protein bowl first &mdash; priced directly from our 24-bowl monthly pack.
        </p>
      </div>
    </div>

    <!-- Food Photography Strip + Footer -->
    <div style="margin-top: 5mm; display: grid; grid-template-columns: 38mm 1fr; gap: 4.5mm; align-items: center; background: #141416; border: 1px solid #27272A; border-radius: 2.5mm; padding: 3mm;">
      <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="STUVVY PRO Protein Bowl" style="width: 38mm; height: 24mm; object-fit: cover; border-radius: 1.5mm; display: block;" />
      <div>
        <div style="font-size: 9.5pt; font-weight: 800; color: #FFFFFF;">
          YOU BUILD STRONGER PEOPLE. WE FUEL THEIR JOURNEY.
        </div>
        <div class="font-mono-tech" style="font-size: 8pt; color: #A1A1AA; margin-top: 1.2mm;">
          WWW.STUVVY.IN/PRO &bull; ORDERS@STUVVY.IN
        </div>
      </div>
    </div>
  </section>
</body>
</html>`;
}

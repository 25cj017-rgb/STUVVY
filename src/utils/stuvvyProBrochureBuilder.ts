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
  soyaBowlUrl?: string;
  sproutedBowlUrl?: string;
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
 * for the STUVVY PRO Fitness Partner Programme in light editorial colors
 * (Warm Ivory #FBF7EE, Pure White #FFFFFF, Mint #EFF7F1, Evergreen #144D2E, Amber #C2410C).
 */
export function buildStuvvyProBrochureHtml(
  assets: StuvvyProBrochureAssets,
  custom?: StuvvyProBrochureCustomFields
): string {
  const phoneVal = (custom?.contactPhone || '').trim() || '+91 93447 95832 / +91 84387 14796';
  const instaVal = (custom?.instagramHandle || '').trim() || '@stuvvy.in';
  const repVal = (custom?.representativeName || '').trim() || 'Stuvvy Fitness Partnerships Desk, Coimbatore';
  const soyaUrl = assets.soyaBowlUrl || assets.paneerBowlUrl;
  const sproutedUrl = assets.sproutedBowlUrl || assets.proteinSpreadUrl;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>STUVVY PRO Fitness Partner Programme</title>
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
      background: #F4EFE4;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      color: #163022;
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
    .a4-page-cream {
      background: #FBF7EE;
      color: #163022;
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
      border-bottom: 1.5px solid #E4D9C5;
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
      border: 1.5px solid #D8C79D;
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
      color: #144D2E;
    }
    .brand-meta-sub {
      font-size: 7.5pt;
      font-weight: 700;
      color: #C2410C;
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
      color: #4D6155;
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
      border-top: 1.5px solid #E4D9C5;
      font-size: 7.5pt;
      color: #4D6155;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 600;
    }
    .orange-text {
      color: #C2410C;
    }
    .green-text {
      color: #144D2E;
    }
  </style>
</head>
<body>

  <!-- =================================================================== -->
  <!-- PAGE 1: COVER (LIGHT IVORY & BOTANICAL EMERALD EDITION)             -->
  <!-- =================================================================== -->
  <section class="a4-page a4-page-cream">
    <div>
      <div class="top-bar" style="padding-bottom: 5mm;">
        <div class="brand-lockup">
          <div class="logo-plate" style="width: 16mm; height: 16mm; padding: 1.2mm;">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" />
          </div>
          <div>
            <div class="brand-meta-title" style="font-size: 11pt; letter-spacing: 0.18em;">STUVVY PRO</div>
            <div class="brand-meta-sub" style="font-size: 8pt;">YOUR WORKOUT. OUR FUEL.</div>
          </div>
        </div>
        <div class="page-index" style="background: #EFF7F1; border: 1px solid #96D4AE; padding: 1.5mm 3.5mm; border-radius: 999px; color: #144D2E;">
          FITNESS PARTNER PROGRAMME
        </div>
      </div>

      <div style="margin-top: 7mm;">
        <div class="accent-bar" style="width: 18mm; height: 1.3mm;"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 2.5mm;">
          Stuvvy Fitness Partner Proposal &bull; Coimbatore
        </div>
        <h1 class="font-display" style="font-size: 40pt; line-height: 0.96; color: #144D2E; margin-bottom: 4mm;">
          YOU BUILD STRONGER PEOPLE.<br />
          <span class="orange-text">WE FUEL THEIR JOURNEY.</span>
        </h1>
        <p style="font-size: 11pt; line-height: 1.5; color: #314E3D; max-width: 162mm; font-weight: 500;">
          Fresh protein meals prepared in our Coimbatore cloud kitchen and delivered on schedule for gym members, coaches and athletes.
        </p>
      </div>

      <div style="margin-top: 7mm;">
        <div style="width: 100%; height: 118mm; border-radius: 3mm; overflow: hidden; border: 1.5px solid #D8C79D; background: #FFFFFF;">
          <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="Grilled chicken protein rice bowl with vegetables and eggs" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
        </div>

        <div style="display: grid; grid-template-columns: 72mm 1fr; gap: 5mm; margin-top: 4.5mm; align-items: stretch;">
          <div style="height: 44mm; border-radius: 2.5mm; overflow: hidden; border: 1.5px solid #D8C79D; background: #FFFFFF;">
            <img src="${escapeBrochureHtml(assets.athleteUrl)}" alt="Post-workout gym athlete" style="width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block;" />
          </div>
          <div style="border: 1.5px solid #96D4AE; border-left: 2.5mm solid #144D2E; background: #FFFFFF; border-radius: 2.5mm; padding: 5mm 6mm; display: flex; flex-direction: column; justify-content: center;">
            <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
              GYM MEMBER PLANS
            </div>
            <div class="font-display" style="font-size: 20pt; line-height: 1.05; color: #144D2E; margin-bottom: 2mm;">
              MONTHLY ₹5,699 &bull; TRIAL ₹237
            </div>
            <div style="font-size: 8.8pt; line-height: 1.45; color: #43594C;">
              Weekly 6 high-protein bowls with Sunday off (or member&apos;s rest day). Zero kitchen setup needed at your gym.
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; WWW.STUVVY.IN/PRO</span>
      <span class="font-mono-tech">PAGE 01 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 2: THE OPPORTUNITY                                             -->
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
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 2mm;">
          THE OPPORTUNITY
        </div>
        <h2 class="font-display" style="font-size: 38pt; line-height: 0.98; color: #144D2E; margin-bottom: 7mm;">
          LET&apos;S GROW TOGETHER.
        </h2>

        <div style="display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 7mm; align-items: stretch;">
          <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 5mm;">
            <div>
              <p style="font-size: 11.5pt; line-height: 1.65; color: #163022; font-weight: 600; margin-bottom: 5mm;">
                Your members invest hours on the gym floor every week, yet inconsistent home or outside meals slow down their progress.
              </p>
              <p style="font-size: 10.5pt; line-height: 1.7; color: #3D5245; margin-bottom: 5mm;">
                Stuvvy bridges training and daily eating by delivering cooked chicken, egg, paneer and soya protein bowls directly to your gym members across Coimbatore.
              </p>
              <p style="font-size: 10.5pt; line-height: 1.7; color: #144D2E; font-weight: 700;">
                We partner with gyms, strength studios and personal trainers so members hit daily protein targets without cooking stress.
              </p>
            </div>

            <div style="border-top: 1.5px solid #E4D9C5; padding-top: 5mm; display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
              <div style="background: #EFF7F1; border: 1px solid #C6E1CF; border-top: 2px solid #144D2E; border-radius: 2mm; padding: 4mm;">
                <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #144D2E; margin-bottom: 1.5mm;">
                  AT YOUR GYM
                </div>
                <div style="font-size: 9.5pt; font-weight: 700; color: #163022; margin-bottom: 1mm;">
                  Training &amp; Coaching
                </div>
                <div style="font-size: 8.5pt; line-height: 1.45; color: #43594C;">
                  Your trainers guide workouts, strength goals and accountability on the floor.
                </div>
              </div>
              <div style="background: #FFF7ED; border: 1px solid #FED7AA; border-top: 2px solid #EA580C; border-radius: 2mm; padding: 4mm;">
                <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
                  FROM OUR KITCHEN
                </div>
                <div style="font-size: 9.5pt; font-weight: 700; color: #163022; margin-bottom: 1mm;">
                  Daily Protein Bowls
                </div>
                <div style="font-size: 8.5pt; line-height: 1.45; color: #524B42;">
                  Freshly prepared Breakfast or Dinner bowls delivered 6 days a week.
                </div>
              </div>
            </div>
          </div>

          <div style="border-radius: 2.5mm; overflow: hidden; border: 1.5px solid #D8C79D; height: 112mm; background: #FBF7EE;">
            <img src="${escapeBrochureHtml(assets.athleteUrl)}" alt="Post-workout fitness athlete" style="width: 100%; height: 100%; object-fit: cover; object-position: center 15%; display: block;" />
          </div>
        </div>

        <div style="margin-top: 8mm; border: 1.5px solid #C6E1CF; border-radius: 2.5mm; overflow: hidden;">
          <div style="height: 60mm; overflow: hidden;">
            <img src="${escapeBrochureHtml(assets.proteinSpreadUrl)}" alt="Chicken, paneer and egg protein bowls" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
          </div>
          <div style="background: #EFF7F1; color: #144D2E; padding: 3.5mm 5mm; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #C6E1CF;">
            <span style="font-size: 8.5pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;">
              Coimbatore Service Zones &bull; RS Puram, Peelamedu, Gandhipuram &amp; More
            </span>
            <span style="font-size: 8pt; font-weight: 800; color: #C2410C; letter-spacing: 0.1em; text-transform: uppercase;">
              FSSAI 22426558000927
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
  <!-- PAGE 3: WHAT WE OFFER & OFFICIAL STUVVY PRO PRICING (LIGHT PALETTE) -->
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
        <div class="page-index">03 &bull; OFFERINGS &amp; PRICING</div>
      </div>

      <div style="margin-top: 8mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
          WHAT WE OFFER
        </div>
        <h2 class="font-display" style="font-size: 34pt; line-height: 0.98; color: #144D2E; margin-bottom: 5mm;">
          A COMPLETE FOOD PARTNERSHIP.
        </h2>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
          <div style="background: #FBF7EE; border: 1px solid #E4D9C5; border-top: 1.5mm solid #144D2E; border-radius: 2mm; padding: 4.5mm 5mm;">
            <h3 style="font-size: 10pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #144D2E; margin-bottom: 1.5mm;">
              PROTEIN-FOCUSED BOWLS
            </h3>
            <p style="font-size: 9pt; line-height: 1.5; color: #3D5245;">
              Freshly prepared bowls with grilled chicken, whole eggs, paneer and soya tailored for Breakfast or Dinner.
            </p>
          </div>

          <div style="background: #FFF7ED; border: 1px solid #FED7AA; border-top: 1.5mm solid #EA580C; border-radius: 2mm; padding: 4.5mm 5mm;">
            <h3 style="font-size: 10pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
              GYM PARTNER COMMISSIONS
            </h3>
            <p style="font-size: 9pt; line-height: 1.5; color: #524B42;">
              Members select your Gym Name &amp; Location at checkout so commissions reach our admin desk cleanly.
            </p>
          </div>

          <div style="background: #FFF7ED; border: 1px solid #FED7AA; border-top: 1.5mm solid #EA580C; border-radius: 2mm; padding: 4.5mm 5mm;">
            <h3 style="font-size: 10pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
              TRAINER AMBASSADORS
            </h3>
            <p style="font-size: 9pt; line-height: 1.5; color: #524B42;">
              Personal trainers can guide clients to consistent daily meals and earn referral rewards.
            </p>
          </div>

          <div style="background: #FBF7EE; border: 1px solid #E4D9C5; border-top: 1.5mm solid #144D2E; border-radius: 2mm; padding: 4.5mm 5mm;">
            <h3 style="font-size: 10pt; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; color: #144D2E; margin-bottom: 1.5mm;">
              SCHEDULED DELIVERY
            </h3>
            <p style="font-size: 9pt; line-height: 1.5; color: #3D5245;">
              6 bowls every week with Sunday off by default, or any chosen rest day from Monday to Saturday.
            </p>
          </div>
        </div>

        <!-- Explicit Official Light Pricing Block -->
        <div style="margin-top: 5mm; background: #EFF7F1; border: 1.5px solid #82CAA0; border-radius: 2.5mm; padding: 5mm 5.5mm;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 3.5mm;">
            <span style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #144D2E;">
              STUVVY PRO MEMBER PRICING
            </span>
            <span class="font-mono-tech" style="font-size: 8pt; font-weight: 700; color: #C2410C;">
              ORDER AT STUVVY.IN/PRO
            </span>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4.5mm;">
            <div style="background: #FFFFFF; border: 1px solid #C6E1CF; border-left: 1.8mm solid #144D2E; border-radius: 2mm; padding: 4mm;">
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.12em; color: #144D2E; text-transform: uppercase;">
                MONTHLY PACKAGE
              </div>
              <div class="font-display" style="font-size: 27pt; line-height: 1; color: #144D2E; margin-top: 1mm;">
                &#8377;5,699 <span style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 8.5pt; color: #4D6155;">/ month</span>
              </div>
              <div style="font-size: 8.2pt; color: #3D5245; margin-top: 1.5mm; line-height: 1.4;">
                24 bowls per month (6 bowls/week). Sunday off by default, or member picks their off day. Breakfast or Dinner delivery.
              </div>
            </div>

            <div style="background: #FFFFFF; border: 1px solid #FDBA74; border-left: 1.8mm solid #EA580C; border-radius: 2mm; padding: 4mm;">
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.12em; color: #C2410C; text-transform: uppercase;">
                SINGLE TRIAL BOWL
              </div>
              <div class="font-display" style="font-size: 27pt; line-height: 1; color: #C2410C; margin-top: 1mm;">
                &#8377;237 <span style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 8.5pt; color: #524B42;">/ bowl</span>
              </div>
              <div style="font-size: 8.2pt; color: #43594C; margin-top: 1.5mm; line-height: 1.4;">
                Calculated directly from the 24-bowl monthly pack. New members can test a single meal before committing monthly.
              </div>
            </div>
          </div>
        </div>

        <!-- Two Distinct Dish Photos -->
        <div style="margin-top: 5mm; display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
          <div style="border: 1px solid #E4D9C5; border-radius: 2mm; overflow: hidden;">
            <div style="height: 44mm; overflow: hidden;">
              <img src="${escapeBrochureHtml(assets.paneerBowlUrl)}" alt="Seared paneer protein bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
            <div style="padding: 2mm 3.5mm; background: #FBF7EE; color: #144D2E; font-size: 8pt; font-weight: 800; text-transform: uppercase; border-top: 1px solid #E4D9C5;">
              Seared Paneer Bell-Pepper Bowl
            </div>
          </div>
          <div style="border: 1px solid #E4D9C5; border-radius: 2mm; overflow: hidden;">
            <div style="height: 44mm; overflow: hidden;">
              <img src="${escapeBrochureHtml(soyaUrl)}" alt="High protein soya bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
            <div style="padding: 2mm 3.5mm; background: #FBF7EE; color: #144D2E; font-size: 8pt; font-weight: 800; text-transform: uppercase; border-top: 1px solid #E4D9C5;">
              Herbed Soya Chunks Protein Bowl
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; WHAT WE OFFER &amp; PRICING</span>
      <span class="font-mono-tech">PAGE 03 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 4: HOW THE PARTNERSHIP & QR SCANNER WORK (LIGHT PALETTE)       -->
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

      <div style="margin-top: 8.5mm;">
        <div class="accent-bar"></div>
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 2mm;">
          HOW THE PARTNERSHIP WORKS
        </div>
        <h2 class="font-display" style="font-size: 34pt; line-height: 1.0; color: #144D2E; margin-bottom: 6mm;">
          SIMPLE FOR YOUR GYM.<br />
          FAST FOR YOUR MEMBERS.
        </h2>

        <div style="display: flex; flex-direction: column; gap: 3.8mm;">
          ${[
            {
              num: '01',
              stepLabel: 'STEP 01: PARTNER',
              desc: 'Your gym joins the Stuvvy Fitness Partner Programme with zero equipment or inventory required.',
              bg: '#EFF7F1',
              border: '#82CAA0',
              text: '#144D2E',
            },
            {
              num: '02',
              stepLabel: 'STEP 02: PLACE THE GYM SCANNER',
              desc: 'Display our printed STUVVY PRO QR Standee at your gym reception desk linking straight to stuvvy.in/pro.',
              bg: '#FFF7ED',
              border: '#FDBA74',
              text: '#C2410C',
            },
            {
              num: '03',
              stepLabel: 'STEP 03: MEMBERS SCAN & ORDER',
              desc: 'Members pick Single Trial (₹237) or Monthly (₹5,699), choose Breakfast or Dinner, set their weekly off day, and enter your Gym Name & Location.',
              bg: '#EFF7F1',
              border: '#82CAA0',
              text: '#144D2E',
            },
            {
              num: '04',
              stepLabel: 'STEP 04: TRACK & EARN COMMISSIONS',
              desc: 'Every gym-referred registration flows straight to Stuvvy Admin so your gym earns agreed partner commissions seamlessly.',
              bg: '#FFF7ED',
              border: '#FDBA74',
              text: '#C2410C',
            },
          ]
            .map(
              (s) => `
            <div style="display: grid; grid-template-columns: 22mm 1fr; border: 1px solid #E4D9C5; border-radius: 2mm; overflow: hidden; background: #FFFFFF;">
              <div style="background: ${s.bg}; color: ${s.text}; border-right: 1.5px solid ${s.border}; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4.5mm 2mm;">
                <span style="font-size: 7pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase;">STEP</span>
                <span class="font-display" style="font-size: 25pt; line-height: 1;">${s.num}</span>
              </div>
              <div style="padding: 4.5mm 5.5mm; display: flex; flex-direction: column; justify-content: center; background: #FBF7EE;">
                <div style="font-size: 9pt; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: ${s.text}; margin-bottom: 1mm;">
                  ${s.stepLabel}
                </div>
                <div style="font-size: 9.8pt; line-height: 1.48; color: #2D4035; font-weight: 500;">
                  ${s.desc}
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <!-- Light Warm Scanner Feature Strip -->
        <div style="margin-top: 6mm; background: #FFF7ED; color: #163022; border: 1.5px solid #FDBA74; border-left: 2.2mm solid #EA580C; border-radius: 2.5mm; padding: 5mm 5.5mm; display: grid; grid-template-columns: ${assets.qrCodeUrl ? '1fr 34mm' : '1fr'}; gap: 5mm; align-items: center;">
          <div>
            <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.5mm;">
              BUILT-IN RECEPTION ORDER SCANNER
            </div>
            <div style="font-size: 12pt; font-weight: 800; color: #144D2E; margin-bottom: 1.5mm;">
              Scan QR &rarr; Opens https://stuvvy.in/pro Directly
            </div>
            <p style="font-size: 9pt; line-height: 1.5; color: #43594C;">
              Members select Monthly Pack (₹5,699) or Trial Bowl (₹237), choose "Yes: Referred by a Gym" at registration, and tag your Gym Name &amp; Location for commission tracking.
            </p>
          </div>
          ${
            assets.qrCodeUrl
              ? `<div style="background: #FFFFFF; border: 1.5px solid #82CAA0; border-radius: 2mm; padding: 2.2mm; text-align: center;">
                   <img src="${escapeBrochureHtml(assets.qrCodeUrl)}" alt="STUVVY PRO Reception Scanner QR" style="width: 27mm; height: 27mm; object-fit: contain; display: block; margin: 0 auto;" />
                   <div class="font-mono-tech" style="font-size: 6.5pt; font-weight: 700; color: #144D2E; margin-top: 1mm;">STUVVY.IN/PRO</div>
                 </div>`
              : ''
          }
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>STUVVY PRO &bull; HOW THE PARTNERSHIP WORKS</span>
      <span class="font-mono-tech">PAGE 04 / 06</span>
    </div>
  </section>

  <!-- =================================================================== -->
  <!-- PAGE 5: PARTNERSHIP BENEFITS                                        -->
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
        <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 2mm;">
          PARTNERSHIP BENEFITS
        </div>
        <h2 class="font-display" style="font-size: 38pt; line-height: 0.98; color: #144D2E; margin-bottom: 6mm;">
          WHY PARTNER WITH STUVVY?
        </h2>

        <div style="display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 6mm; align-items: stretch;">
          <div style="display: flex; flex-direction: column; gap: 2.8mm;">
            ${[
              'Recurring referral commission opportunity on every linked gym member plan.',
              'Zero kitchen setup, staff hiring or cooking equipment at your facility.',
              'No food wastage or cold-storage inventory management.',
              'Convenient ₹237 single trial bowls for new members to taste immediately.',
              'Ready-to-print light Reception QR Standee and digital assets provided.',
              'Co-branded member nutrition challenges and complimentary tasting sessions.',
              'Dedicated partner desk in Coimbatore for direct support.',
            ]
              .map(
                (item, idx) => `
              <div style="display: flex; align-items: center; gap: 3.5mm; padding: 3.5mm 4.5mm; background: #FBF7EE; border: 1px solid #E4D9C5; border-left: 1.5mm solid ${idx % 2 === 0 ? '#EA580C' : '#144D2E'}; border-radius: 1.5mm;">
                <span class="font-mono-tech" style="font-size: 8.5pt; font-weight: 700; color: ${idx % 2 === 0 ? '#C2410C' : '#144D2E'}; min-width: 6mm;">0${idx + 1}</span>
                <span style="font-size: 9.6pt; font-weight: 600; color: #163022;">${item}</span>
              </div>
            `
              )
              .join('')}
          </div>

          <div style="display: flex; flex-direction: column; gap: 4mm;">
            <div style="flex: 1; border-radius: 2mm; overflow: hidden; border: 1.5px solid #E4D9C5; min-height: 58mm;">
              <img src="${escapeBrochureHtml(sproutedUrl)}" alt="Sprouted protein salad bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
            <div style="flex: 1; border-radius: 2mm; overflow: hidden; border: 1.5px solid #E4D9C5; min-height: 58mm;">
              <img src="${escapeBrochureHtml(assets.paneerBowlUrl)}" alt="Seared paneer bowl" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
            </div>
          </div>
        </div>

        <div style="margin-top: 8mm; background: #EFF7F1; color: #144D2E; border: 1.5px solid #82CAA0; border-top: 2mm solid #144D2E; border-radius: 2.5mm; padding: 8mm 8mm;">
          <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 2mm;">
            THE STUVVY PRO PROMISE
          </div>
          <div class="font-display" style="font-size: 27pt; line-height: 1.05; color: #144D2E;">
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
  <!-- PAGE 6: LET'S CONNECT & OFFICIAL CONTACT DETAILS (LIGHT PALETTE)    -->
  <!-- =================================================================== -->
  <section class="a4-page a4-page-cream">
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

      <div style="margin-top: 8.5mm;">
        <div class="accent-bar" style="width: 18mm; height: 1.3mm;"></div>
        <h2 class="font-display" style="font-size: 36pt; line-height: 0.98; color: #144D2E; margin-bottom: 3mm;">
          LET&apos;S BUILD A STRONGER<br />
          <span class="orange-text">FITNESS COMMUNITY.</span>
        </h2>
        <p style="font-size: 11.5pt; font-weight: 600; color: #3D5245; margin-bottom: 6mm;">
          Launch STUVVY PRO at your gym with zero setup cost. Reach our Coimbatore desk directly below.
        </p>

        <!-- Official Stuvvy Website & Email Directory -->
        <div style="background: #FFFFFF; border: 1.5px solid #96D4AE; border-left: 2.2mm solid #144D2E; border-radius: 2.5mm; padding: 5.5mm; margin-bottom: 5.5mm;">
          <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #144D2E; margin-bottom: 3.5mm;">
            OFFICIAL WEBSITE &amp; KITCHEN DESK CONTACTS
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;">
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #4D6155; margin-bottom: 0.8mm;">
                ORDERS DESK &amp; WHATSAPP
              </div>
              <div class="font-mono-tech" style="font-size: 10.5pt; font-weight: 700; color: #144D2E;">+91 93447 95832</div>
              <div class="font-mono-tech" style="font-size: 9.5pt; font-weight: 700; color: #C2410C; margin-top: 0.5mm;">orders@stuvvy.in</div>
            </div>
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #4D6155; margin-bottom: 0.8mm;">
                GYM PARTNERSHIPS &amp; CORPORATE
              </div>
              <div class="font-mono-tech" style="font-size: 10.5pt; font-weight: 700; color: #144D2E;">+91 84387 14796</div>
              <div class="font-mono-tech" style="font-size: 9.5pt; font-weight: 700; color: #C2410C; margin-top: 0.5mm;">stuvvy.in@gmail.com</div>
            </div>
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #4D6155; margin-bottom: 0.8mm;">
                WEBSITE &amp; INSTAGRAM
              </div>
              <div class="font-mono-tech" style="font-size: 9.8pt; font-weight: 700; color: #144D2E;">www.stuvvy.in &bull; ${escapeBrochureHtml(instaVal)}</div>
            </div>
            <div>
              <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #4D6155; margin-bottom: 0.8mm;">
                CLOUD KITCHEN &amp; FSSAI
              </div>
              <div style="font-size: 8.8pt; font-weight: 600; color: #163022;">6/1041, Mookanur, Annur Via, Coimbatore 641653 &bull; FSSAI 22426558000927</div>
            </div>
          </div>
        </div>

        <!-- Reception QR Scanner & Partner Summary Card -->
        <div style="background: #FFFFFF; color: #163022; border: 1.5px solid #FDBA74; border-radius: 2.5mm; padding: 6mm; display: grid; grid-template-columns: 1fr 48mm; gap: 6mm; align-items: center;">
          <div style="display: flex; flex-direction: column; justify-content: space-between; gap: 3.5mm;">
            <div>
              <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #C2410C; margin-bottom: 1mm;">
                GYM RECEPTION ORDER SCANNER
              </div>
              <div style="font-size: 13pt; font-weight: 800; color: #144D2E;">
                Direct Link: https://stuvvy.in/pro
              </div>
              <p style="font-size: 8.8pt; line-height: 1.5; color: #3D5245; margin-top: 1mm;">
                Scan this QR code to preview Monthly Pack (₹5,699 for 24 bowls) and Single Trial Bowl (₹237) ordering, complete with Gym Name referral capture for commissions.
              </p>
            </div>

            <div style="border-top: 1px solid #E4D9C5; padding-top: 3mm; display: grid; grid-template-columns: 1fr 1fr; gap: 3mm;">
              <div>
                <div style="font-size: 7pt; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #C2410C;">
                  PARTNER CONTACT PHONE
                </div>
                <div class="font-mono-tech" style="font-size: 8.8pt; font-weight: 700; color: #144D2E; margin-top: 0.5mm;">
                  ${escapeBrochureHtml(phoneVal)}
                </div>
              </div>
              <div>
                <div style="font-size: 7pt; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #C2410C;">
                  REPRESENTATIVE DESK
                </div>
                <div style="font-size: 8.8pt; font-weight: 700; color: #163022; margin-top: 0.5mm;">
                  ${escapeBrochureHtml(repVal)}
                </div>
              </div>
            </div>
          </div>

          <div style="border: 1.5px solid #82CAA0; border-radius: 2mm; background: #EFF7F1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 3mm;">
            ${
              assets.qrCodeUrl
                ? `<div style="background: #FFFFFF; padding: 1.5mm; border-radius: 1.5mm;">
                     <img src="${escapeBrochureHtml(assets.qrCodeUrl)}" alt="Scan STUVVY PRO Reception QR" style="width: 36mm; height: 36mm; object-fit: contain; display: block;" />
                   </div>
                   <div style="font-size: 7pt; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #144D2E; margin-top: 1.5mm;">
                     SCAN &bull; STUVVY.IN/PRO
                   </div>`
                : `<div style="font-size: 8pt; font-weight: 800; color: #144D2E;">HTTPS://STUVVY.IN/PRO</div>`
            }
          </div>
        </div>

        <!-- Brand Lockup & Closing Statement -->
        <div style="margin-top: 6mm; display: grid; grid-template-columns: 34mm 1fr; gap: 5mm; align-items: center; background: #EFF7F1; border: 1.5px solid #96D4AE; border-radius: 2.5mm; padding: 4mm;">
          <div style="background: #FFFFFF; border: 1px solid #D8C79D; border-radius: 2mm; padding: 3mm; text-align: center;">
            <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Original Logo" style="width: 22mm; height: 22mm; object-fit: contain; margin: 0 auto; display: block;" />
          </div>
          <div style="border-left: 1.5mm solid #EA580C; padding-left: 5mm;">
            <div style="font-size: 8pt; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #C2410C; margin-bottom: 1.2mm;">
              STUVVY PRO &bull; COIMBATORE
            </div>
            <div class="font-display" style="font-size: 22pt; line-height: 1.05; color: #144D2E;">
              &ldquo;BETTER FOOD. BETTER FUEL. STRONGER COMMUNITIES.&rdquo;
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="footer-bar">
      <span>ORDERS@STUVVY.IN &bull; STUVVY.IN@GMAIL.COM &bull; +91 93447 95832</span>
      <span class="font-mono-tech">PAGE 06 / 06</span>
    </div>
  </section>

</body>
</html>`;
}

/**
 * Generates a print-ready 1-page A4 Portrait Gym Reception Counter QR Standee
 * in light editorial colors (Warm Ivory #FBF7EE, White #FFFFFF, Evergreen #144D2E, Warm Amber #EA580C).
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
  <title>STUVVY PRO Gym Reception QR Standee</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@600;700&display=swap');
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #FBF7EE;
      color: #163022;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .standee-sheet {
      width: 210mm;
      height: 297mm;
      padding: 13mm 15mm;
      background: #FBF7EE;
      color: #163022;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .font-display { font-family: 'Bebas Neue', 'Plus Jakarta Sans', sans-serif; letter-spacing: 0.03em; }
    .font-mono-tech { font-family: 'JetBrains Mono', monospace; }
  </style>
</head>
<body>
  <section class="standee-sheet">
    <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #E4D9C5; padding-bottom: 4.5mm;">
      <div style="display: flex; align-items: center; gap: 3.5mm;">
        <div style="width: 14mm; height: 14mm; background: #FFFFFF; border: 1.5px solid #D8C79D; border-radius: 2mm; padding: 1.4mm; display: flex; align-items: center; justify-content: center;">
          <img src="${escapeBrochureHtml(assets.logoUrl)}" alt="STUVVY Logo" style="width: 100%; height: 100%; object-fit: contain;" />
        </div>
        <div>
          <div style="font-size: 10pt; font-weight: 800; letter-spacing: 0.14em; color: #144D2E;">STUVVY PRO</div>
          <div style="font-size: 7.5pt; font-weight: 700; letter-spacing: 0.14em; color: #C2410C;">YOUR WORKOUT. OUR FUEL.</div>
        </div>
      </div>
      <div style="padding: 1.8mm 3.5mm; border-radius: 999px; background: #EFF7F1; border: 1px solid #82CAA0; font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; color: #144D2E; text-transform: uppercase;">
        EXCLUSIVE FOR GYM MEMBERS
      </div>
    </div>

    <div style="margin-top: 6mm; text-align: center;">
      <div style="font-size: 8.5pt; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase; color: #C2410C; margin-bottom: 2mm;">
        GYM RECEPTION ORDER SCANNER
      </div>
      <h1 class="font-display" style="font-size: 46pt; line-height: 0.94; color: #144D2E;">
        SCAN FOR <span style="color: #C2410C;">PROTEIN BOWLS</span>
      </h1>
      <p style="font-size: 10.5pt; color: #3D5245; margin-top: 2.5mm; font-weight: 500;">
        Freshly cooked Chicken, Eggs, Paneer &amp; Soya Bowls &bull; Breakfast OR Dinner Delivery
      </p>
    </div>

    <div style="margin: 6mm auto 0; width: 108mm; background: #FFFFFF; color: #163022; border-radius: 4mm; padding: 6mm; border: 2mm solid #144D2E; text-align: center; box-shadow: 0 4px 18px rgba(20,77,46,0.08);">
      <img src="${escapeBrochureHtml(assets.qrCodeUrl)}" alt="Scan to open STUVVY PRO" style="width: 78mm; height: 78mm; object-fit: contain; margin: 0 auto; display: block;" />
      <div class="font-mono-tech" style="font-size: 10pt; font-weight: 800; color: #144D2E; margin-top: 3mm; letter-spacing: 0.04em;">
        HTTPS://STUVVY.IN/PRO
      </div>
      <div style="font-size: 8pt; font-weight: 800; color: #C2410C; text-transform: uppercase; letter-spacing: 0.12em; margin-top: 1mm;">
        SCAN WITH CAMERA &bull; ORDER IN 60 SECONDS
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4.5mm; margin-top: 6mm;">
      <div style="background: #EFF7F1; border: 1.5px solid #96D4AE; border-top: 1.8mm solid #144D2E; border-radius: 2.5mm; padding: 4.5mm 5mm;">
        <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #144D2E;">
          MONTHLY PACK
        </div>
        <div class="font-display" style="font-size: 30pt; line-height: 1; color: #144D2E; margin-top: 1.5mm;">
          &#8377;5,699 <span style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 9pt; font-weight: 600; color: #4D6155;">/ MONTH</span>
        </div>
        <p style="font-size: 8.5pt; color: #3D5245; margin-top: 1.5mm; line-height: 1.4;">
          24 Protein Bowls (6 bowls/week). Sunday off by default, or choose any weekday rest day.
        </p>
      </div>

      <div style="background: #FFF7ED; border: 1.5px solid #FDBA74; border-top: 1.8mm solid #EA580C; border-radius: 2.5mm; padding: 4.5mm 5mm;">
        <div style="font-size: 7.5pt; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #C2410C;">
          SINGLE TRIAL BOWL
        </div>
        <div class="font-display" style="font-size: 30pt; line-height: 1; color: #C2410C; margin-top: 1.5mm;">
          &#8377;237 <span style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 9pt; font-weight: 600; color: #524B42;">/ TRIAL BOWL</span>
        </div>
        <p style="font-size: 8.5pt; color: #43594C; margin-top: 1.5mm; line-height: 1.4;">
          Try a single high-protein bowl today, priced directly from our 24-bowl monthly pack.
        </p>
      </div>
    </div>

    <div style="margin-top: 5mm; display: grid; grid-template-columns: 38mm 1fr; gap: 4.5mm; align-items: center; background: #FFFFFF; border: 1.5px solid #D8C79D; border-radius: 2.5mm; padding: 3mm;">
      <img src="${escapeBrochureHtml(assets.chickenBowlUrl)}" alt="STUVVY PRO Protein Bowl" style="width: 38mm; height: 24mm; object-fit: cover; border-radius: 1.5mm; display: block;" />
      <div>
        <div style="font-size: 9.5pt; font-weight: 800; color: #144D2E;">
          YOU BUILD STRONGER PEOPLE. WE FUEL THEIR JOURNEY.
        </div>
        <div class="font-mono-tech" style="font-size: 7.8pt; color: #4D6155; margin-top: 1.2mm;">
          STUVVY.IN/PRO &bull; +91 93447 95832 &bull; ORDERS@STUVVY.IN
        </div>
      </div>
    </div>
  </section>
</body>
</html>`;
}

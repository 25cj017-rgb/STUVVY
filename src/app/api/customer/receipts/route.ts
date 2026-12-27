import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import { getCustomerReceiptsByMobile } from '@/lib/paymentReceiptStorage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/customer/receipts
 * Returns verified, HMAC-signed payment receipts belonging to the logged-in customer
 * along with embedded QR codes so they can view or download watermarked PNG/PDF copies.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const session = getSessionFromRequest(request);
    const cleanMobile = normalizeIndianMobile(session?.mobile || searchParams.get('mobile') || '');

    if (!cleanMobile) {
      return NextResponse.json(
        { success: false, error: 'Customer session or mobile number required.' },
        { status: 401 }
      );
    }

    const records = await getCustomerReceiptsByMobile(cleanMobile);
    const hydrated = await Promise.all(
      records.map(async (item) => {
        let qrDataUri: string | undefined;
        try {
          qrDataUri = await QRCode.toDataURL(item.verificationUrl, {
            width: 140,
            margin: 1,
            color: { dark: '#0B261A', light: '#FFFFFF' },
          });
        } catch {}
        return {
          ...item,
          qrDataUri,
        };
      })
    );

    return NextResponse.json({
      success: true,
      receipts: hydrated,
      count: hydrated.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to load payment receipts.' },
      { status: 500 }
    );
  }
}

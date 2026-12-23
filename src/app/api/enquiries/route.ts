import { NextRequest, NextResponse, after } from 'next/server';
import { ENQUIRY_DEPARTMENTS, EnquiryDepartment } from '@/config/corporateConfig';
import { createCustomerEnquiry, getEnquiryStore, updateCustomerEnquiryStatus } from '@/lib/enquiryStorage';
import { dispatchAdminNotification } from '@/lib/adminNotificationStorage';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('adminCode') || '';
    if (code.trim() !== '8825') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }
    const store = await getEnquiryStore();
    return NextResponse.json({
      success: true,
      enquiries: store.enquiries,
      updatedAt: store.updatedAt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load enquiries' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body?.fullName || '').trim();
    const mobileNumber = String(body?.mobileNumber || '').trim();
    const email = String(body?.email || '').trim();
    const department = String(body?.department || '').trim() as EnquiryDepartment;
    const subject = String(body?.subject || '').trim();
    const message = String(body?.message || '').trim();

    if (fullName.length < 2) {
      return NextResponse.json({ success: false, error: 'Please enter your full name.' }, { status: 400 });
    }

    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      return NextResponse.json({ success: false, error: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
    }

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    if (!ENQUIRY_DEPARTMENTS.includes(department)) {
      return NextResponse.json({ success: false, error: 'Please select a valid enquiry department.' }, { status: 400 });
    }

    if (subject.length < 3) {
      return NextResponse.json({ success: false, error: 'Please enter a brief subject for your enquiry.' }, { status: 400 });
    }

    if (message.length < 10) {
      return NextResponse.json({ success: false, error: 'Please provide details (at least 10 characters) in your message.' }, { status: 400 });
    }

    const result = await createCustomerEnquiry({
      fullName,
      mobileNumber: digits.slice(-10),
      email,
      department,
      subject,
      message,
    });

    if (!result.saved) {
      return NextResponse.json(
        {
          success: false,
          error:
            'We could not record your enquiry automatically right now. Please contact us directly at +91 9344795832 / +91 8438714796 or orders@stuvvy.in.',
        },
        { status: 500 }
      );
    }

    const combinedText = `${department} ${subject} ${message}`.toLowerCase();
    const isComplaint =
      combinedText.includes('complaint') ||
      combinedText.includes('not delivered') ||
      combinedText.includes('not received') ||
      combinedText.includes('delay') ||
      combinedText.includes('missing') ||
      combinedText.includes('issue') ||
      combinedText.includes('wrong') ||
      combinedText.includes('problem');

    after(async () => {
      await dispatchAdminNotification({
        category: isComplaint ? 'complaint' : 'enquiry',
        priority: isComplaint ? 'urgent' : 'high',
        createdBy: 'customer',
        title: `${isComplaint ? 'Customer Complaint' : 'New Customer Enquiry'}: ${fullName} (${department})`,
        message: `${fullName} (+91 ${digits.slice(-10)} • ${email}) submitted "${subject}": ${message}`,
        dedupeKey: `enq-${result.record.id}`,
        metadata: {
          customerName: fullName,
          customerMobile: digits.slice(-10),
          enquiryId: result.record.id,
          department,
          fullMessage: message,
          targetScreen: 'website-profile',
        },
      }).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      enquiry: result.record,
      persistedCloud: result.persistedCloud,
      webhookNotified: result.webhookNotified,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unable to process enquiry submission.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, status, adminCode } = body || {};
    if (String(adminCode || '').trim() !== '8825') {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }
    if (!id || !['new', 'in_review', 'resolved'].includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid enquiry update payload.' }, { status: 400 });
    }
    const result = await updateCustomerEnquiryStatus(id, status);
    if (!result.saved) {
      return NextResponse.json({ success: false, error: 'Failed to update enquiry status.' }, { status: 500 });
    }
    return NextResponse.json({ success: true, enquiries: result.enquiries });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update enquiry' },
      { status: 500 }
    );
  }
}

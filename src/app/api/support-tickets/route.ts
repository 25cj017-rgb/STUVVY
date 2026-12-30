import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest, normalizeIndianMobile } from '@/lib/authSession';
import {
  appendSupportTicketMessage,
  createSupportTicket,
  getSupportTicketStore,
  getTicketsForCustomer,
  markSupportTicketRead,
  updateSupportTicketStatus,
} from '@/lib/supportTicketStorage';
import type {
  SupportDeliveryContext,
  SupportTicketCategory,
  SupportTicketStatus,
} from '@/utils/supportTicketUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const ADMIN_PIN = '8825';

function isAdminAuthorized(request: NextRequest, bodyPin?: string): boolean {
  const hdrPin = (request.headers.get('x-admin-pin') || '').trim();
  const pin = hdrPin || (bodyPin || '').trim();
  return pin === ADMIN_PIN;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const isAdminQuery = searchParams.get('admin') === 'true';

    if (isAdminQuery) {
      if (!isAdminAuthorized(request)) {
        return NextResponse.json({ success: false, error: 'Unauthorized Admin PIN' }, { status: 401 });
      }
      const store = await getSupportTicketStore();
      const openCount = store.tickets.filter((t) => t.status !== 'resolved').length;
      const unreadAdminTotal = store.tickets.reduce((sum, t) => sum + (t.unreadForAdmin || 0), 0);
      return NextResponse.json({
        success: true,
        tickets: store.tickets,
        openCount,
        unreadAdminTotal,
        updatedAt: store.updatedAt,
      });
    }

    const session = getSessionFromRequest(request);
    const requestedMobile = normalizeIndianMobile(searchParams.get('mobile') || session?.mobile || '');
    if (!requestedMobile) {
      return NextResponse.json({ success: true, tickets: [], unreadCustomerTotal: 0 });
    }

    const tickets = await getTicketsForCustomer(requestedMobile);
    const unreadCustomerTotal = tickets.reduce((sum, t) => sum + (t.unreadForCustomer || 0), 0);

    return NextResponse.json({
      success: true,
      tickets,
      unreadCustomerTotal,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load support tickets' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body?.action || '').trim();

    if (action === 'create_ticket') {
      const session = getSessionFromRequest(request);
      const customerMobile = normalizeIndianMobile(body?.customerMobile || session?.mobile || '');
      const customerName = String(body?.customerName || session?.fullName || '').trim() || 'Customer';
      const message = String(body?.message || '').trim();

      if (!/^[6-9]\d{9}$/.test(customerMobile)) {
        return NextResponse.json(
          { success: false, error: 'Please provide a valid 10-digit Indian mobile number.' },
          { status: 400 }
        );
      }
      if (!message) {
        return NextResponse.json(
          { success: false, error: 'Please describe your issue or question.' },
          { status: 400 }
        );
      }

      const ticket = await createSupportTicket({
        customerName,
        customerMobile,
        planName: body?.planName ? String(body.planName) : undefined,
        category: body?.category as SupportTicketCategory | undefined,
        subject: body?.subject ? String(body.subject) : undefined,
        message,
        deliveryContext: body?.deliveryContext as SupportDeliveryContext | undefined,
        includeAssistantGreeting: body?.includeAssistantGreeting !== false,
      });

      return NextResponse.json({ success: true, ticket });
    }

    if (action === 'send_message') {
      const ticketId = String(body?.ticketId || '').trim();
      const sender = body?.sender === 'admin' ? 'admin' : 'customer';
      const text = String(body?.text || '').trim();

      if (!ticketId || !text) {
        return NextResponse.json(
          { success: false, error: 'ticketId and non-empty message text are required.' },
          { status: 400 }
        );
      }

      if (sender === 'admin') {
        if (!isAdminAuthorized(request, body?.adminPin)) {
          return NextResponse.json({ success: false, error: 'Unauthorized Admin PIN' }, { status: 401 });
        }
      } else {
        const session = getSessionFromRequest(request);
        const callerMobile = normalizeIndianMobile(body?.customerMobile || session?.mobile || '');
        const store = await getSupportTicketStore();
        const found = store.tickets.find((t) => t.id === ticketId);
        if (!found) {
          return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
        }
        if (callerMobile && normalizeIndianMobile(found.customerMobile) !== callerMobile) {
          return NextResponse.json({ success: false, error: 'Mobile number mismatch.' }, { status: 403 });
        }
      }

      const updated = await appendSupportTicketMessage({
        ticketId,
        sender,
        senderName: String(body?.senderName || (sender === 'admin' ? 'Stuvvy Admin' : 'Customer')),
        text,
        includeAssistantAutoReply: false,
      });

      if (!updated) {
        return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    if (action === 'update_status') {
      const ticketId = String(body?.ticketId || '').trim();
      const status = String(body?.status || '').trim() as SupportTicketStatus;
      const updatedBy = body?.updatedBy === 'admin' ? 'admin' : 'customer';

      if (!ticketId || !['open', 'admin_replied', 'in_progress', 'resolved'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid ticket status request.' }, { status: 400 });
      }

      if (updatedBy === 'admin' && !isAdminAuthorized(request, body?.adminPin)) {
        return NextResponse.json({ success: false, error: 'Unauthorized Admin PIN' }, { status: 401 });
      }

      const updated = await updateSupportTicketStatus({ ticketId, status, updatedBy });
      if (!updated) {
        return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    if (action === 'mark_read') {
      const ticketId = String(body?.ticketId || '').trim();
      const reader = body?.reader === 'admin' ? 'admin' : 'customer';
      if (!ticketId) {
        return NextResponse.json({ success: false, error: 'ticketId required' }, { status: 400 });
      }
      if (reader === 'admin' && !isAdminAuthorized(request, body?.adminPin)) {
        return NextResponse.json({ success: false, error: 'Unauthorized Admin PIN' }, { status: 401 });
      }
      const updated = await markSupportTicketRead({ ticketId, reader });
      return NextResponse.json({ success: true, ticket: updated });
    }

    return NextResponse.json({ success: false, error: 'Unknown support ticket action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Support ticket operation failed' },
      { status: 500 }
    );
  }
}

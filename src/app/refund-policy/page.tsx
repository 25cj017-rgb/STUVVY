import { permanentRedirect } from 'next/navigation';

export default function RefundPolicyRedirectPage() {
  permanentRedirect('/cancellation-and-refund-policy');
}

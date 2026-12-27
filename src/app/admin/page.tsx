'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { AdminDeliveryPortal } from '../../components/AdminDeliveryPortal';

export default function AdminPage() {
  const router = useRouter();

  return (
    <main className="min-h-dvh bg-[#FBF7EE] text-[#181A18] relative safe-x">
      <AdminDeliveryPortal
        onBackToApp={() => router.push('/')}
        onSwitchToCustomerLogin={() => router.push('/')}
      />
    </main>
  );
}


'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { AdminDeliveryPortal } from '../../components/AdminDeliveryPortal';

export default function AdminPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-[#FBF7EE] text-[#181A18] relative">
      <AdminDeliveryPortal
        onBackToApp={() => router.push('/')}
        onSwitchToCustomerLogin={() => router.push('/')}
      />
    </main>
  );
}


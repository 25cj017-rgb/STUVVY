'use client';

import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { CustomerSupportTicketWidget } from './CustomerSupportTicketWidget';

export const HelpSupportInteractiveSection: React.FC = () => {
  const { user } = useAuth();
  const isVerified = Boolean(user?.isVerified && user?.fullName !== 'Guest Explorer');

  return (
    <div className="bg-white border border-[#E4D9C5] rounded-3xl p-5 sm:p-7 shadow-xs">
      <CustomerSupportTicketWidget
        customerName={isVerified && user ? user.fullName : ''}
        customerMobile={isVerified && user ? user.mobileNumber : ''}
        planName={isVerified && user ? user.plan : undefined}
      />
    </div>
  );
};

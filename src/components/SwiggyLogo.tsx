'use client';

import React from 'react';

interface SwiggyLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Clean vector Swiggy brand mark (pin/flame S emblem in #FC8019) + optional wordmark.
 */
export const SwiggyLogo: React.FC<SwiggyLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 48 48"
        className={compact ? 'w-6 h-6 shrink-0' : 'w-10 h-10 shrink-0'}
        fill="none"
        aria-label="Swiggy"
      >
        <path
          d="M24 3C13.507 3 5 11.39 5 21.74C5 34.04 20.54 44.32 23.02 45.88C23.62 46.26 24.38 46.26 24.98 45.88C27.46 44.32 43 34.04 43 21.74C43 11.39 34.493 3 24 3Z"
          fill="#FC8019"
        />
        <path
          d="M24.2 12.2C20.2 12.2 17.5 14.4 17.5 17.3C17.5 19.6 19.2 21.1 22.8 21.8L25.1 22.3C27.4 22.8 28.4 23.6 28.4 24.9C28.4 26.5 26.7 27.6 24.1 27.6C21.3 27.6 19.5 26.5 18.8 24.8L15.4 26.3C16.6 29.3 19.8 31.1 24.1 31.1C28.9 31.1 32.1 28.6 32.1 24.8C32.1 21.7 30 20 26.1 19.2L23.9 18.7C21.9 18.3 21.1 17.7 21.1 16.7C21.1 15.6 22.4 14.8 24.2 14.8C26.2 14.8 27.5 15.6 28.1 16.9L31.4 15.5C30.3 13.4 27.7 12.2 24.2 12.2Z"
          fill="#FFFFFF"
        />
        <circle cx="24" cy="35.2" r="2.2" fill="#FFFFFF" />
      </svg>
      {!compact && (
        <span className="font-heading text-xl font-black tracking-tight text-[#FC8019]">
          Swiggy
        </span>
      )}
    </span>
  );
};

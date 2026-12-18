import React, { memo } from 'react';

// The open meridian doubles as a clock hand. A travelling light traces the orbit.
export const AnimatedLogo = memo(function AnimatedLogo({ className = "w-12 h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none" strokeLinecap="round">
      <g transform="rotate(-31 32 32)">
        <circle cx="32" cy="32" r="21" stroke="#f1f6ff" strokeWidth="2.8" />
        <ellipse cx="32" cy="32" rx="10" ry="21" stroke="#a9bedb" strokeWidth="1.7" />
        <path d="M14 21Q32 29 50 21M14 43Q32 35 50 43" stroke="#9bb6d7" strokeWidth="1.4" />
        <ellipse cx="32" cy="32" rx="31" ry="7.5" stroke="#090e18" strokeWidth="5" />
        <ellipse cx="32" cy="32" rx="31" ry="7.5" stroke="#a4d5ff" strokeWidth="2.2" />
        <ellipse cx="32" cy="32" rx="31" ry="7.5" stroke="white" pathLength="100" strokeDasharray="1 99" strokeWidth="5" className="brand-orbit" />
      </g>
    </svg>
  );
});

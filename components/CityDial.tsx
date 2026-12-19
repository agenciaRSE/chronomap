import React from 'react';

// Read the local 24-hour time once, then use the same value for both clock faces.
export function CityDial({ clock, size = 32 }: { clock: string; size?: number }) {
  const [hour, mins] = clock.split(':').map(Number);
  const daylight = hour >= 7 && hour < 19;
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className="shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill={daylight ? '#e2e8f0' : '#10141b'} stroke="#667080" />
      <g stroke={daylight ? '#090d13' : '#e1ecff'} strokeLinecap="round" strokeWidth="1.6">
        <path d="M16 16V9" transform={`rotate(${hour * 30 + mins / 2} 16 16)`} />
        <path d="M16 16V5" transform={`rotate(${mins * 6} 16 16)`} />
      </g>
      <circle cx="16" cy="16" r="1.6" fill="var(--color-primary)" />
    </svg>
  );
}

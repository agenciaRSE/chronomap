import React, { memo } from 'react';

// Pages and the app share the same orbital mark, including its reduced-motion mode.
export const AnimatedLogo = memo(function AnimatedLogo({ className = "w-12 h-12" }: { className?: string }) {
  return <img src="/orbit.svg" className={className} alt="" draggable={false} />;
});

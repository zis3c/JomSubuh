import React from 'react';
import { COLORS } from '../theme';

export const Logo: React.FC<{ size?: number; idSuffix?: string }> = ({
  size = 96,
  idSuffix = 'main',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 512 512"
    fill="none"
    style={{ display: 'block', flexShrink: 0 }}
  >
    <rect width="512" height="512" rx="116" fill={COLORS.emerald} />
    <mask id={`js-crescent-${idSuffix}`}>
      <rect width="512" height="512" fill="#fff" />
      <circle cx="324" cy="212" r="122" fill="#000" />
    </mask>
    <circle
      cx="252"
      cy="262"
      r="142"
      fill={COLORS.emeraldInk}
      mask={`url(#js-crescent-${idSuffix})`}
    />
  </svg>
);

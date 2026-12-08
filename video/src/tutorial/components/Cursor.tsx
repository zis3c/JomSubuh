import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, clamp } from '../../shared/theme';

export const Cursor: React.FC<{
  from: { x: number; y: number };
  to: { x: number; y: number };
  clickAt: number;
}> = ({ from, to, clickAt }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [22, 68], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const x = from.x + (to.x - from.x) * progress;
  const y = from.y + (to.y - from.y) * progress;
  const clickProgress = interpolate(frame, [clickAt, clickAt + 18], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const pressScale =
    frame >= clickAt - 2 && frame <= clickAt + 8
      ? interpolate(frame, [clickAt - 2, clickAt + 3, clickAt + 8], [1, 0.84, 1], clamp)
      : 1;

  return (
    <>
      {clickProgress > 0 && clickProgress < 1 && (
        <div
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: 48,
            height: 48,
            marginLeft: -24,
            marginTop: -24,
            borderRadius: '50%',
            border: `2px solid ${C.mint}`,
            opacity: 1 - clickProgress,
            transform: `scale(${0.45 + clickProgress * 0.9})`,
          }}
        />
      )}
      <svg
        viewBox="0 0 24 24"
        width="28"
        height="28"
        style={{
          position: 'absolute',
          left: `${x}%`,
          top: `${y}%`,
          transform: `scale(${pressScale})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))',
        }}
      >
        <path
          d="M4 2l16 8-7 2-3 7-6-17z"
          fill="#ffffff"
          stroke="#064e3b"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
};

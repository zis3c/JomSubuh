const SHOT = { width: 1440, height: 900 };
const SHOT_FRAME = { width: 1520, height: 846 };

function shotPointToPercent(x: number, y: number) {
  const scale = Math.max(SHOT_FRAME.width / SHOT.width, SHOT_FRAME.height / SHOT.height);
  return {
    x: ((x * scale) / SHOT_FRAME.width) * 100,
    y: ((y * scale) / SHOT_FRAME.height) * 100,
  };
}

// Pixel centers of the clicked buttons in public/shared/screens/dashboard.png and checkin.png.
export const DASHBOARD_CLICK = shotPointToPercent(1120, 132.5);
export const CHECKIN_CLICK = shotPointToPercent(719.5, 645.5);

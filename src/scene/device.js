// Phones and small touch screens get a lighter render: no shadow pass
// and sparser weather, so the scene stays smooth on mobile GPUs.
export const mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 640;
export const maxDpr = 3;

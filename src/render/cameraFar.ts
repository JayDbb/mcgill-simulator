/**
 * The camera far plane, in metres. From every corner of the playable bounds, at the ground and up to flight
 * height (400 m), the sky backdrop must stay inside it with a margin (tests/render-sky.test.ts, and the pictures of
 * tests/far-plane.browser.ts). The bounds grew when the north edge was raised for Percival Molson Stadium, which put
 * the farthest backdrop point about 2085 m away on the ground and 2128 m at 400 m (north-west corner); the margin
 * left is about 270 m, so flight needed no increase. The sky dome itself ignores the far plane.
 *
 * Depth precision: near is 0.1 m, so far/near is 24 000. With a 24-bit depth buffer the smallest depth step at range
 * d is about d^2 / (near * 2^24): 6 mm at 100 m, 15 cm at 500 m, 60 cm at 1000 m. Raising far barely changes that
 * (it is dominated by near), but the near plane is the one to watch: do not lower it for the flight camera.
 */
export const CAMERA_FAR = 2400;

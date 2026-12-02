/**
 * The camera far plane, in metres. From every corner of the playable bounds the sky backdrop must stay inside it
 * (tests/render-sky.test.ts); the bounds grew when the north edge was raised for Percival Molson Stadium, which
 * put the farthest backdrop point about 2011 m away.
 */
export const CAMERA_FAR = 2400;

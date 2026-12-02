# Coordinates

Defined in `src/core/coords.ts`.

- **Origin:** 45.50376, -73.57551 (WGS84), a fixed point on OSM's Lower Field (`way/19912775`). It is the rounded average of the outline's vertices, which is about 46 m from the area centroid.
- **Axes:** +x east, +y up, +z south, in metres, matching Three.js.
- **Heading:** radians; 0 faces north (-z), positive turns toward east.
- **Bounds:** latitude 45.5005 to 45.5122, longitude -73.5850 to -73.5710. This is the download and playable area (about 1.2 km north–south by 1.0 km east–west). North was raised to 45.5113 so Percival Molson Stadium field is inside the extract (FEAT-201.8 / FEAT-215.5), then to 45.5122 so the four tennis courts (OSM way 30176609) are walkable (FEAT-221). It is wider than the MVP campus so nearby streets give context.
- **Projection:** equirectangular, scaled by the WGS84 radii at the origin. A test checks that distances from the origin to the corners are within 0.5 m of the geodesic distance. That says nothing about the accuracy of the source data.

## Elevation

The source is NRCan's HRDEM 1 m DTM in EPSG:3979, with CGVD2013 heights. `tools/pipeline/terrain/projection.ts` projects latitude and longitude into it with proj4; a test compares this with the published projection formulas.

- No datum shift is applied between WGS84 (OSM) and NAD83(CSRS) (the source). They differ by roughly 1-2 m horizontally here.
- Each 4 m grid node is a bilinear sample between 1 m pixel centres. Missing data fails the build.
- Heights and the origin elevation are rounded to 1 mm so that builds match across machines.
- Heights are relative to the source height at the origin. `terrain.originElevation` + height = CGVD2013 elevation.
- **Outer grid:** 16 m nodes reaching 1536 m past each campus edge, on the same lattice as the inner grid (every inner minimum plus a whole number of 16 m cells). Its input is the same 1 m DTM averaged over 8 x 8 pixel blocks, and its heights use the inner grid's `originElevation`. It does not equal the inner grid along the seam; the [geometry review report](../data/reports/geometry-review.md) gives the differences. It is context, not walkable ground.
- Accuracy against survey marks is **unverified**.

Other sources, such as Montreal's MTM zone 8 data, need their own projection. That is not written.

Changing the origin or axes invalidates every pack.

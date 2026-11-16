# Campus map

The bundled `campus-map.png` is the official Antonine University campus illustration.

Source: https://ua.edu.lb/ContentFiles/173MapImage.png
University page: https://ua.edu.lb/en/home/commonstudentconcernslist
Retrieved November 16, 2026. Original dimensions: 1568 × 461.
The university retains ownership of the image. Confirm reuse permission before public distribution.

The image has transparency and must be displayed on white. Keep its original aspect ratio
and do not crop it: markers use normalized coordinates relative to the full image.

## Verify building markers before launch

The source image has no building letters, so no positions are invented or prefilled.
Sign in as an administrator, open Settings → Delivery campus map, choose a building,
tap its confirmed location, and save the markers. Repeat for each delivery building.
Markers are stored under `settings.campusMap` in the existing Supabase settings table:

```json
{ "BUILDING_ID": { "x": 0.5, "y": 0.5 } }
```

This is a format example, not a verified building position. No database migration is needed.
Existing settings write policies must continue to restrict changes to administrators.
Other devices receive updates through settings realtime (when enabled) or the catalog's
30-second refresh. Unmapped buildings remain selectable by name below the map.

Checkout and saved locations share the same map picker. Selecting a mapped building
highlights its marker and reveals its existing room picker. Changing buildings clears
an incompatible room. Orders keep the existing building/room format and server validation.

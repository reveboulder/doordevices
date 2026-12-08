# REVE Boulder — Door Devices

Resident map of the door access devices at REVE Boulder, by floor and garage
level, with photos: https://reveboulder.github.io/doordevices/

## Files

- `index.html`, `site.css`, `site.js`: the page itself (map, floor buttons,
  Center button, photo viewer).
- `data.json`: the map and the device list, from REVE Office
  (Property › Sitemap › DOOR Devices › Download Page).
- `photos/`: the photos. `photos.json` lists photos added, replaced or
  removed by hand (it overrides `data.json`).
- `how-to.html` and `how-to-use-door.pdf`: How to Use DOOR.
- `icons/` and `manifest.webmanifest`: the REVE R logo (browser tab, home-screen icon, header and footer).

## Updating

- From REVE Office: download a new copy and replace `data.json` and add the
  new files in `photos/`. Keep everything else as it is.
- By hand: add a photo to `photos/` and point to it in `photos.json`, e.g.
  `{"<device id>": {"std": {"src": "photos/name.jpg", "w": 1600, "h": 1067}}}`
  (views: `wide`, `std`, `device`; `{"removed": true}` hides one).
  Changes show about a minute after the commit.

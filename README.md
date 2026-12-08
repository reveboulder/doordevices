# REVE Boulder — Door Devices

Resident map of the door access devices at REVE Boulder, by floor and garage
level, with photos: https://reveboulder.github.io/doordevices/

## Files

- `index.html`, `site.css`, `site.js`: the page itself (map, floor buttons,
  Center button, photo viewer, Admin).
- `data.json`: the map and the device list, from REVE Office
  (Property › Sitemap › DOOR Devices › Download Page).
- `photos/`: the photos. `photos.json` lists photos added, replaced or
  removed from the site's Admin mode (it overrides `data.json`).
- `admin.json`: created the first time Admin is set up. It holds the GitHub
  token encrypted with the admin password (the password itself is not stored).
- `how-to.html` and `how-to-use-door.pdf`: How to Use DOOR.

## Updating

- From the site: click **Admin** at the bottom of the page, sign in, open a
  device and use Upload / Replace / Remove. Changes show for everyone about a
  minute later.
- From REVE Office: download a new copy and replace `data.json` and add the
  new files in `photos/`. Keep everything else as it is.
- By hand: add a photo to `photos/` and point to it in `photos.json`, e.g.
  `{"<device id>": {"std": {"src": "photos/name.jpg", "w": 1600, "h": 1067}}}`
  (views: `wide`, `std`, `device`).

# Snow Under the Trees

GIST 5300 Final Project by Meghan Lally

A Leaflet web map that compares live SNOTEL snow data with tree canopy cover and timber harvest areas in the Sierra Madre of the Medicine Bow-Routt National Forest, above the Little Snake River Valley near Savery, Wyoming.

Live map https://meghanlally.github.io/snow-under-the-trees/

## Data sources
- USDA NRCS SNOTEL snow data (AWDB REST API, daily)
- NLCD Tree Canopy Cover 2021 (MRLC WMS and USFS ImageServer)
- USFS Timber Harvest areas (ArcGIS REST feature layer)
- NOAA NOHRSC snow depth (ArcGIS REST map service)

## Files
- index.html page layout and sidebar
- style.css colors and layout
- script.js map, layers, loops, $.getJSON calls and click events

To run it locally, open the folder with a local web server (for example the Live Server extension in VS Code). Opening index.html directly from the file system blocks the live data requests.

// Snow Under the Trees
// Leaflet map of SNOTEL snow data, tree canopy and timber harvest in the Sierra Madre, Wyoming

var map = L.map('map').setView([41.2, -107.1], 10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);

// Tree canopy layer (NLCD 2021) from the MRLC WMS service
var canopyLayer = L.tileLayer.wms('https://www.mrlc.gov/geoserver/mrlc_display/wms', {
  layers: 'nlcd_tcc_conus_2021_v2021-4',
  format: 'image/png',
  transparent: true,
  opacity: 0.7,
  attribution: 'NLCD Tree Canopy'
}).addTo(map);

// NOAA snow depth map service
var snowLayer = L.esri.dynamicMapLayer({
  url: 'https://mapservices.weather.noaa.gov/raster/rest/services/snow/NOHRSC_Snow_Analysis/MapServer',
  layers: [0],
  opacity: 0.6
});

// Forest Service timber harvest areas in Wyoming
var harvestLayer = L.esri.featureLayer({
  url: 'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_TimberHarvest_01/MapServer/8',
  where: "state_abbr = 'WY'",
  bubblingMouseEvents: false,
  style: function (f) {
    var c = f.properties.activity_name.indexOf('Clearcut') > -1 ? '#e66101' : '#5e3c99';
    var dash = parseInt(f.properties.fy_completed) > 2021 ? '6 4' : null;
    return { color: c, weight: 2, fillOpacity: 0.1, dashArray: dash };
  }
}).addTo(map);

harvestLayer.bindPopup(function (layer) {
  var p = layer.feature.properties;
  var text = '<b>' + p.activity_name + '</b><br>Year completed ' + p.fy_completed;
  if (parseInt(p.fy_completed) > 2021) { text += '<br><i>Newer than the 2021 canopy layer</i>'; }
  return text;
});

// Forest Service canopy ImageServer, used to read canopy percent values for 2021
var canopyService = 'https://imagery.geoplatform.gov/iipp/rest/services/Vegetation/USFS_EDW_NLCD_TCC_CONUS/ImageServer/getSamples';
var canopyYear = '1609459200000,1640995199000';

// SNOTEL stations in the Sierra Madre
var stations = [
  { name: 'Battle Mountain', id: '317:WY:SNTL', lat: 41.05, lon: -107.27, elev: 7460 },
  { name: 'Sandstone RS', id: '732:WY:SNTL', lat: 41.11, lon: -107.17, elev: 8150 },
  { name: 'Old Battle', id: '673:WY:SNTL', lat: 41.15, lon: -106.97, elev: 9840 },
  { name: 'Divide Peak', id: '449:WY:SNTL', lat: 41.30, lon: -107.15, elev: 8700 },
  { name: 'Sage Creek Basin', id: '1015:WY:SNTL', lat: 41.40, lon: -107.26, elev: 7830 },
  { name: 'Little Snake River', id: '1047:WY:SNTL', lat: 41.07, lon: -106.94, elev: 8930 },
  { name: 'Webber Springs', id: '852:WY:SNTL', lat: 41.16, lon: -106.93, elev: 9250 }
];
var markers = [];

// Loop through the stations to add a marker, a sidebar button and a table row for each one
for (var i = 0; i < stations.length; i++) {
  var s = stations[i];
  s.swe = '...';
  s.depth = '...';
  s.canopy = '...';
  s.date = '...';

  var m = L.circleMarker([s.lat, s.lon], { radius: 8, color: 'white', weight: 2, fillColor: '#2166ac', fillOpacity: 1, bubblingMouseEvents: false }).addTo(map);
  m.bindPopup(popupText(i));
  markers.push(m);

  $('#stationList').append('<button class="stationBtn" data-index="' + i + '">' + s.name + ' (' + s.elev + ' ft)</button>');
  $('#compareTable tbody').append('<tr data-index="' + i + '"><td>' + s.name + '</td><td>' + s.elev + '</td><td id="swe' + i + '">...</td><td id="depth' + i + '">...</td><td id="canopy' + i + '">...</td></tr>');

  loadSnow(i);
  loadCanopy(i);
}

// Build the popup text for one station
function popupText(i) {
  var s = stations[i];
  return '<b>' + s.name + '</b><br>Elevation ' + s.elev + ' ft' +
    '<br>Snow water equivalent ' + s.swe +
    '<br>Snow depth ' + s.depth +
    '<br>Tree canopy ' + s.canopy +
    '<br>Snow data as of ' + s.date;
}

// Get the last seven days of snow data from the NRCS API and keep the newest values
function loadSnow(i) {
  var url = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?stationTriplets=' + stations[i].id + '&elements=WTEQ,SNWD&duration=DAILY&beginDate=-7&endDate=0';
  $.getJSON(url, function (data) {
    stations[i].swe = 'no data';
    stations[i].depth = 'no data';
    data[0].data.forEach(function (el) {
      var last = el.values[el.values.length - 1];
      stations[i].date = last.date;
      if (el.stationElement.elementCode == 'WTEQ') { stations[i].swe = last.value + ' in'; $('#swe' + i).text(last.value); }
      if (el.stationElement.elementCode == 'SNWD') { stations[i].depth = last.value + ' in'; $('#depth' + i).text(last.value); }
    });
    markers[i].setPopupContent(popupText(i));
    $('#snowDate').text('Snow data as of ' + stations[i].date);
  });
}

// Average the canopy percent in a 500 meter circle around a station
function loadCanopy(i) {
  var points = [];
  // Nested loops make a grid of points every 250 meters and keep the ones inside the circle
  for (var x = -2; x <= 2; x++) {
    for (var y = -2; y <= 2; y++) {
      if (x * x + y * y <= 4) {
        points.push([stations[i].lon + x * 0.003, stations[i].lat + y * 0.00225]);
      }
    }
  }
  var geometry = { points: points, spatialReference: { wkid: 4326 } };
  var url = canopyService + '?geometry=' + encodeURIComponent(JSON.stringify(geometry)) +
    '&geometryType=esriGeometryMultipoint&time=' + canopyYear + '&returnFirstValueOnly=true&f=json';
  $.getJSON(url, function (data) {
    var total = 0;
    var count = 0;
    data.samples.forEach(function (sample) {
      var v = parseInt(sample.value);
      if (v <= 100) { total = total + v; count = count + 1; }
    });
    var avg = count > 0 ? Math.round(total / count) : 'no data';
    stations[i].canopy = avg + (count > 0 ? '% within 500 m' : '');
    $('#canopy' + i).text(avg);
    markers[i].setPopupContent(popupText(i));
  });
}

// Click a station button to fly to that station and open its popup
$('.stationBtn').click(function () {
  zoomToStation($(this).data('index'));
});

// Click a row in the compare table to zoom to that station
$('#compareTable tbody tr').click(function () {
  zoomToStation($(this).data('index'));
});

function zoomToStation(i) {
  map.flyTo([stations[i].lat, stations[i].lon], 13);
  markers[i].openPopup();
}

// Click anywhere on the map to see the canopy percent at that spot
map.on('click', function (e) {
  var geometry = { points: [[e.latlng.lng, e.latlng.lat]], spatialReference: { wkid: 4326 } };
  var url = canopyService + '?geometry=' + encodeURIComponent(JSON.stringify(geometry)) +
    '&geometryType=esriGeometryMultipoint&time=' + canopyYear + '&returnFirstValueOnly=true&f=json';
  $.getJSON(url, function (data) {
    var v = parseInt(data.samples[0].value);
    var text = v <= 100 ? v + '% tree canopy' : 'No canopy data here';
    L.popup().setLatLng(e.latlng).setContent('<b>' + text + '</b><br>2021 NLCD Tree Canopy').openOn(map);
  });
});

// Checkboxes turn layers on and off
$('#canopyBox').change(function () { this.checked ? map.addLayer(canopyLayer) : map.removeLayer(canopyLayer); });
$('#snowBox').change(function () { this.checked ? map.addLayer(snowLayer) : map.removeLayer(snowLayer); });
$('#harvestBox').change(function () { this.checked ? map.addLayer(harvestLayer) : map.removeLayer(harvestLayer); });

// Show only harvests that are 2021 or older so they match the canopy layer
$('#oldHarvestBox').change(function () {
  if (this.checked) { harvestLayer.setWhere("state_abbr = 'WY' AND fy_completed <= '2021'"); }
  else { harvestLayer.setWhere("state_abbr = 'WY'"); }
});

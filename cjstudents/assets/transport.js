import { $, icon, fmt, toast } from './common.js'
let map, shuttle, me, point, timer, follow, position
export function openMap(data) {
  const L = window.L
  if (!L) {
    $('#status').textContent = 'Map unavailable. Refresh to try again.'
    return
  }
  map = L.map('map', { scrollWheelZoom: false }).setView([-25.7479, 28.2293], 15)
  // Small georeferenced street map under the network layer for connectivity gaps.
  L.imageOverlay(
    '../assets/pretoria.svg',
    [
      [-25.79030868847, 28.12929153442],
      [-25.72073513441, 28.29666137695],
    ],
    {
      pane: 'tilePane',
      zIndex: 1,
      attribution:
        '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>',
    },
  ).addTo(map)
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    zIndex: 2,
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  let loaded = false
  tiles.on('tileload', () => {
    loaded = true
    $('#map-note').hidden = true
  })
  tiles.on('tileerror', () => {
    if (!loaded && $('#map-note')) {
      $('#map-note').hidden = false
      $('#map-note').textContent = 'Online map unavailable. The saved map covers central Pretoria only.'
    }
  })
  follow = true
  map.on('dragstart', () => {
    follow = false
  })
  updateMap(data)
  timer = setInterval(() => updateMap(position), 15000)
}
export function updateMap(data) {
  if (!map) return
  position = data
  if (!data) {
    $('#status').textContent = 'Waiting for the first GPS update. Showing Pretoria.'
    shuttle?.remove()
    shuttle = null
    point = null
    return
  }
  const L = window.L,
    age = Math.max(0, Math.floor((Date.now() - Date.parse(data.time)) / 1000))
  const stale = age > 120
  $('#status').textContent =
    (stale
      ? 'Last known position · ' + fmt(data.time)
      : 'Updated ' + age + 's ago' + (data.speed != null ? ' · ' + data.speed + ' km/h' : '')) +
    ' · ' +
    data.lat.toFixed(4) +
    ', ' +
    data.lng.toFixed(4)
  point = L.latLng(data.lat, data.lng)
  if (!shuttle) {
    shuttle = L.marker(point, {
      title: 'Residence shuttle',
      icon: L.divIcon({ className: 'bus-marker', iconSize: [44, 44], html: icon('bus-front', 24) }),
    }).addTo(map)
  } else shuttle.setLatLng(point)
  shuttle.getElement().classList.toggle('stale', stale)
  if (me)
    $('#distance').textContent =
      (point.distanceTo(me.getLatLng()) / 1000).toFixed(1) + ' km straight-line distance'
  if (follow) pan()
}
function pan() {
  if (point && me) map.fitBounds([point, me.getLatLng()], { padding: [45, 45], maxZoom: 16 })
  else if (point) map.setView(point, Math.max(map.getZoom(), 15))
  else if (me) map.setView(me.getLatLng(), 15)
}
export function center() {
  if (!point) return toast('No shuttle position yet.')
  follow = true
  pan()
}
export function locate() {
  if (!navigator.geolocation) return toast('Location isn’t available in this browser.', true)
  const here = map
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (!map || here !== map) return
      me?.remove()
      me = window.L.circleMarker([coords.latitude, coords.longitude], {
        color: 'white',
        weight: 3,
        radius: 10,
        fillColor: '#099884',
        fillOpacity: 1,
      }).addTo(map)
      follow = true
      updateMap(position)
      pan()
    },
    () => toast('Allow location access to see yourself on the map.', true),
    { timeout: 12000 },
  )
}
export function closeMap() {
  clearInterval(timer)
  map?.remove()
  map = shuttle = me = position = point = null
}

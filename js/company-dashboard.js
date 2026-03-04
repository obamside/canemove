Auth.requireRole('company');

const currentUser = Auth.getCurrentUser();

let dashboardMap;
let fleetMap;
let fleetMarkers = {};         // { bookingId: { d: dashMarker, f: fleetMarker } }
let fleetRoutePolylines = {};  // { bookingId: { d: dashPoly, f: fleetPoly } }

function setGreeting() {
    const h = new Date().getHours();
    document.getElementById('greetingText').textContent =
        h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('companyName').textContent = currentUser.name;
}
setGreeting();

// ─── Kenya bounds ────────────────────────────────────────────────────────────
const KENYA_BOUNDS = L.latLngBounds([[-4.7, 33.9], [4.6, 41.9]]);
const KENYA_CENTER = [-0.5, 37.5];

// ─── Maps ─────────────────────────────────────────────────────────────────────
function initMaps() {
    const mapOpts = {
        attributionControl: false,
        maxBounds: KENYA_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 6,
        maxZoom: 18
    };
    const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    dashboardMap = L.map('dashboardMap', { ...mapOpts, zoomControl: false })
        .setView(KENYA_CENTER, 7);
    L.tileLayer(tileUrl, { maxZoom: 18, opacity: 0.8 }).addTo(dashboardMap);

    fleetMap = L.map('fleetMap', { ...mapOpts, zoomControl: true })
        .setView(KENYA_CENTER, 7);
    L.tileLayer(tileUrl, { maxZoom: 18, opacity: 0.8 }).addTo(fleetMap);

    updateFleetMarkers();
}

function createTruckIcon(bearing, size) {
    const rot = (bearing || 0) + 90;
    return L.divIcon({
        html: `<div style="transform:rotate(${rot}deg);font-size:${size}px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4));">🚛</div>`,
        className: 'custom-icon',
        iconSize: [size + 6, size + 6],
        iconAnchor: [(size + 6) / 2, (size + 6) / 2]
    });
}

function getCompanyDriverIds() {
    // Get drivers from localStorage (includes newly signed-up drivers)
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const companyDrivers = allUsers.filter(u => u.role === 'driver' && u.companyId === currentUser.id);
    return new Set(companyDrivers.map(d => d.id));
}

function updateFleetMarkers() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const myDriverIds = getCompanyDriverIds();

    // Show ALL active bookings if company has drivers, otherwise show all active trips
    const activeBookings = allBookings.filter(b =>
        ['driver_coming', 'delivering'].includes(b.status) &&
        (myDriverIds.size === 0 || myDriverIds.has(b.driverId))
    );

    const activeIds = new Set();

    activeBookings.forEach(booking => {
        const pos = VehicleSimulator.getPosition(booking.id);
        if (!pos || !pos.lat) return;
        activeIds.add(booking.id);

        const prog = Math.round((pos.progress || 0) * 100);
        const popupHtml = `
            <div style="min-width:160px;">
                <strong style="font-size:14px;">${booking.truckNumber || 'Truck'}</strong><br>
                🚛 ${booking.driverName || 'Driver'}<br>
                📍 ${booking.pickupLocation} → 🏭 ${booking.deliveryLocation}<br>
                <span style="color:${booking.status === 'delivering' ? '#06C167' : '#f59e0b'};font-weight:700;">
                    ${booking.status === 'delivering' ? 'Delivering' : 'En Route to Pickup'}
                </span> · ${prog}%
            </div>`;

        // Draw road polyline (once)
        if (!fleetRoutePolylines[booking.id]) {
            const waypoints = VehicleSimulator.getRoute(booking.id);
            if (waypoints && waypoints.length > 1) {
                const latlngs = waypoints.map(p => [p.lat, p.lng]);
                const d = L.polyline(latlngs, { color: '#06C167', weight: 3, opacity: 0.6 }).addTo(dashboardMap);
                const f = L.polyline(latlngs, { color: '#06C167', weight: 4, opacity: 0.7 }).addTo(fleetMap);
                fleetRoutePolylines[booking.id] = { d, f };
            }
        }

        if (fleetMarkers[booking.id]) {
            const { d, f } = fleetMarkers[booking.id];
            d.setLatLng([pos.lat, pos.lng]).setIcon(createTruckIcon(pos.bearing, 22));
            f.setLatLng([pos.lat, pos.lng]).setIcon(createTruckIcon(pos.bearing, 28));
        } else {
            const d = L.marker([pos.lat, pos.lng], {
                icon: createTruckIcon(pos.bearing, 22),
                zIndexOffset: 1000
            }).addTo(dashboardMap).bindPopup(popupHtml);

            const f = L.marker([pos.lat, pos.lng], {
                icon: createTruckIcon(pos.bearing, 28),
                zIndexOffset: 1000
            }).addTo(fleetMap).bindPopup(popupHtml);

            fleetMarkers[booking.id] = { d, f };
        }
    });

    // Clean up old markers and polylines
    Object.keys(fleetMarkers).forEach(id => {
        if (!activeIds.has(id)) {
            try { dashboardMap.removeLayer(fleetMarkers[id].d); } catch (e) { }
            try { fleetMap.removeLayer(fleetMarkers[id].f); } catch (e) { }
            delete fleetMarkers[id];
        }
    });
    Object.keys(fleetRoutePolylines).forEach(id => {
        if (!activeIds.has(id)) {
            try { dashboardMap.removeLayer(fleetRoutePolylines[id].d); } catch (e) { }
            try { fleetMap.removeLayer(fleetRoutePolylines[id].f); } catch (e) { }
            delete fleetRoutePolylines[id];
        }
    });

    const el = document.getElementById('activeVehicles');
    if (el) el.textContent = activeIds.size;
}

// ─── Vehicles List ────────────────────────────────────────────────────────────
function loadVehiclesList() {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const myDriverIds = getCompanyDriverIds();
    const drivers = allUsers.filter(u => u.role === 'driver' && myDriverIds.has(u.id));
    const bookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];

    const list = document.getElementById('vehiclesList');
    if (!list) return;

    if (drivers.length === 0) {
        list.innerHTML = `<div class="card" style="text-align:center;padding:24px;color:#888;">
            No drivers registered under this company yet.
        </div>`;
        return;
    }

    list.innerHTML = drivers.map(driver => {
        const active = bookings.find(b =>
            b.driverId === driver.id &&
            ['driver_coming', 'delivering'].includes(b.status)
        );
        const pos = active ? VehicleSimulator.getPosition(active.id) : null;
        const prog = pos?.progress ? Math.round(pos.progress * 100) : 0;
        return `
        <div class="card" style="margin-bottom:12px;${active ? 'border-left:4px solid #06C167;' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <h3 style="margin-bottom:4px;">${driver.truckNumber || 'No Truck'}</h3>
                    <div style="font-size:13px;color:#545454;">${driver.name}</div>
                </div>
                <span class="status-badge status-${active ? active.status : 'pending'}">${active ? (active.status === 'delivering' ? 'Delivering' : 'En Route') : 'Idle'}</span>
            </div>
            ${active ? `
            <div style="margin-top:12px;font-size:12px;color:#545454;">
                📍 ${active.pickupLocation} → 🏭 ${active.deliveryLocation}
            </div>
            <div style="margin-top:8px;">
                <div style="background:#E2E2E2;height:6px;border-radius:3px;overflow:hidden;">
                    <div style="width:${prog}%;height:100%;background:#06C167;border-radius:3px;"></div>
                </div>
                <div style="font-size:11px;color:#888;margin-top:2px;">${prog}% complete</div>
            </div>` : ''}
        </div>`;
    }).join('');

    const totalEl = document.getElementById('totalVehicles');
    if (totalEl) totalEl.textContent = drivers.length;

    const revenue = bookings
        .filter(b => myDriverIds.has(b.driverId) && b.status === 'delivered')
        .reduce((s, b) => s + (b.price || 0), 0);
    const revEl = document.getElementById('totalRevenue');
    if (revEl) revEl.textContent = 'KES ' + revenue.toLocaleString();
}

// ─── Drivers List ─────────────────────────────────────────────────────────────
function loadDriversList() {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const myDriverIds = getCompanyDriverIds();
    const drivers = allUsers.filter(u => u.role === 'driver' && myDriverIds.has(u.id));
    const list = document.getElementById('driversList');
    if (!list) return;

    if (drivers.length === 0) {
        list.innerHTML = '<div class="card" style="text-align:center;padding:24px;color:#888;">No drivers yet.</div>';
        return;
    }
    list.innerHTML = drivers.map(d => `
        <div class="card" style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <h3 style="margin:0;">${d.name}</h3>
                <span class="status-badge status-${d.status}">${d.status}</span>
            </div>
            <p style="font-size:13px;color:#545454;margin-top:6px;">${d.email} · ${d.phone || 'N/A'}</p>
            <p style="font-size:13px;">🚛 Truck: <strong>${d.truckNumber || 'N/A'}</strong></p>
            <p style="font-size:13px;">💰 Earnings: KES ${(d.earnings || 0).toLocaleString()}</p>
        </div>`).join('');
}

// ─── Trips List ───────────────────────────────────────────────────────────────
function loadTripsList() {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const myDriverIds = getCompanyDriverIds();
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const trips = allBookings
        .filter(b => myDriverIds.has(b.driverId))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const list = document.getElementById('tripsList');
    if (!list) return;

    if (trips.length === 0) {
        list.innerHTML = '<div class="card" style="text-align:center;padding:24px;color:#888;">No trips yet.</div>';
        return;
    }
    list.innerHTML = trips.map(t => `
        <div class="card" style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <h3 style="margin:0;font-size:15px;">Trip #${t.id.toString().slice(-6).toUpperCase()}</h3>
                <span class="status-badge status-${t.status}">${formatStatus(t.status)}</span>
            </div>
            <p style="font-size:13px;color:#545454;">${t.pickupLocation} → ${t.deliveryLocation}</p>
            <p style="font-size:13px;">Driver: <strong>${t.driverName || 'N/A'}</strong> · ${t.truckNumber || 'N/A'}</p>
            <p style="font-size:13px;">💰 KES ${(t.price || 0).toLocaleString()}</p>
            <p style="font-size:11px;color:#aaa;">${new Date(t.createdAt).toLocaleString()}</p>
        </div>`).join('');

    const doneEl = document.getElementById('completedTrips');
    if (doneEl) doneEl.textContent = trips.filter(t => t.status === 'delivered').length;
}

function formatStatus(s) {
    return { finding_driver: 'Finding Driver', driver_coming: 'En Route', delivering: 'Delivering', delivered: 'Delivered ✅', cancelled: 'Cancelled', pending: 'Pending' }[s] || s;
}

// ─── Sections ─────────────────────────────────────────────────────────────────
function showSection(section) {
    ['vehicles', 'drivers', 'trips'].forEach(s => {
        const el = document.getElementById(s + 'Section');
        const tab = document.getElementById(s + 'Tab');
        if (el) el.style.display = s === section ? 'block' : 'none';
        if (tab) tab.className = s === section ? 'btn btn-primary' : 'btn btn-secondary';
    });
    if (section === 'vehicles') loadVehiclesList();
    if (section === 'drivers') loadDriversList();
    if (section === 'trips') loadTripsList();
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
    initMaps();
    loadVehiclesList();

    // Poll every 2 seconds — shows live truck positions across all dashboards
    setInterval(() => {
        updateFleetMarkers();
        loadVehiclesList();
    }, 2000);
});

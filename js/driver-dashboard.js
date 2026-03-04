Auth.requireRole('driver');

const currentUser = Auth.getCurrentUser();

let driverMap;
let myMarker = null;          // Driver's own truck on map
let routeMarkers = {};        // Pickup / delivery pins on map
let routePolyline = null;     // Road polyline on map

// ─── Greeting ────────────────────────────────────────────────────────────────
function setGreeting() {
    const h = new Date().getHours();
    document.getElementById('greetingText').textContent =
        h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('userName').textContent = currentUser.name;
}
setGreeting();

// ─── Kenya bounds ────────────────────────────────────────────────
const KENYA_BOUNDS = L.latLngBounds([[-4.7, 33.9], [4.6, 41.9]]);

// ─── Map ────────────────────────────────────────────────────────────────
function initMap() {
    driverMap = L.map('dashboardMap', {
        zoomControl: true,
        attributionControl: false,
        maxBounds: KENYA_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 6,
        maxZoom: 18
    }).setView([-0.5, 37.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, opacity: 0.85
    }).addTo(driverMap);
}

function createTruckIcon(bearing) {
    const rot = (bearing || 0) + 90;
    return L.divIcon({
        html: `<div style="transform:rotate(${rot}deg);font-size:30px;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.5));">🚛</div>`,
        className: 'custom-icon',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
    });
}

function updateMyMarkerOnMap() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const activeTrip = allBookings.find(b =>
        b.driverId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );

    if (activeTrip) {
        const pos = VehicleSimulator.getPosition(activeTrip.id);
        if (pos && driverMap) {
            if (myMarker) {
                myMarker.setLatLng([pos.lat, pos.lng]);
                myMarker.setIcon(createTruckIcon(pos.bearing));
            } else {
                myMarker = L.marker([pos.lat, pos.lng], {
                    icon: createTruckIcon(pos.bearing),
                    zIndexOffset: 1000
                }).addTo(driverMap)
                    .bindPopup(`<b>You (${currentUser.name})</b><br>🚛 ${currentUser.truckNumber || 'N/A'}`);
            }

            // Draw real road polyline from OSRM route (once available)
            if (!routePolyline) {
                const waypoints = VehicleSimulator.getRoute(activeTrip.id);
                if (waypoints && waypoints.length > 1) {
                    routePolyline = L.polyline(
                        waypoints.map(p => [p.lat, p.lng]),
                        { color: '#06C167', weight: 5, opacity: 0.8 }
                    ).addTo(driverMap);
                }
            }

            // Draw pickup / delivery pins once
            if (!routeMarkers[activeTrip.id] && activeTrip.pickupCoords && activeTrip.deliveryCoords) {
                const pickupPin = L.circleMarker(
                    [activeTrip.pickupCoords.lat, activeTrip.pickupCoords.lng],
                    { radius: 10, color: '#fff', fillColor: '#06C167', fillOpacity: 1, weight: 3 }
                ).addTo(driverMap).bindPopup(`📍 Pickup: ${activeTrip.pickupLocation}`);

                const destPin = L.circleMarker(
                    [activeTrip.deliveryCoords.lat, activeTrip.deliveryCoords.lng],
                    { radius: 10, color: '#fff', fillColor: '#EF4444', fillOpacity: 1, weight: 3 }
                ).addTo(driverMap).bindPopup(`🏭 Delivery: ${activeTrip.deliveryLocation}`);

                routeMarkers[activeTrip.id] = { pickupPin, destPin };
                // Draw dashed line between pickup and delivery
                // L.polyline([
                //     [activeTrip.pickupCoords.lat, activeTrip.pickupCoords.lng],
                //     [activeTrip.deliveryCoords.lat, activeTrip.deliveryCoords.lng]
                // ], { color: '#06C167', weight: 2, dashArray: '6 4', opacity: 0.6 }).addTo(driverMap);

                driverMap.fitBounds([
                    [activeTrip.pickupCoords.lat, activeTrip.pickupCoords.lng],
                    [activeTrip.deliveryCoords.lat, activeTrip.deliveryCoords.lng]
                ], { padding: [60, 60] });
            }
        }
    } else {
        // No active trip — remove truck marker and route line
        if (myMarker) {
            try { driverMap.removeLayer(myMarker); } catch (e) { }
            myMarker = null;
        }
        if (routePolyline) {
            try { driverMap.removeLayer(routePolyline); } catch (e) { }
            routePolyline = null;
        }
    }
}

// ─── Available Requests ───────────────────────────────────────────────────────
function loadRequests() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const open = allBookings
        .filter(b => b.status === 'finding_driver')
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const list = document.getElementById('requestsList');
    if (!list) return;

    if (open.length === 0) {
        list.innerHTML = `<div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:48px;margin-bottom:12px;">📭</div>
            <p style="color:#888;">No open requests right now.<br>Check back in a moment.</p>
        </div>`;
        return;
    }

    // Check if this driver already has an active trip
    const hasActive = allBookings.some(b =>
        b.driverId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );

    list.innerHTML = open.map(trip => {
        const dist = trip.distance || '?';
        const ago = timeAgo(trip.createdAt);
        return `
        <div class="card" style="margin-bottom:14px;border:2px solid #E2E2E2;position:relative;overflow:hidden;">
            <!-- New badge -->
            <div style="position:absolute;top:0;right:0;background:#06C167;color:white;font-size:11px;font-weight:700;padding:4px 10px;border-bottom-left-radius:8px;">NEW</div>

            <!-- Route -->
            <div style="margin-bottom:12px;margin-top:4px;">
                <div style="font-size:13px;color:#888;font-weight:700;margin-bottom:6px;">TRIP #${trip.id.toString().slice(-6).toUpperCase()} · ${ago}</div>
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
                    <div style="width:10px;height:10px;border-radius:50%;background:#06C167;flex-shrink:0;"></div>
                    <div>
                        <div style="font-size:16px;font-weight:700;">${trip.pickupLocation}</div>
                        <div style="font-size:12px;color:#888;">Pickup</div>
                    </div>
                </div>
                <div style="border-left:2px dashed #ccc;height:16px;margin-left:4px;margin-bottom:6px;"></div>
                <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:10px;height:10px;border-radius:50%;border:3px solid #EF4444;flex-shrink:0;"></div>
                    <div>
                        <div style="font-size:16px;font-weight:700;">${trip.deliveryLocation}</div>
                        <div style="font-size:12px;color:#888;">Delivery</div>
                    </div>
                </div>
            </div>

            <!-- Farmer + load info -->
            <div style="display:flex;gap:16px;font-size:13px;color:#545454;padding:10px 0;border-top:1px solid #F0F0F0;border-bottom:1px solid #F0F0F0;margin-bottom:14px;">
                <span>👨‍🌾 ${trip.farmerName}</span>
                <span>⚖️ ${trip.tonnes || trip.weight || '?'} tonnes</span>
                <span>📏 ${dist} km</span>
            </div>

            <!-- Price + Accept button -->
            <div style="display:flex;align-items:center;justify-content:space-between;">
                <div>
                    <div style="font-size:28px;font-weight:800;letter-spacing:-1px;">KES ${(trip.price || 0).toLocaleString()}</div>
                    <div style="font-size:12px;color:#888;">Estimated earnings</div>
                </div>
                <button
                    class="accept-btn"
                    style="width:auto;padding:14px 28px;"
                    onclick="acceptTrip('${trip.id}')"
                    ${hasActive ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
                    ✅ Accept
                </button>
            </div>
            ${hasActive ? '<div style="font-size:12px;color:#EF4444;margin-top:8px;">⚠️ Finish your current trip first.</div>' : ''}
        </div>`;
    }).join('');
}

function timeAgo(iso) {
    const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
}

// ─── Accept Trip ──────────────────────────────────────────────────────────────
function acceptTrip(tripId) {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];

    // Guard: already have active trip?
    const alreadyActive = allBookings.find(b =>
        b.driverId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );
    if (alreadyActive) {
        Notifications.show('Finish your current trip before accepting another!', 'error');
        return;
    }

    const trip = allBookings.find(b => b.id === tripId);
    if (!trip || trip.status !== 'finding_driver') {
        Notifications.show('This request was already taken!', 'error');
        loadRequests();
        return;
    }

    // Assign this driver
    trip.driverId = currentUser.id;
    trip.driverName = currentUser.name;
    trip.truckNumber = currentUser.truckNumber || 'N/A';
    trip.status = 'driver_coming';
    trip.acceptedAt = new Date().toISOString();
    Storage.save(Storage.KEYS.ALL_BOOKINGS, allBookings);

    // Start simulation: driver spawns slightly offset from pickup
    const from = {
        lat: trip.pickupCoords.lat + (Math.random() - 0.5) * 0.15,
        lng: trip.pickupCoords.lng + (Math.random() - 0.5) * 0.15
    };

    VehicleSimulator.startSimulation(
        trip.id,
        from,
        trip.pickupCoords,
        (pos) => {
            // onUpdate: save position to localStorage — farmer & company pages read it
            updateMyMarkerOnMap();
            loadActiveTrip();
        },
        (id) => {
            onPhaseOneComplete(id);
        },
        45000   // 45 sec to reach pickup
    );

    Notifications.show('🎉 Trip accepted! Heading to pickup location.', 'success');
    updateMyMarkerOnMap();
    loadActiveTrip();
    loadRequests();
    updateEarnings();
    showSection('active');
}

// ─── Phase 1 complete: driver reached pickup → start delivery ─────────────────
function onPhaseOneComplete(bookingId) {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const trip = allBookings.find(b => b.id === bookingId);
    if (!trip || trip.status !== 'driver_coming') return;

    trip.status = 'delivering';
    trip.pickedUpAt = new Date().toISOString();
    Storage.save(Storage.KEYS.ALL_BOOKINGS, allBookings);

    Notifications.show('📦 Sugarcane loaded! En route to delivery.', 'success');

    VehicleSimulator.startSimulation(
        trip.id,
        trip.pickupCoords,
        trip.deliveryCoords,
        (pos) => {
            updateMyMarkerOnMap();
            loadActiveTrip();
        },
        (id) => {
            onPhaseTwoComplete(id);
        },
        65000   // 65 sec for delivery leg
    );
    loadActiveTrip();
}

// ─── Phase 2 complete: delivered ─────────────────────────────────────────────
function onPhaseTwoComplete(bookingId) {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const trip = allBookings.find(b => b.id === bookingId);
    if (!trip) return;

    trip.status = 'delivered';
    trip.completedAt = new Date().toISOString();
    Storage.save(Storage.KEYS.ALL_BOOKINGS, allBookings);

    // Clear route markers
    if (routeMarkers[bookingId]) {
        try { driverMap.removeLayer(routeMarkers[bookingId].pickupPin); } catch (e) { }
        try { driverMap.removeLayer(routeMarkers[bookingId].destPin); } catch (e) { }
        delete routeMarkers[bookingId];
    }

    Notifications.show('🏆 Delivery complete! KES ' + (trip.price || 0).toLocaleString() + ' earned.', 'success');
    loadActiveTrip();
    loadHistory();
    updateEarnings();
    showSection('history');
}

// ─── Active Trip Panel ────────────────────────────────────────────────────────
function loadActiveTrip() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const trip = allBookings.find(b =>
        b.driverId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );
    const el = document.getElementById('activeContent');
    if (!el) return;

    if (!trip) {
        el.innerHTML = `<div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:48px;margin-bottom:12px;">🛑</div>
            <p style="color:#888;">No active trip.<br>Head to <strong>Requests</strong> to pick one up!</p>
            <button class="btn btn-primary" style="margin-top:16px;" onclick="showSection('requests')">View Requests</button>
        </div>`;
        return;
    }

    const pos = VehicleSimulator.getPosition(trip.id);
    const prog = pos?.progress ? Math.round(pos.progress * 100) : 0;
    const isPhase1 = trip.status === 'driver_coming';

    el.innerHTML = `
    <div style="background:linear-gradient(135deg,#000,#2d2d2d);color:white;border-radius:16px;padding:24px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
            <div style="font-size:13px;opacity:0.6;font-weight:700;">TRIP #${trip.id.toString().slice(-6).toUpperCase()}</div>
            <div style="background:#06C167;padding:6px 14px;border-radius:20px;font-size:13px;font-weight:700;">
                ${isPhase1 ? '🟡 Heading to Pickup' : '🟢 Delivering'}
            </div>
        </div>

        <!-- Route -->
        <div style="margin-bottom:20px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                <div style="width:10px;height:10px;border-radius:50%;background:#06C167;flex-shrink:0;"></div>
                <div>
                    <div style="font-size:15px;font-weight:700;">${trip.pickupLocation}</div>
                    <div style="font-size:12px;opacity:0.6;">Pickup${trip.pickedUpAt ? ' ✅' : ''}</div>
                </div>
            </div>
            <div style="border-left:2px dashed rgba(255,255,255,0.3);height:16px;margin-left:4px;"></div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:10px;">
                <div style="width:10px;height:10px;border-radius:50%;border:3px solid #EF4444;flex-shrink:0;"></div>
                <div>
                    <div style="font-size:15px;font-weight:700;">${trip.deliveryLocation}</div>
                    <div style="font-size:12px;opacity:0.6;">Factory / Delivery</div>
                </div>
            </div>
        </div>

        <!-- Farmer info -->
        <div style="display:flex;gap:20px;font-size:13px;opacity:0.8;margin-bottom:16px;">
            <span>👨‍🌾 ${trip.farmerName}</span>
            <span>⚖️ ${trip.tonnes || trip.weight || '?'} tonnes</span>
        </div>

        <!-- Earnings -->
        <div style="font-size:38px;font-weight:800;letter-spacing:-1px;margin-bottom:4px;">KES ${(trip.price || 0).toLocaleString()}</div>
        <div style="font-size:13px;opacity:0.6;">Your earnings for this trip</div>

        <!-- Progress bar -->
        <div style="margin-top:20px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;opacity:0.7;margin-bottom:6px;">
                <span>${isPhase1 ? 'Heading to pickup...' : 'Delivering sugarcane...'}</span>
                <span>${prog}%</span>
            </div>
            <div style="background:rgba(255,255,255,0.15);height:10px;border-radius:5px;overflow:hidden;">
                <div style="width:${prog}%;height:100%;background:${isPhase1 ? '#f59e0b' : '#06C167'};transition:width 1s ease;border-radius:5px;"></div>
            </div>
        </div>
    </div>`;
}

// ─── History ──────────────────────────────────────────────────────────────────
function loadHistory() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const mine = allBookings
        .filter(b => b.driverId === currentUser.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const el = document.getElementById('historyList');
    if (!el) return;

    if (mine.length === 0) {
        el.innerHTML = `<div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:48px;">📜</div>
            <p style="color:#888;margin-top:8px;">No trips yet.</p>
        </div>`;
        return;
    }

    el.innerHTML = mine.map(t => `
    <div class="card" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
        <div>
            <div style="font-size:12px;color:#888;font-weight:700;margin-bottom:2px;">TRIP #${t.id.toString().slice(-6).toUpperCase()}</div>
            <div style="font-weight:700;">${t.pickupLocation} → ${t.deliveryLocation}</div>
            <div style="font-size:12px;color:#888;margin-top:2px;">${new Date(t.createdAt).toLocaleString()}</div>
        </div>
        <div style="text-align:right;">
            <span class="status-badge status-${t.status}">${formatStatus(t.status)}</span>
            <div style="font-weight:800;font-size:18px;color:#06C167;margin-top:6px;">KES ${(t.price || 0).toLocaleString()}</div>
        </div>
    </div>`).join('');
}

function updateEarnings() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const done = allBookings.filter(b => b.driverId === currentUser.id && b.status === 'delivered');
    const total = done.reduce((s, t) => s + (t.price || 0), 0);
    document.getElementById('totalEarnings').textContent = 'KES ' + total.toLocaleString();
    document.getElementById('tripCount').textContent = done.length;
    document.getElementById('avgEarnings').textContent =
        done.length > 0 ? 'KES ' + Math.round(total / done.length).toLocaleString() : 'KES 0';
}

function formatStatus(s) {
    return { pending: 'Pending', finding_driver: 'Open', driver_coming: 'En Route to Pickup', delivering: 'Delivering', delivered: 'Delivered ✅', cancelled: 'Cancelled' }[s] || s;
}

// ─── Sections ─────────────────────────────────────────────────────────────────
function showSection(section) {
    ['requests', 'active', 'history'].forEach(s => {
        const el = document.getElementById(s + 'Section');
        const tab = document.getElementById(s + 'Tab');
        if (el) el.style.display = s === section ? 'block' : 'none';
        if (tab) tab.className = s === section ? 'btn btn-primary' : 'btn btn-secondary';
    });
    if (section === 'requests') loadRequests();
    if (section === 'active') loadActiveTrip();
    if (section === 'history') loadHistory();
}

// ─── Resume simulations after page reload ────────────────────────────────────
function resumeMySimulations() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const myActive = allBookings.filter(b =>
        b.driverId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );
    myActive.forEach(trip => {
        if (!VehicleSimulator.activeSimulations[trip.id]) {
            const state = VehicleSimulator.getSimulationState(trip.id);
            if (state && state.active) {
                const dest = trip.status === 'driver_coming' ? trip.pickupCoords : trip.deliveryCoords;
                VehicleSimulator.startSimulation(
                    trip.id,
                    state.startPos,
                    dest,
                    (pos) => { updateMyMarkerOnMap(); loadActiveTrip(); },
                    (id) => {
                        if (trip.status === 'driver_coming') onPhaseOneComplete(id);
                        else onPhaseTwoComplete(id);
                    },
                    state.duration
                );
            }
        }
    });
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
    initMap();
    resumeMySimulations();
    loadActiveTrip();
    loadRequests();
    loadHistory();
    updateEarnings();

    // Poll every 2 seconds – updates map AND request list in real-time
    setInterval(() => {
        updateMyMarkerOnMap();
        loadActiveTrip();
        loadRequests();      // ← live refresh: new farmer requests appear automatically
        updateEarnings();
    }, 2000);
});

Auth.requireRole('farmer');

const currentUser = Auth.getCurrentUser();

let mainMap;
let vehicleMarkers = {};
let pickupMarkers = {};
let routePolylines = {};
let deliveryMarkers = {};

// ─── Greeting ───────────────────────────────────────────────────────────────
function setGreeting() {
    const hour = new Date().getHours();
    let g = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    document.getElementById('greetingText').textContent = g;
    document.getElementById('userName').textContent = currentUser.name;
}
setGreeting();

// ─── Kenya bounds ────────────────────────────────────────────────────────────
const KENYA_BOUNDS = L.latLngBounds([[-4.7, 33.9], [4.6, 41.9]]);
const KENYA_CENTER = [-0.5, 37.5];

// ─── Map ─────────────────────────────────────────────────────────────────────
function initMap() {
    mainMap = L.map('dashboardMap', {
        zoomControl: true,
        attributionControl: false,
        maxBounds: KENYA_BOUNDS,
        maxBoundsViscosity: 1.0,   // hard stop at border
        minZoom: 6,
        maxZoom: 18
    }).setView(KENYA_CENTER, 7);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, opacity: 0.85
    }).addTo(mainMap);

    // Faint Kenya boundary overlay so farmers know the scope
    L.rectangle(KENYA_BOUNDS, {
        color: '#06C167', weight: 1.5, fillOpacity: 0, dashArray: '6 4', opacity: 0.4
    }).addTo(mainMap);
}

function createTruckIcon(bearing) {
    const rot = (bearing || 0) + 90;
    return L.divIcon({
        html: `<div style="transform:rotate(${rot}deg);font-size:26px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4));">🚛</div>`,
        className: 'custom-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
    });
}

function updateVehicleMarkers() {
    if (!mainMap) return;
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];

    // Show ALL active drivers on map (not just the farmer's own)
    const activeBookings = allBookings.filter(b =>
        ['driver_coming', 'delivering'].includes(b.status)
    );
    const myBookingIds = new Set(
        allBookings.filter(b => b.farmerId === currentUser.id).map(b => b.id)
    );

    const activeIds = new Set(activeBookings.map(b => b.id));

    // Clean up removed trucks
    Object.keys(vehicleMarkers).forEach(id => {
        if (!activeIds.has(id)) {
            try { mainMap.removeLayer(vehicleMarkers[id]); } catch (e) { }
            delete vehicleMarkers[id];
        }
    });
    Object.keys(pickupMarkers).forEach(id => {
        if (!activeIds.has(id)) {
            try { mainMap.removeLayer(pickupMarkers[id]); } catch (e) { }
            delete pickupMarkers[id];
        }
    });
    Object.keys(deliveryMarkers).forEach(id => {
        if (!activeIds.has(id)) {
            try { mainMap.removeLayer(deliveryMarkers[id]); } catch (e) { }
            delete deliveryMarkers[id];
        }
    });
    Object.keys(routePolylines).forEach(id => {
        if (!activeIds.has(id)) {
            try { mainMap.removeLayer(routePolylines[id]); } catch (e) { }
            delete routePolylines[id];
        }
    });

    activeBookings.forEach(booking => {
        const pos = VehicleSimulator.getPosition(booking.id);
        if (!pos) return;

        const isMyTrip = myBookingIds.has(booking.id);
        const truckColor = isMyTrip ? '#06C167' : '#f59e0b';  // green=mine, amber=other

        // ── Draw real road polyline (only for farmer's own bookings) ──────────
        if (isMyTrip && !routePolylines[booking.id]) {
            const routeWaypoints = VehicleSimulator.getRoute(booking.id);
            if (routeWaypoints && routeWaypoints.length > 1) {
                const latlngs = routeWaypoints.map(p => [p.lat, p.lng]);
                routePolylines[booking.id] = L.polyline(latlngs, {
                    color: '#06C167', weight: 4, opacity: 0.7
                }).addTo(mainMap);
            }
        }

        // ── Truck marker ──────────────────────────────────────────────────────
        const rot = ((pos.bearing || 0) + 90);
        const truckIcon = L.divIcon({
            html: `<div style="
                transform:rotate(${rot}deg);
                font-size:${isMyTrip ? 28 : 22}px;
                filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4));
                ${!isMyTrip ? 'opacity:0.75;' : ''}
            ">🚛</div>`,
            className: 'custom-icon',
            iconSize: [isMyTrip ? 34 : 28, isMyTrip ? 34 : 28],
            iconAnchor: [isMyTrip ? 17 : 14, isMyTrip ? 17 : 14]
        });

        const popupContent = `
            <div style="min-width:170px;font-family:Inter,sans-serif;">
                <div style="font-weight:800;font-size:14px;margin-bottom:4px;">
                    🚛 ${booking.truckNumber || 'Truck'}
                </div>
                <div style="font-size:13px;color:#444;margin-bottom:4px;">👤 ${booking.driverName || 'Driver'}</div>
                <div style="font-size:12px;color:#666;margin-bottom:6px;">
                    📍 ${booking.pickupLocation}<br>
                    🏭 ${booking.deliveryLocation}
                </div>
                <div style="display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;
                    background:${booking.status === 'delivering' ? '#06C167' : '#f59e0b'};color:white;">
                    ${booking.status === 'delivering' ? 'Delivering' : 'En Route to Pickup'}
                </div>
                ${isMyTrip ? '<div style="margin-top:6px;font-size:11px;color:#06C167;font-weight:700;">✅ YOUR DRIVER</div>' : ''}
            </div>`;

        if (vehicleMarkers[booking.id]) {
            vehicleMarkers[booking.id]
                .setLatLng([pos.lat, pos.lng])
                .setIcon(truckIcon);
        } else {
            vehicleMarkers[booking.id] = L.marker([pos.lat, pos.lng], {
                icon: truckIcon,
                zIndexOffset: isMyTrip ? 2000 : 1000
            }).addTo(mainMap)
                .bindPopup(popupContent);
        }

        // ── Pickup & delivery pins (only for farmer's own bookings) ───────────
        if (isMyTrip) {
            if (!pickupMarkers[booking.id] && booking.pickupCoords) {
                pickupMarkers[booking.id] = L.circleMarker(
                    [booking.pickupCoords.lat, booking.pickupCoords.lng],
                    { radius: 9, color: '#fff', fillColor: '#06C167', fillOpacity: 1, weight: 3 }
                ).addTo(mainMap).bindPopup(`📍 Pickup: ${booking.pickupLocation}`);
            }
            if (!deliveryMarkers[booking.id] && booking.deliveryCoords) {
                deliveryMarkers[booking.id] = L.circleMarker(
                    [booking.deliveryCoords.lat, booking.deliveryCoords.lng],
                    { radius: 9, color: '#fff', fillColor: '#EF4444', fillOpacity: 1, weight: 3 }
                ).addTo(mainMap).bindPopup(`🏭 Delivery: ${booking.deliveryLocation}`);
            }
        }
    });
}



// ─── Location Dropdowns & Price Calc ────────────────────────────────────────
function populateLocations() {
    const locs = Object.keys(KENYAN_LOCATIONS).sort();
    const pickupSel = document.getElementById('pickupLocation');
    const deliverySel = document.getElementById('deliveryLocation');
    if (!pickupSel || !deliverySel) return;

    locs.forEach(loc => {
        pickupSel.innerHTML += `<option value="${loc}">${loc}</option>`;
        deliverySel.innerHTML += `<option value="${loc}">${loc}</option>`;
    });

    const recalc = () => {
        const pickup = pickupSel.value;
        const delivery = deliverySel.value;
        const tonnes = parseFloat(document.getElementById('tonnes').value) || 0;
        if (pickup && delivery && pickup !== delivery && tonnes > 0) {
            const pricing = Storage.get(Storage.KEYS.PRICING) || PRICING_CONFIG;
            const dist = calcDist(KENYAN_LOCATIONS[pickup], KENYAN_LOCATIONS[delivery]);
            const price = Math.round(tonnes * pricing.pricePerTonne + dist * pricing.pricePerKm);
            document.getElementById('distance').value = dist.toFixed(1) + ' km';
            document.getElementById('calculatedPrice').textContent = 'KES ' + price.toLocaleString();
        } else {
            document.getElementById('calculatedPrice').textContent = 'KES 0';
            document.getElementById('distance').value = '';
        }
    };
    pickupSel.addEventListener('change', recalc);
    deliverySel.addEventListener('change', recalc);
    document.getElementById('tonnes').addEventListener('input', recalc);
}

function calcDist(a, b) {
    if (!a || !b) return 0;
    const R = 6371, toR = d => d * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
    const x = Math.sin(dLat / 2) ** 2 +
        Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// ─── Bookings List ───────────────────────────────────────────────────────────
function loadBookings() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const mine = allBookings
        .filter(b => b.farmerId === currentUser.id)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const list = document.getElementById('bookingsList');
    if (!list) return;

    if (mine.length === 0) {
        list.innerHTML = `<div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:48px;margin-bottom:12px;">🌾</div>
            <p style="color:#888;">No bookings yet.<br>Use the form above to request transport!</p>
        </div>`;
        return;
    }

    list.innerHTML = mine.map(b => {
        const pos = VehicleSimulator.getPosition(b.id);
        const prog = pos?.progress ? Math.round(pos.progress * 100) : 0;
        const isActive = ['driver_coming', 'delivering'].includes(b.status);

        return `
        <div class="card booking-item" style="margin-bottom:14px;${isActive ? 'border-left:4px solid #06C167;' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
                <div>
                    <div style="font-size:13px;font-weight:700;color:#888;margin-bottom:2px;">TRIP #${b.id.toString().slice(-6).toUpperCase()}</div>
                    <div style="font-size:16px;font-weight:700;">📍 ${b.pickupLocation}</div>
                    <div style="font-size:14px;color:#545454;margin-top:2px;">🏭 ${b.deliveryLocation}</div>
                </div>
                <span class="status-badge status-${b.status}">${formatStatus(b.status)}</span>
            </div>
            <div style="display:flex;gap:20px;font-size:13px;color:#545454;margin-bottom:${isActive ? '12px' : '0'};">
                <span>🚛 ${b.driverName || 'Waiting for driver...'}</span>
                <span>⚖️ ${b.tonnes || b.weight || '?'} t</span>
                <span style="font-weight:700;color:#000;">KES ${(b.price || 0).toLocaleString()}</span>
            </div>
            ${isActive ? `
            <div>
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#888;margin-bottom:4px;">
                    <span>${b.status === 'driver_coming' ? '🟡 Driver heading to pickup' : '🟢 Delivering sugarcane'}</span>
                    <span>${prog}%</span>
                </div>
                <div style="background:#E2E2E2;height:8px;border-radius:4px;overflow:hidden;">
                    <div style="width:${prog}%;height:100%;background:${b.status === 'driver_coming' ? '#f59e0b' : '#06C167'};transition:width 1s ease;border-radius:4px;"></div>
                </div>
            </div>` : ''}
            <div style="font-size:11px;color:#aaa;margin-top:8px;">${new Date(b.createdAt).toLocaleString()}</div>
        </div>`;
    }).join('');
}

function formatStatus(s) {
    return { pending: 'Pending', finding_driver: 'Finding Driver', driver_coming: 'Driver On Way', delivering: 'In Transit', delivered: 'Delivered ✅', cancelled: 'Cancelled' }[s] || s;
}

// ─── Sections ────────────────────────────────────────────────────────────────
function showSection(section) {
    document.getElementById('bookingsSection').style.display = section === 'bookings' ? 'block' : 'none';
    document.getElementById('trackingSection').style.display = section === 'tracking' ? 'block' : 'none';
    document.getElementById('bookingsTab').className = section === 'bookings' ? 'btn btn-primary' : 'btn btn-secondary';
    document.getElementById('trackingTab').className = section === 'tracking' ? 'btn btn-primary' : 'btn btn-secondary';
    if (section === 'bookings') loadBookings();
    if (section === 'tracking') renderTracking();
}

function renderTracking() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const active = allBookings.filter(b =>
        b.farmerId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );
    const el = document.getElementById('trackingContent');
    if (!el) return;
    if (active.length === 0) {
        el.innerHTML = `<div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:48px;">📡</div>
            <p style="color:#888;margin-top:8px;">No active deliveries to track right now.</p>
        </div>`;
        return;
    }
    el.innerHTML = active.map(b => {
        const pos = VehicleSimulator.getPosition(b.id);
        const prog = pos?.progress ? Math.round(pos.progress * 100) : 0;
        return `
        <div class="card" style="margin-bottom:14px;border-left:4px solid #06C167;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <div>
                    <h3 style="margin:0;font-size:16px;">Trip #${b.id.toString().slice(-6).toUpperCase()}</h3>
                    <div style="font-size:13px;color:#545454;margin-top:2px;">${b.pickupLocation} → ${b.deliveryLocation}</div>
                </div>
                <span class="status-badge status-${b.status}">${formatStatus(b.status)}</span>
            </div>
            <div style="font-size:14px;margin-bottom:12px;">
                🚛 <strong>${b.driverName}</strong> &nbsp;|&nbsp; ${b.truckNumber}
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12px;color:#888;margin-bottom:4px;">
                <span>${b.status === 'driver_coming' ? 'Heading to pickup' : 'En route to factory'}</span>
                <strong>${prog}%</strong>
            </div>
            <div style="background:#E2E2E2;height:10px;border-radius:5px;overflow:hidden;">
                <div style="width:${prog}%;height:100%;background:${b.status === 'driver_coming' ? '#f59e0b' : '#06C167'};transition:width 1s;border-radius:5px;"></div>
            </div>
        </div>`;
    }).join('');
}

// ─── Book Transport ───────────────────────────────────────────────────────────
document.getElementById('bookingForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const pickupLocation = document.getElementById('pickupLocation').value;
    const deliveryLocation = document.getElementById('deliveryLocation').value;
    const tonnes = parseFloat(document.getElementById('tonnes').value);

    if (!pickupLocation || !deliveryLocation) {
        Notifications.show('Please select both locations.', 'error'); return;
    }
    if (pickupLocation === deliveryLocation) {
        Notifications.show('Pickup and delivery must be different!', 'error'); return;
    }
    if (!tonnes || tonnes <= 0) {
        Notifications.show('Please enter a valid amount of tonnes.', 'error'); return;
    }

    const pricing = Storage.get(Storage.KEYS.PRICING) || PRICING_CONFIG;
    const pickupCoords = KENYAN_LOCATIONS[pickupLocation];
    const deliveryCoords = KENYAN_LOCATIONS[deliveryLocation];
    const distance = calcDist(pickupCoords, deliveryCoords);
    const price = Math.round(tonnes * pricing.pricePerTonne + distance * pricing.pricePerKm);

    const booking = {
        id: 'BK-' + Date.now(),
        farmerId: currentUser.id,
        farmerName: currentUser.name,
        farmerPhone: currentUser.phone || '',
        pickupLocation, pickupCoords,
        deliveryLocation, deliveryCoords,
        tonnes, distance: parseFloat(distance.toFixed(1)),
        price, status: 'finding_driver',
        createdAt: new Date().toISOString(),
        driverId: null, driverName: null, truckNumber: null
    };

    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    allBookings.push(booking);
    Storage.save(Storage.KEYS.ALL_BOOKINGS, allBookings);

    Notifications.show('🌾 Transport requested! Waiting for a driver to accept...', 'success');
    this.reset();
    document.getElementById('calculatedPrice').textContent = 'KES 0';
    document.getElementById('distance').value = '';
    showSection('bookings');
});

// ─── Simulation callbacks (called by driver-dashboard) ───────────────────────
// When a driver accepts and simulation starts, the position is saved by VehicleSimulator
// Farmer dashboard just reads positions from localStorage every 2 seconds

// ─── Polling: pick up simulation from localStorage ────────────────────────────
function resumeMyBookingSimulations() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const mine = allBookings.filter(b =>
        b.farmerId === currentUser.id &&
        ['driver_coming', 'delivering'].includes(b.status)
    );
    mine.forEach(b => {
        // Only resume if not already running locally
        if (!VehicleSimulator.activeSimulations[b.id]) {
            const state = VehicleSimulator.getSimulationState(b.id);
            if (state && state.active) {
                VehicleSimulator.startSimulation(
                    b.id, state.startPos, state.destPos,
                    () => { updateVehicleMarkers(); loadBookings(); renderTracking(); },
                    (id) => { handleSimCompleteOnFarmer(id); },
                    state.duration
                );
            }
        }
    });
}

function handleSimCompleteOnFarmer(bookingId) {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const booking = allBookings.find(b => b.id === bookingId);
    if (!booking) return;
    // If driver_coming phase just ended → delivering phase will be started by driver-dashboard
    // Farmer just re-reads status from localStorage
    loadBookings(); renderTracking(); updateVehicleMarkers();
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
    initMap();
    populateLocations();
    loadBookings();
    showSection('bookings');
    resumeMyBookingSimulations();

    // Poll localStorage every 2 seconds for real-time updates
    setInterval(() => {
        resumeMyBookingSimulations();
        updateVehicleMarkers();
        loadBookings();
        renderTracking();
    }, 2000);
});

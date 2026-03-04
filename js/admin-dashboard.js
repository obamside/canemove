Auth.requireRole('admin');
const currentUser = Auth.getCurrentUser();

const navItems = document.querySelectorAll('.nav-item');
const views = {
    'dashboard': document.getElementById('dashboardView'),
    'trips': document.getElementById('tripsView'),
    'bookings': document.getElementById('bookingsView'),
    'users': document.getElementById('usersView'),
    'drivers': document.getElementById('driversView'),
    'pricing': document.getElementById('pricingView')
};


navItems.forEach(item => {
    item.addEventListener('click', function () {
        navItems.forEach(nav => nav.classList.remove('active'));
        this.classList.add('active');

        const viewName = this.getAttribute('data-view');
        Object.keys(views).forEach(key => {
            views[key].style.display = key === viewName ? 'block' : 'none';
        });

        if (viewName === 'dashboard') loadDashboard();
        else if (viewName === 'trips') loadTripsAndRequests();
        else if (viewName === 'bookings') loadBookings();
        else if (viewName === 'users') loadUsers();
        else if (viewName === 'drivers') loadDrivers();
        else if (viewName === 'pricing') loadPricing();

    });
});

let statusChartInstance = null;
let revenueChartInstance = null;

function loadDashboard() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];

    const totalBookings = allBookings.length;
    const completedBookings = allBookings.filter(b => b.status === 'delivered');
    const totalRevenue = completedBookings.reduce((sum, b) => sum + b.price, 0);
    const drivers = allUsers.filter(u => u.role === 'driver');
    const activeDrivers = drivers.filter(d => d.status === 'approved').length;
    const farmers = allUsers.filter(u => u.role === 'farmer').length;

    document.getElementById('totalBookings').textContent = totalBookings;
    document.getElementById('totalRevenue').textContent = 'KES ' + totalRevenue.toLocaleString();
    document.getElementById('activeDrivers').textContent = activeDrivers;
    document.getElementById('totalFarmers').textContent = farmers;

    const statusCounts = {
        'pending': 0, 'driver_assigned': 0, 'driver_coming': 0,
        'picked_up': 0, 'delivering': 0, 'delivered': 0, 'cancelled': 0
    };

    allBookings.forEach(b => { statusCounts[b.status] = (statusCounts[b.status] || 0) + 1; });

    if (statusChartInstance) { statusChartInstance.destroy(); statusChartInstance = null; }
    if (revenueChartInstance) { revenueChartInstance.destroy(); revenueChartInstance = null; }

    statusChartInstance = new Chart(document.getElementById('statusChart'), {
        type: 'doughnut',
        data: {
            labels: ['Pending', 'Assigned', 'Coming', 'Picked Up', 'Delivering', 'Delivered', 'Cancelled'],
            datasets: [{ data: Object.values(statusCounts), backgroundColor: ['#f59e0b', '#3b82f6', '#3b82f6', '#10b981', '#10b981', '#059669', '#ef4444'] }]
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
    });

    revenueChartInstance = new Chart(document.getElementById('revenueChart'), {
        type: 'line',
        data: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            datasets: [{ label: 'Revenue (KES)', data: [15000, 22000, 18500, totalRevenue], borderColor: '#2d7a3e', backgroundColor: 'rgba(45,122,62,0.1)', tension: 0.4, fill: true }]
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
}

function loadTripsAndRequests() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];

    const statusMeta = {
        finding_driver: { label: 'Finding Driver', icon: '\ud83d\udfe1', color: '#f59e0b' },
        driver_coming: { label: 'Driver En Route', icon: '\ud83d\udd35', color: '#3b82f6' },
        delivering: { label: 'In Transit', icon: '\ud83d\udfe2', color: '#10b981' },
        delivered: { label: 'Delivered', icon: '\u2705', color: '#059669' },
        cancelled: { label: 'Cancelled', icon: '\u274c', color: '#ef4444' }
    };

    // ── Mini stats row ───────────────────────────────────────────────────────
    const counts = {};
    Object.keys(statusMeta).forEach(k => counts[k] = 0);
    allBookings.forEach(b => { if (counts[b.status] !== undefined) counts[b.status]++; });
    const statsRow = document.getElementById('tripStatsRow');
    if (statsRow) {
        statsRow.innerHTML = Object.entries(statusMeta).map(([k, m]) => `
            <div style="background:white;padding:14px 12px;border-radius:12px;text-align:center;
                        box-shadow:0 1px 4px rgba(0,0,0,0.08);border-top:3px solid ${m.color};">
                <div style="font-size:22px;">${m.icon}</div>
                <div style="font-size:26px;font-weight:800;color:${m.color};">${counts[k]}</div>
                <div style="font-size:11px;color:#666;margin-top:2px;">${m.label}</div>
            </div>`).join('');
    }

    // ── Filters ──────────────────────────────────────────────────────────────
    const searchVal = (document.getElementById('tripSearch')?.value || '').toLowerCase();
    const statusVal = document.getElementById('tripStatusFilter')?.value || '';
    const sortVal = document.getElementById('tripSortFilter')?.value || 'newest';

    let filtered = allBookings.filter(b => {
        if (statusVal && b.status !== statusVal) return false;
        if (searchVal) {
            const hay = [
                b.farmerName, b.driverName, b.pickupLocation,
                b.deliveryLocation, b.id
            ].join(' ').toLowerCase();
            if (!hay.includes(searchVal)) return false;
        }
        return true;
    });

    if (sortVal === 'newest') filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sortVal === 'oldest') filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (sortVal === 'price_high') filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (sortVal === 'price_low') filtered.sort((a, b) => (a.price || 0) - (b.price || 0));

    // ── Cards ─────────────────────────────────────────────────────────────────
    const list = document.getElementById('tripsList');
    if (!list) return;

    if (filtered.length === 0) {
        list.innerHTML = `<div class="card" style="text-align:center;padding:40px;">
            <div style="font-size:48px;margin-bottom:12px;">\ud83d\udd0d</div>
            <p style="color:#888;">No trips match your current filters.</p>
        </div>`;
        return;
    }

    list.innerHTML = filtered.map(b => {
        const m = statusMeta[b.status] || { label: b.status, icon: '\u2022', color: '#888' };
        const isActive = ['driver_coming', 'delivering'].includes(b.status);
        const isPending = b.status === 'finding_driver';
        const prog = isActive ? (b._progress != null ? Math.round(b._progress * 100) : '…') : null;

        const progressBar = isActive ? `
            <div style="margin-top:12px;">
                <div style="display:flex;justify-content:space-between;font-size:11px;color:#888;margin-bottom:4px;">
                    <span>${b.status === 'driver_coming' ? '\ud83d\udfe1 Driver heading to pickup' : '\ud83d\udfe2 Delivering sugarcane'}</span>
                    <span>${typeof prog === 'number' ? prog + '%' : prog}</span>
                </div>
                <div style="background:#eee;height:8px;border-radius:4px;overflow:hidden;">
                    <div style="width:${typeof prog === 'number' ? prog : 0}%;height:100%;
                        background:${b.status === 'driver_coming' ? '#f59e0b' : '#06C167'};
                        border-radius:4px;transition:width 1s;"></div>
                </div>
            </div>` : '';

        const timestamps = [];
        if (b.createdAt) timestamps.push('\ud83d\udcc5 Created: ' + new Date(b.createdAt).toLocaleString());
        if (b.acceptedAt) timestamps.push('\u2705 Accepted: ' + new Date(b.acceptedAt).toLocaleString());
        if (b.pickedUpAt) timestamps.push('\ud83d\udce6 Picked up: ' + new Date(b.pickedUpAt).toLocaleString());
        if (b.completedAt) timestamps.push('\ud83c\udfc1 Completed: ' + new Date(b.completedAt).toLocaleString());

        return `
        <div class="card" style="margin-bottom:16px;
            border-left:4px solid ${m.color};
            ${isActive ? 'box-shadow:0 2px 12px rgba(6,193,103,0.12);' : ''}
            ${isPending ? 'box-shadow:0 2px 12px rgba(245,158,11,0.14);' : ''}">

            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                <div>
                    <div style="font-size:12px;font-weight:700;color:#888;margin-bottom:4px;">TRIP #${b.id.toString().slice(-6).toUpperCase()}</div>
                    <div style="font-size:17px;font-weight:700;">
                        \ud83d\udccd ${b.pickupLocation}
                        <span style="color:#aaa;font-weight:400;"> \u2192 </span>
                        \ud83c\udfed ${b.deliveryLocation}
                    </div>
                </div>
                <span style="background:${m.color};color:white;padding:5px 14px;border-radius:20px;
                    font-size:12px;font-weight:700;white-space:nowrap;">${m.icon} ${m.label}</span>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px 16px;
                font-size:13px;color:#555;margin-bottom:10px;">
                <span>\ud83d\udc68\u200d\ud83c\udf3e <strong>Farmer:</strong> ${b.farmerName || 'N/A'}</span>
                <span>\ud83d\udcde ${b.farmerPhone || 'N/A'}</span>
                <span>\ud83d\ude9b <strong>Driver:</strong> ${b.driverName || '<em style="color:#aaa;">Unassigned</em>'}</span>
                <span>\ud83d\ude9b Truck: ${b.truckNumber || 'N/A'}</span>
                <span>\u2696\ufe0f ${b.tonnes || b.weight || 'N/A'} tonnes</span>
                <span>\ud83d\udccf ${b.distance || 'N/A'} km</span>
                <span style="font-weight:700;color:#2d7a3e;font-size:14px;">\ud83d\udcb0 KES ${(b.price || 0).toLocaleString()}</span>
            </div>

            <div style="font-size:11px;color:#aaa;line-height:1.8;">${timestamps.join(' &nbsp;|&nbsp; ')}</div>

            ${progressBar}
        </div>`;
    }).join('');

    // Wire live search & filter without full reload latency
    const searchEl = document.getElementById('tripSearch');
    const statusEl = document.getElementById('tripStatusFilter');
    const sortEl = document.getElementById('tripSortFilter');
    if (searchEl && !searchEl._wired) {
        searchEl._wired = true;
        searchEl.addEventListener('input', loadTripsAndRequests);
        statusEl.addEventListener('change', loadTripsAndRequests);
        sortEl.addEventListener('change', loadTripsAndRequests);
    }
}


function loadBookings() {
    const allBookings = Storage.get(Storage.KEYS.ALL_BOOKINGS) || [];
    allBookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const bookingsList = document.getElementById('bookingsList');

    if (allBookings.length === 0) {
        bookingsList.innerHTML = '<div class="card"><p style="text-align:center;color:#666;">No bookings yet.</p></div>';
        return;
    }

    bookingsList.innerHTML = allBookings.map(booking => `
        <div class="card" style="margin-bottom:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <h3 style="margin:0;">Booking #${booking.id.substr(-6)}</h3>
                <span class="status-badge status-${booking.status}">${formatStatus(booking.status)}</span>
            </div>
            <p><strong>Farmer:</strong> ${booking.farmerName} (${booking.farmerPhone || 'N/A'})</p>
            <p><strong>Driver:</strong> ${booking.driverName || 'Not assigned'}</p>
            <p><strong>Route:</strong> ${booking.pickupLocation} → ${booking.deliveryLocation}</p>
            <p><strong>Load:</strong> ${booking.tonnes || booking.weight || 'N/A'} tonnes | ${booking.distance || 'N/A'} km</p>
            <p><strong>Price:</strong> KES ${(booking.price || 0).toLocaleString()}</p>
            <p><strong>Created:</strong> ${new Date(booking.createdAt).toLocaleString()}</p>
        </div>
    `).join('');
}

function loadUsers() {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const usersByRole = {
        'farmer': allUsers.filter(u => u.role === 'farmer'),
        'driver': allUsers.filter(u => u.role === 'driver'),
        'company': allUsers.filter(u => u.role === 'company'),
        'admin': allUsers.filter(u => u.role === 'admin')
    };

    document.getElementById('usersList').innerHTML = `
        <div class="card"><h3>👨‍🌾 Farmers (${usersByRole.farmer.length})</h3>
            ${usersByRole.farmer.map(u => `<p>${u.name} — ${u.email} — ${u.phone || 'N/A'}</p>`).join('') || '<p style="color:#888;">No farmers yet.</p>'}
        </div>
        <div class="card"><h3>🚛 Drivers (${usersByRole.driver.length})</h3>
            ${usersByRole.driver.map(u => `<p>${u.name} — ${u.email} — Truck: ${u.truckNumber || 'N/A'} — <span class="status-badge status-${u.status}">${u.status}</span></p>`).join('') || '<p style="color:#888;">No drivers yet.</p>'}
        </div>
        <div class="card"><h3>🏢 Companies (${usersByRole.company.length})</h3>
            ${usersByRole.company.map(u => `<p>${u.name} — ${u.email} — ${u.location || 'N/A'}</p>`).join('') || '<p style="color:#888;">No companies yet.</p>'}
        </div>
    `;
}

function loadDrivers() {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const drivers = allUsers.filter(u => u.role === 'driver');
    const driversList = document.getElementById('driversList');

    if (drivers.length === 0) {
        driversList.innerHTML = '<div class="card"><p style="text-align:center;color:#666;">No drivers in system.</p></div>';
        return;
    }

    driversList.innerHTML = drivers.map(driver => `
        <div class="card" style="margin-bottom:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <h3 style="margin:0;">${driver.name}</h3>
                <span class="status-badge status-${driver.status}">${driver.status}</span>
            </div>
            <p><strong>Email:</strong> ${driver.email}</p>
            <p><strong>Phone:</strong> ${driver.phone || 'N/A'}</p>
            <p><strong>Truck:</strong> ${driver.truckNumber || 'N/A'} ${driver.truckCapacity ? '(' + driver.truckCapacity + 'T)' : ''}</p>
            <p><strong>Earnings:</strong> KES ${(driver.earnings || 0).toLocaleString()}</p>
            <div style="margin-top:12px;display:flex;gap:12px;">
                ${driver.status === 'pending' ? `<button class="btn btn-success" onclick="approveDriver('${driver.id}')">✅ Approve</button>` : ''}
                ${driver.status === 'approved' ? `<button class="btn btn-danger" onclick="blockDriver('${driver.id}')">❌ Block</button>` : ''}
                ${driver.status === 'blocked' ? `<button class="btn btn-success" onclick="approveDriver('${driver.id}')">✅ Unblock</button>` : ''}
            </div>
        </div>
    `).join('');
}

function approveDriver(driverId) {
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const driver = allUsers.find(u => u.id === driverId);
    if (driver) {
        driver.status = 'approved';
        Storage.save(Storage.KEYS.ALL_USERS, allUsers);
        loadDrivers();
    }
}

function blockDriver(driverId) {
    if (!confirm('Block this driver?')) return;
    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const driver = allUsers.find(u => u.id === driverId);
    if (driver) {
        driver.status = 'blocked';
        Storage.save(Storage.KEYS.ALL_USERS, allUsers);
        loadDrivers();
    }
}

function formatStatus(status) {
    const statusMap = { 'pending': 'Pending', 'finding_driver': 'Finding Driver', 'driver_coming': 'Driver En Route', 'delivering': 'In Transit', 'delivered': 'Delivered', 'cancelled': 'Cancelled' };
    return statusMap[status] || status;
}

function loadPricing() {
    const pricing = Storage.get(Storage.KEYS.PRICING) || PRICING_CONFIG;
    document.getElementById('pricePerTonne').value = pricing.pricePerTonne;
    document.getElementById('pricePerKm').value = pricing.pricePerKm;
}

document.getElementById('pricingForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const newPricing = {
        pricePerTonne: parseFloat(document.getElementById('pricePerTonne').value),
        pricePerKm: parseFloat(document.getElementById('pricePerKm').value)
    };
    Storage.save(Storage.KEYS.PRICING, newPricing);
    alert('✅ Pricing updated successfully!');
});

loadDashboard();

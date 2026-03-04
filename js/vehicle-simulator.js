const VehicleSimulator = {
    activeSimulations: {},

    // ─── Fetch real road route from OSRM (free, no API key) ──────────────────
    async fetchRoute(from, to) {
        const url = `https://router.project-osrm.org/route/v1/driving/` +
            `${from.lng},${from.lat};${to.lng},${to.lat}` +
            `?overview=full&geometries=geojson&steps=false`;
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('OSRM response not ok');
            const data = await res.json();
            if (data.code !== 'Ok' || !data.routes || !data.routes[0]) throw new Error('No route found');
            // GeoJSON coords are [lng, lat] — flip to {lat, lng}
            const coords = data.routes[0].geometry.coordinates.map(c => ({ lat: c[1], lng: c[0] }));
            const distanceM = data.routes[0].distance;   // metres
            const durationS = data.routes[0].duration;   // seconds (free-flow driving time)
            return { coords, distanceM, durationS };
        } catch (err) {
            console.warn('OSRM routing failed, falling back to straight line:', err.message);
            // Fallback: interpolate 20 points in a straight line
            const coords = [];
            for (let i = 0; i <= 20; i++) {
                const t = i / 20;
                coords.push({
                    lat: from.lat + (to.lat - from.lat) * t,
                    lng: from.lng + (to.lng - from.lng) * t
                });
            }
            return { coords, distanceM: null, durationS: null };
        }
    },

    // ─── Start a simulation along REAL road waypoints ─────────────────────────
    // duration: total animation time in ms (visual speed — independent of real drive time)
    async startSimulation(bookingId, from, to, onUpdate, onComplete, duration = 55000) {
        this.stopSimulation(bookingId);

        console.log(`🛣️  Fetching road route for ${bookingId}...`);
        const route = await this.fetchRoute(from, to);
        const waypoints = route.coords;   // array of {lat, lng}
        const totalPoints = waypoints.length;

        // Store route in localStorage so other dashboards can draw the polyline
        this.saveRoute(bookingId, waypoints);

        // Decide start time — reuse if resuming
        const existingState = this.getSimulationState(bookingId);
        let startTime;
        if (existingState && existingState.active && existingState.startTime) {
            startTime = existingState.startTime;
            console.log(`🔄 Resuming road simulation for ${bookingId}`);
        } else {
            startTime = Date.now();
            console.log(`🚀 Starting road simulation for ${bookingId} (${totalPoints} waypoints)`);
        }

        this.saveSimulationState(bookingId, {
            startTime, duration,
            startPos: from, destPos: to,
            active: true
        });

        const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Find which segment of the route we're on
            const floatIdx = progress * (totalPoints - 1);
            const idxA = Math.min(Math.floor(floatIdx), totalPoints - 2);
            const idxB = idxA + 1;
            const frac = floatIdx - idxA;

            const ptA = waypoints[idxA];
            const ptB = waypoints[idxB];

            // Interpolate between two waypoints for smooth sub-segment movement
            const lat = ptA.lat + (ptB.lat - ptA.lat) * frac;
            const lng = ptA.lng + (ptB.lng - ptA.lng) * frac;

            // Bearing from current segment direction
            const bearing = this.calculateBearing(ptA.lat, ptA.lng, ptB.lat, ptB.lng);

            const pos = { lat, lng, bearing, progress };
            this.savePosition(bookingId, pos, to);
            if (onUpdate) onUpdate(pos, progress);

            if (progress >= 1) {
                this.saveSimulationState(bookingId, { active: false });
                clearInterval(interval);
                delete this.activeSimulations[bookingId];
                if (onComplete) onComplete(bookingId);
            }
        }, 200);

        this.activeSimulations[bookingId] = interval;
    },

    // ─── Resume simulations on page reload ────────────────────────────────────
    resumeSimulations(bookings, onUpdate, onComplete) {
        bookings.forEach(booking => {
            if (this.activeSimulations[booking.id]) return;
            if (!['driver_coming', 'delivering'].includes(booking.status)) return;

            const state = this.getSimulationState(booking.id);
            if (!state || !state.active) return;

            const elapsed = Date.now() - state.startTime;
            if (elapsed >= state.duration) {
                this.saveSimulationState(booking.id, { active: false });
                return;
            }

            // Resume using saved start/dest
            const dest = state.destPos;
            const start = state.startPos;
            if (!dest || !start) return;

            this.startSimulation(
                booking.id, start, dest,
                onUpdate, onComplete, state.duration
            );
        });
    },

    stopSimulation(bookingId) {
        if (this.activeSimulations[bookingId]) {
            clearInterval(this.activeSimulations[bookingId]);
            delete this.activeSimulations[bookingId];
        }
    },

    // ─── Position storage (includes progress) ─────────────────────────────────
    savePosition(bookingId, position, destination = null) {
        const positions = JSON.parse(localStorage.getItem('vehicle_positions') || '{}');
        positions[bookingId] = {
            lat: position.lat,
            lng: position.lng,
            bearing: position.bearing || 0,
            progress: position.progress || 0,
            timestamp: Date.now(),
            destination: destination || (positions[bookingId]?.destination ?? null)
        };
        localStorage.setItem('vehicle_positions', JSON.stringify(positions));
    },

    getPosition(bookingId) {
        const positions = JSON.parse(localStorage.getItem('vehicle_positions') || '{}');
        return positions[bookingId] || null;
    },

    // ─── Route storage (so other dashboards can draw the polyline) ────────────
    saveRoute(bookingId, waypoints) {
        const routes = JSON.parse(localStorage.getItem('vehicle_routes') || '{}');
        routes[bookingId] = waypoints;
        localStorage.setItem('vehicle_routes', JSON.stringify(routes));
    },

    getRoute(bookingId) {
        const routes = JSON.parse(localStorage.getItem('vehicle_routes') || '{}');
        return routes[bookingId] || null;
    },

    // ─── Simulation state ─────────────────────────────────────────────────────
    saveSimulationState(bookingId, state) {
        const states = JSON.parse(localStorage.getItem('vehicle_sim_states') || '{}');
        states[bookingId] = { ...states[bookingId], ...state, timestamp: Date.now() };
        localStorage.setItem('vehicle_sim_states', JSON.stringify(states));
    },

    getSimulationState(bookingId) {
        const states = JSON.parse(localStorage.getItem('vehicle_sim_states') || '{}');
        return states[bookingId] || null;
    },

    // ─── Helpers ──────────────────────────────────────────────────────────────
    calculateBearing(lat1, lng1, lat2, lng2) {
        const toR = d => d * Math.PI / 180;
        const y = Math.sin(toR(lng2 - lng1)) * Math.cos(toR(lat2));
        const x = Math.cos(toR(lat1)) * Math.sin(toR(lat2)) -
            Math.sin(toR(lat1)) * Math.cos(toR(lat2)) * Math.cos(toR(lng2 - lng1));
        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    },

    getDistanceRemaining(a, b) {
        const R = 6371, toR = d => d * Math.PI / 180;
        const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
        const x = Math.sin(dLat / 2) ** 2 +
            Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
    }
};

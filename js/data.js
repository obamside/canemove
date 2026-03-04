const SAMPLE_DATA = {
    farmers: [
        {
            id: 'farmer1',
            name: 'John Kamau',
            email: 'farmer@test.com',
            password: 'password',
            phone: '+254712345678',
            role: 'farmer',
            location: 'Mumias, Kakamega'
        },
        {
            id: 'farmer2',
            name: 'Mary Wanjiku',
            email: 'mary@farmer.com',
            password: 'password',
            phone: '+254723456789',
            role: 'farmer',
            location: 'Kibos, Kisumu'
        },
        {
            id: 'farmer3',
            name: 'Peter Ochieng',
            email: 'peter@farmer.com',
            password: 'password',
            phone: '+254734567890',
            role: 'farmer',
            location: 'Chemelil, Kisumu'
        }
    ],

    drivers: [
        {
            id: 'driver1',
            name: 'James Mwangi',
            email: 'driver@test.com',
            password: 'password',
            phone: '+254745678901',
            role: 'driver',
            truckNumber: 'KBZ 456X',
            truckCapacity: 10,
            companyId: 'company1',
            status: 'approved',
            earnings: 15500
        },
        {
            id: 'driver2',
            name: 'David Otieno',
            email: 'david@driver.com',
            password: 'password',
            phone: '+254756789012',
            role: 'driver',
            truckNumber: 'KCA 789Y',
            truckCapacity: 15,
            companyId: 'company1',
            status: 'approved',
            earnings: 22000
        },
        {
            id: 'driver3',
            name: 'Samuel Kipchoge',
            email: 'samuel@driver.com',
            password: 'password',
            phone: '+254767890123',
            role: 'driver',
            truckNumber: 'KAA 123Z',
            truckCapacity: 12,
            companyId: 'company2',
            status: 'approved',
            earnings: 18500
        },
        {
            id: 'driver4',
            name: 'Joseph Mutua',
            email: 'joseph@driver.com',
            password: 'password',
            phone: '+254778901234',
            role: 'driver',
            truckNumber: 'KBX 555W',
            truckCapacity: 8,
            companyId: 'company2',
            status: 'pending',
            earnings: 0
        }
    ],

    companies: [
        {
            id: 'company1',
            name: 'Western Transport Ltd',
            email: 'company@test.com',
            password: 'password',
            phone: '+254789012345',
            role: 'company',
            location: 'Kakamega',
            totalEarnings: 37500
        },
        {
            id: 'company2',
            name: 'Nyanza Logistics',
            email: 'nyanza@company.com',
            password: 'password',
            phone: '+254790123456',
            role: 'company',
            location: 'Kisumu',
            totalEarnings: 18500
        }
    ],

    admins: [
        {
            id: 'admin1',
            name: 'Admin User',
            email: 'admin@test.com',
            password: 'password',
            role: 'admin'
        }
    ]
};

const KENYAN_LOCATIONS = {
    'Mumias, Kakamega': { lat: 0.3347, lng: 34.4877 },
    'Kibos, Kisumu': { lat: -0.0236, lng: 34.7173 },
    'Chemelil, Kisumu': { lat: -0.1076, lng: 35.1342 },
    'Nzoia, Bungoma': { lat: 0.6508, lng: 34.7391 },
    'Muhoroni, Kisumu': { lat: -0.1568, lng: 35.1934 },
    'Awendo, Migori': { lat: -0.9833, lng: 34.4500 },
    'Mumias Sugar Factory': { lat: 0.3347, lng: 34.4877 },
    'Nzoia Sugar Factory': { lat: 0.6508, lng: 34.7391 },
    'Chemelil Sugar Factory': { lat: -0.1076, lng: 35.1342 },
    'Sony Sugar Factory': { lat: -0.9833, lng: 34.4500 },
    'Muhoroni Sugar Factory': { lat: -0.1568, lng: 35.1934 }
};

const SAMPLE_BOOKINGS = [
    {
        id: 'booking1',
        farmerId: 'farmer1',
        farmerName: 'John Kamau',
        farmerPhone: '+254712345678',
        driverId: 'driver1',
        driverName: 'James Mwangi',
        driverPhone: '+254745678901',
        truckNumber: 'KBZ 456X',
        pickupLocation: 'Mumias, Kakamega',
        pickupCoords: { lat: 0.3347, lng: 34.4877 },
        deliveryLocation: 'Mumias Sugar Factory',
        deliveryCoords: { lat: 0.3347, lng: 34.4877 },
        tonnes: 8,
        distance: 2,
        price: 3500,
        status: 'delivered',
        createdAt: '2026-02-01T08:00:00',
        completedAt: '2026-02-01T10:30:00'
    },
    {
        id: 'booking2',
        farmerId: 'farmer2',
        farmerName: 'Mary Wanjiku',
        farmerPhone: '+254723456789',
        driverId: 'driver2',
        driverName: 'David Otieno',
        driverPhone: '+254756789012',
        truckNumber: 'KCA 789Y',
        pickupLocation: 'Kibos, Kisumu',
        pickupCoords: { lat: -0.0236, lng: 34.7173 },
        deliveryLocation: 'Chemelil Sugar Factory',
        deliveryCoords: { lat: -0.1076, lng: 35.1342 },
        tonnes: 12,
        distance: 45,
        price: 8200,
        status: 'delivering',
        createdAt: '2026-02-03T07:00:00',
        currentLocation: { lat: -0.0650, lng: 34.9260 }
    },
    {
        id: 'booking3',
        farmerId: 'farmer3',
        farmerName: 'Peter Ochieng',
        farmerPhone: '+254734567890',
        driverId: null,
        driverName: null,
        pickupLocation: 'Chemelil, Kisumu',
        pickupCoords: { lat: -0.1076, lng: 35.1342 },
        deliveryLocation: 'Muhoroni Sugar Factory',
        deliveryCoords: { lat: -0.1568, lng: 35.1934 },
        tonnes: 10,
        distance: 8,
        price: 4800,
        status: 'pending',
        createdAt: '2026-02-03T08:30:00'
    }
];

const PRICING_CONFIG = {
    pricePerTonne: 250,
    pricePerKm: 85
};

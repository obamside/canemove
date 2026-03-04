export const USER_ROLES = {
    FARMER: 'farmer',
    DRIVER: 'driver',
    COMPANY: 'company',
    ADMIN: 'admin'
};

export const ORDER_STATUS = {
    PENDING: 'pending',
    DRIVER_ASSIGNED: 'driver_assigned',
    DRIVER_COMING: 'driver_coming',
    PICKED_UP: 'picked_up',
    DELIVERING: 'delivering',
    DELIVERED: 'delivered',
    CANCELLED: 'cancelled'
};

export const STATUS_LABELS = {
    [ORDER_STATUS.PENDING]: 'Finding Driver...',
    [ORDER_STATUS.DRIVER_ASSIGNED]: 'Driver Assigned',
    [ORDER_STATUS.DRIVER_COMING]: 'Driver Coming',
    [ORDER_STATUS.PICKED_UP]: 'Picked Up',
    [ORDER_STATUS.DELIVERING]: 'Delivering',
    [ORDER_STATUS.DELIVERED]: 'Delivered ✓',
    [ORDER_STATUS.CANCELLED]: 'Cancelled'
};

export const STATUS_COLORS = {
    [ORDER_STATUS.PENDING]: '#f59e0b',
    [ORDER_STATUS.DRIVER_ASSIGNED]: '#3b82f6',
    [ORDER_STATUS.DRIVER_COMING]: '#3b82f6',
    [ORDER_STATUS.PICKED_UP]: '#10b981',
    [ORDER_STATUS.DELIVERING]: '#10b981',
    [ORDER_STATUS.DELIVERED]: '#059669',
    [ORDER_STATUS.CANCELLED]: '#ef4444'
};

export const STORAGE_KEYS = {
    CURRENT_USER: 'canemove_current_user',
    ALL_USERS: 'canemove_all_users',
    ALL_BOOKINGS: 'canemove_all_bookings',
    PRICING: 'canemove_pricing'
};

export const MAP_CONFIG = {
    DEFAULT_CENTER: [-0.0236, 34.7173],
    DEFAULT_ZOOM: 10,
    MAX_ZOOM: 18,
    MIN_ZOOM: 7
};

export const SIMULATION = {
    UPDATE_INTERVAL: 3000,
    STEPS_TO_COMPLETE: 20
};

export default {
    USER_ROLES,
    ORDER_STATUS,
    STATUS_LABELS,
    STATUS_COLORS,
    STORAGE_KEYS,
    MAP_CONFIG,
    SIMULATION
};

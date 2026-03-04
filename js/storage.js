const Storage = {
    KEYS: {
        CURRENT_USER: 'canemove_current_user',
        ALL_USERS: 'canemove_all_users',
        ALL_BOOKINGS: 'canemove_all_bookings',
        PRICING: 'canemove_pricing',
        TRACKING: 'canemove_tracking'
    },

    init() {
        if (!this.get(this.KEYS.ALL_USERS)) {
            const allUsers = [
                ...SAMPLE_DATA.farmers,
                ...SAMPLE_DATA.drivers,
                ...SAMPLE_DATA.companies,
                ...SAMPLE_DATA.admins
            ];
            this.save(this.KEYS.ALL_USERS, allUsers);
        }

        if (!this.get(this.KEYS.ALL_BOOKINGS)) {
            this.save(this.KEYS.ALL_BOOKINGS, SAMPLE_BOOKINGS);
        }

        if (!this.get(this.KEYS.PRICING)) {
            this.save(this.KEYS.PRICING, PRICING_CONFIG);
        }
    },

    save(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (error) {
            console.error('Error saving to localStorage:', error);
            return false;
        }
    },

    get(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('Error reading from localStorage:', error);
            return null;
        }
    },

    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error('Error removing from localStorage:', error);
            return false;
        }
    },

    clearAll() {
        Object.values(this.KEYS).forEach(key => {
            this.remove(key);
        });
    }
};

Storage.init();

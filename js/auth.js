const Auth = {
    login(email, password, role) {
        const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];

        const user = allUsers.find(u =>
            u.email === email &&
            u.password === password &&
            u.role === role
        );

        if (user) {
            const userWithoutPassword = { ...user };
            delete userWithoutPassword.password;

            Storage.save(Storage.KEYS.CURRENT_USER, userWithoutPassword);

            return {
                success: true,
                user: userWithoutPassword
            };
        } else {
            return {
                success: false,
                error: 'Invalid email, password, or role'
            };
        }
    },

    logout() {
        Storage.remove(Storage.KEYS.CURRENT_USER);
        window.location.href = 'index.html';
    },

    getCurrentUser() {
        return Storage.get(Storage.KEYS.CURRENT_USER);
    },

    isLoggedIn() {
        return this.getCurrentUser() !== null;
    },

    hasRole(role) {
        const user = this.getCurrentUser();
        return user && user.role === role;
    },

    requireAuth() {
        if (!this.isLoggedIn()) {
            window.location.href = 'index.html';
        }
    },

    requireRole(requiredRole) {
        if (!this.isLoggedIn()) {
            window.location.href = 'index.html';
            return;
        }

        if (!this.hasRole(requiredRole)) {
            alert('You do not have permission to access this page');
            this.logout();
        }
    }
};

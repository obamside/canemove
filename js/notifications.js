const Notifications = {
    show(message, type = 'success', duration = 4000) {
        const container = document.getElementById('notificationContainer') || document.body;

        const toast = document.createElement('div');
        toast.className = `notification-toast ${type}`;
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="font-size: 24px;">
                    ${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}
                </div>
                <div>
                    <div style="font-weight: 700; margin-bottom: 4px;">
                        ${type === 'success' ? 'Success!' : type === 'error' ? 'Error!' : 'Info'}
                    </div>
                    <div style="font-size: 14px; color: #545454;">
                        ${message}
                    </div>
                </div>
            </div>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },

    save(message, type, userId) {
        const notifications = JSON.parse(localStorage.getItem('notifications') || '[]');
        notifications.push({
            id: Date.now(),
            message,
            type,
            userId,
            timestamp: new Date().toISOString(),
            read: false
        });

        if (notifications.length > 50) {
            notifications.shift();
        }

        localStorage.setItem('notifications', JSON.stringify(notifications));
    },

    getUnread(userId) {
        const notifications = JSON.parse(localStorage.getItem('notifications') || '[]');
        return notifications.filter(n => n.userId === userId && !n.read);
    }
};

const style = document.createElement('style');
style.textContent = `
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

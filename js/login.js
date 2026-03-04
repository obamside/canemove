document.addEventListener('DOMContentLoaded', function () {
    const roleTabs = document.querySelectorAll('.role-tab');
    const loginForm = document.getElementById('loginForm');
    const errorMessage = document.getElementById('errorMessage');

    let selectedRole = 'farmer';

    roleTabs.forEach(tab => {
        tab.addEventListener('click', function () {
            roleTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            selectedRole = this.getAttribute('data-role');
            hideError();
        });
    });

    loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        if (!email || !password) {
            showError('Please fill in all fields');
            return;
        }

        const submitBtn = loginForm.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Signing in...';
        submitBtn.disabled = true;

        setTimeout(() => {
            const result = Auth.login(email, password, selectedRole);
            if (result.success) {
                redirectToDashboard(selectedRole);
            } else {
                showError(result.error);
                submitBtn.textContent = 'Sign In';
                submitBtn.disabled = false;
            }
        }, 400);
    });

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
    }

    function hideError() {
        errorMessage.style.display = 'none';
    }

    function redirectToDashboard(role) {
        const dashboards = {
            'farmer': 'farmer-dashboard.html',
            'driver': 'driver-dashboard.html',
            'company': 'company-dashboard.html',
            'admin': 'admin-dashboard.html'
        };
        window.location.href = dashboards[role];
    }

    // Clickable credential boxes
    document.querySelectorAll('.cred-item').forEach(item => {
        item.addEventListener('click', function () {
            const email = this.getAttribute('data-email');
            const role = this.getAttribute('data-role');
            document.getElementById('email').value = email;
            document.getElementById('password').value = 'password';
            const roleTab = document.querySelector(`[data-role="${role}"]`);
            if (roleTab) roleTab.click();
        });
    });
});


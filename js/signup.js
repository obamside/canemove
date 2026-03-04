const signupForm = document.getElementById('signupForm');
const roleTabs = document.querySelectorAll('.role-tab');
const companyField = document.getElementById('companyField');
const truckField = document.getElementById('truckField');
const errorMessage = document.getElementById('errorMessage');
const successMessage = document.getElementById('successMessage');

let selectedRole = 'farmer';

roleTabs.forEach(tab => {
    tab.addEventListener('click', function () {
        roleTabs.forEach(t => t.classList.remove('active'));
        this.classList.add('active');

        selectedRole = this.getAttribute('data-role');

        companyField.style.display = selectedRole === 'company' ? 'block' : 'none';
        truckField.style.display = selectedRole === 'driver' ? 'block' : 'none';

        document.getElementById('companyName').required = selectedRole === 'company';
    });
});

signupForm.addEventListener('submit', function (e) {
    e.preventDefault();

    errorMessage.style.display = 'none';
    successMessage.style.display = 'none';

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim().toLowerCase();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const companyName = document.getElementById('companyName').value.trim();
    const truckNumber = document.getElementById('truckNumber').value.trim();

    if (password !== confirmPassword) {
        showError('Passwords do not match!');
        return;
    }

    if (password.length < 6) {
        showError('Password must be at least 6 characters long!');
        return;
    }

    const allUsers = Storage.get(Storage.KEYS.ALL_USERS) || [];
    const existingUser = allUsers.find(u => u.email === email);

    if (existingUser) {
        showError('Email already registered! Please log in instead.');
        return;
    }

    const newUser = {
        id: 'user_' + Date.now(),
        name: name,
        email: email,
        phone: phone,
        password: password,
        role: selectedRole,
        createdAt: new Date().toISOString(),
        status: selectedRole === 'driver' ? 'pending' : 'approved'
    };

    if (selectedRole === 'company') {
        newUser.companyName = companyName;
        newUser.companyId = newUser.id;
    } else if (selectedRole === 'driver') {
        newUser.truckNumber = truckNumber || null;
        newUser.companyId = null;
    } else if (selectedRole === 'farmer') {
        newUser.farmerId = newUser.id;
    }

    allUsers.push(newUser);
    Storage.save(Storage.KEYS.ALL_USERS, allUsers);

    showSuccess('Account created successfully! Redirecting to login...');

    signupForm.reset();

    setTimeout(() => {
        window.location.href = 'index.html';
    }, 2000);
});

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.style.display = 'block';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

roleTabs.forEach(tab => {
    tab.addEventListener('dblclick', function () {
        const role = this.getAttribute('data-role');

        document.getElementById('name').value = `Test ${role.charAt(0).toUpperCase() + role.slice(1)}`;
        document.getElementById('email').value = `test${role}@example.com`;
        document.getElementById('phone').value = '+254 700 123 456';
        document.getElementById('password').value = 'password123';
        document.getElementById('confirmPassword').value = 'password123';

        if (role === 'company') {
            document.getElementById('companyName').value = 'Test Transport Co.';
        } else if (role === 'driver') {
            document.getElementById('truckNumber').value = 'KBZ-' + Math.floor(Math.random() * 1000) + 'X';
        }
    });
});

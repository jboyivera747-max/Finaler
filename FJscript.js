const DB_NAME = 'StudentRecordDB';
const DB_VERSION = 1;
const STORE_KEY = 'students';

let allStudents = [];
let sortOrder = { key: 'studentId', direction: 'asc' };
let filterTerm = '';

function notify(message, type = 'info') {
    const container = document.getElementById('toast-container');
    
    const classMap = {
        success: 'toast-success',
        error: 'toast-error',
        info: 'toast-info'
    };
    const iconMap = {
        success: '✓',
        error: '✕',
        info: 'i'
    };

    const toast = document.createElement('div');
    toast.className = `toast-item ${classMap[type] || classMap.info}`;
    toast.innerHTML = `<div class="toast-icon">${iconMap[type]}</div><div>${message}</div>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function clearAddForm() {
    document.getElementById('fullName').value = '';
    document.getElementById('studentId').value = '';
    document.getElementById('course').value = '';
    document.getElementById('yearLevel').value = '';
    document.getElementById('email').value = '';
    document.getElementById('form-error-message').classList.add('hidden');
}

function connectDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_KEY)) {
                db.createObjectStore(STORE_KEY, { keyPath: 'studentId' });
            }
        };

        request.onsuccess = (event) => {
            resolve(event.target.result);
        };

        request.onerror = (event) => {
            console.error("Database error:", event.target.error);
            notify('Database failed to open.', 'error');
            reject(event.target.error);
        };
    });
}

async function addStudent(student) {
    try {
        const db = await connectDB();
        const transaction = db.transaction(STORE_KEY, 'readwrite');
        const store = transaction.objectStore(STORE_KEY);

        await new Promise((resolve, reject) => {
            const request = store.add(student);
            request.onsuccess = resolve;
            request.onerror = (event) => reject(event.target.error);
        });

        await transaction.done;
        notify('New student record added!', 'success');
        clearAddForm();
        await loadStudents();
    } catch (error) {
        console.error("Error adding record:", error);
        if (error.name === 'ConstraintError') {
            notify('Student ID must be unique. This ID already exists.', 'error');
        } else {
            notify('Failed to add record.', 'error');
        }
    }
}

async function loadStudents() {
    try {
        const db = await connectDB();
        const transaction = db.transaction(STORE_KEY, 'readonly');
        const store = transaction.objectStore(STORE_KEY);

        const students = await new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = (event) => reject(event.target.error);
        });

        allStudents = students;
        updateDisplay();
        return students;
    } catch (error) {
        console.error("Error reading records:", error);
        notify('Failed to load records.', 'error');
        return [];
    }
}

async function saveChanges(student) {
    try {
        const db = await connectDB();
        const transaction = db.transaction(STORE_KEY, 'readwrite');
        const store = transaction.objectStore(STORE_KEY);

        await new Promise((resolve, reject) => {
            const request = store.put(student);
            request.onsuccess = resolve;
            request.onerror = (event) => reject(event.target.error);
        });

        await transaction.done;
        notify('Record updated successfully!', 'success');
        await loadStudents();
        closeEditModal();
    } catch (error) {
        console.error("Error updating record:", error);
        notify('Failed to update record.', 'error');
    }
}

async function removeStudent(studentId) {
    try {
        const db = await connectDB();
        const transaction = db.transaction(STORE_KEY, 'readwrite');
        const store = transaction.objectStore(STORE_KEY);

        await new Promise((resolve, reject) => {
            const request = store.delete(studentId);
            request.onsuccess = resolve;
            request.onerror = (event) => reject(event.target.error);
        });

        await transaction.done;
        notify(`Record for ID ${studentId} deleted.`, 'info');
        await loadStudents();
    } catch (error) {
        console.error("Error deleting record:", error);
        notify('Failed to delete record.', 'error');
    }
}

async function checkIdIsNew(studentId) {
    try {
        const db = await connectDB();
        const transaction = db.transaction(STORE_KEY, 'readonly');
        const store = transaction.objectStore(STORE_KEY);

        const student = await new Promise((resolve) => {
            const request = store.get(studentId);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null); 
        });
        return student === undefined;
    } catch (error) {
        console.error("Error checking ID uniqueness:", error);
        return false;
    }
}

function applySort(students) {
    const { key, direction } = sortOrder;
    if (!key) return students;

    return [...students].sort((a, b) => {
        let aVal = a[key];
        let bVal = b[key];

        if (typeof aVal === 'string') {
            aVal = aVal.toLowerCase();
            bVal = bVal.toLowerCase();
        }

        if (aVal < bVal) return direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return direction === 'asc' ? 1 : -1;
        return 0;
    });
}

function applyFilter(students) {
    const term = filterTerm.toLowerCase().trim();
    if (!term) return students;

    return students.filter(student =>
        student.studentId.toLowerCase().includes(term) ||
        student.course.toLowerCase().includes(term) ||
        student.yearLevel.toString().includes(term)
    );
}

function updateDisplay() {
    const listBody = document.getElementById('records-list');
    const noRecordsMessage = document.getElementById('no-records-message');
    listBody.innerHTML = '';

    let displayedStudents = allStudents;

    displayedStudents = applyFilter(displayedStudents);
    displayedStudents = applySort(displayedStudents);

    if (displayedStudents.length === 0) {
        noRecordsMessage.classList.remove('hidden');
        return;
    } else {
        noRecordsMessage.classList.add('hidden');
    }

    displayedStudents.forEach(student => {
        const row = document.createElement('tr');
        row.className = 'record-row';
        row.innerHTML = `
            <td class="table-cell" data-label="Full Name">${student.fullName}</td>
            <td class="table-cell" data-label="Student ID">${student.studentId}</td>
            <td class="table-cell" data-label="Course">${student.course}</td>
            <td class="table-cell" data-label="Year">${student.yearLevel}</td>
            <td class="table-cell" data-label="Email">${student.email}</td>
            <td class="table-cell table-actions-cell" data-label="Actions">
                <button onclick="openEditModal('${student.studentId}')" class="btn-edit">Edit</button>
                <button onclick="confirmDelete('${student.studentId}', '${student.fullName}')" class="btn-delete">Delete</button>
            </td>
        `;
        listBody.appendChild(row);
    });
}

document.getElementById('add-student-form').addEventListener('submit', async function(event) {
    event.preventDefault();
    const form = event.target;
    const errorElement = document.getElementById('form-error-message');
    errorElement.classList.add('hidden');

    const fullName = form.fullName.value.trim();
    const studentId = form.studentId.value.trim();
    const course = form.course.value.trim();
    const yearLevel = form.yearLevel.value.trim();
    const email = form.email.value.trim();

    if (!fullName || !studentId || !course || !yearLevel || !email) {
        errorElement.textContent = 'All fields must be filled out.';
        errorElement.classList.remove('hidden');
        return;
    }

    if (!isValidEmail(email)) {
        errorElement.textContent = 'Please enter a valid email address.';
        errorElement.classList.remove('hidden');
        return;
    }

    const unique = await checkIdIsNew(studentId);
    if (!unique) {
        errorElement.textContent = `Student ID ${studentId} already exists.`;
        errorElement.classList.remove('hidden');
        return;
    }

    const newStudent = {
        fullName,
        studentId,
        course,
        yearLevel: parseInt(yearLevel),
        email
    };

    await addStudent(newStudent);
});

function confirmDelete(studentId, fullName) {
    if (window.confirm(`Are you sure you want to delete the record for ${fullName} (ID: ${studentId})?`)) {
        removeStudent(studentId);
    }
}

function openEditModal(studentId) {
    const student = allStudents.find(s => s.studentId === studentId);
    if (!student) {
        notify('Record not found for editing.', 'error');
        return;
    }

    document.getElementById('edit-original-studentId').value = student.studentId;
    document.getElementById('edit-fullName').value = student.fullName;
    document.getElementById('edit-studentId').value = student.studentId;
    document.getElementById('edit-course').value = student.course;
    document.getElementById('edit-yearLevel').value = student.yearLevel.toString();
    document.getElementById('edit-email').value = student.email;
    document.getElementById('edit-form-error-message').classList.add('hidden');
    document.getElementById('edit-modal').classList.remove('hidden');
    document.getElementById('edit-modal').classList.add('flex');
}

function closeEditModal() {
    document.getElementById('edit-modal').classList.add('hidden');
    document.getElementById('edit-modal').classList.remove('flex');
}

async function handleEditFormSubmit(event) {
    event.preventDefault();
    const form = document.getElementById('edit-student-form');
    const errorElement = document.getElementById('edit-form-error-message');
    errorElement.classList.add('hidden');

    const originalStudentId = form['edit-original-studentId'].value;
    const fullName = form['edit-fullName'].value.trim();
    const studentId = form['edit-studentId'].value.trim();
    const course = form['edit-course'].value.trim();
    const yearLevel = form['edit-yearLevel'].value.trim();
    const email = form['edit-email'].value.trim();

    if (!fullName || !studentId || !course || !yearLevel || !email) {
        errorElement.textContent = 'All fields must be filled out.';
        errorElement.classList.remove('hidden');
        return;
    }

    if (!isValidEmail(email)) {
        errorElement.textContent = 'Please enter a valid email address.';
        errorElement.classList.remove('hidden');
        return;
    }

    const updatedStudent = {
        fullName,
        studentId: originalStudentId,
        course,
        yearLevel: parseInt(yearLevel),
        email
    };

    await saveChanges(updatedStudent);
}

document.getElementById('search-input').addEventListener('input', function(event) {
    filterTerm = event.target.value;
    updateDisplay();
});

document.getElementById('sort-select').addEventListener('change', function(event) {
    const [key, direction] = event.target.value.split('_');
    sortOrder = { key: key || 'studentId', direction: direction || 'asc' };
    updateDisplay();
});

document.querySelectorAll('.table-header').forEach(header => {
    header.addEventListener('click', function() {
        const key = this.getAttribute('data-sort-key');
        if (!key) return;

        let direction = 'asc';
        if (sortOrder.key === key) {
            direction = sortOrder.direction === 'asc' ? 'desc' : 'asc';
        }

        sortOrder = { key, direction };
        const selectValue = key + '_' + direction;
        document.getElementById('sort-select').value = selectValue;

        updateDisplay();
    });
});

window.onload = function() {
    loadStudents();
};
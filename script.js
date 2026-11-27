const taskInput = document.getElementById('new-task-input');
const deadlineInput = document.getElementById('task-deadline');
const addTaskButton = document.getElementById('add-task-button');
const taskList = document.getElementById('task-list');
const notifyBtn = document.getElementById('enable-notifications-btn');

// Load tasks and safely migrate any older text-only tasks
let rawTasks = JSON.parse(localStorage.getItem('bsTasks')) || [];
let tasks = rawTasks.map(item =>
    typeof item === 'string' ? { text: item, deadline: '', notifiedLevel: 0 } : item
);

function saveTasks() {
    localStorage.setItem('bsTasks', JSON.stringify(tasks));
}

// 1. Request Notification Permission
function updateNotifyButton() {
    if (!('Notification' in window)) {
        notifyBtn.textContent = 'Notifications Not Supported';
        notifyBtn.disabled = true;
    } else if (Notification.permission === 'granted') {
        notifyBtn.textContent = '🔔 Alerts Enabled';
        notifyBtn.classList.add('alerts-on');
    } else if (Notification.permission === 'denied') {
        notifyBtn.textContent = '🔕 Alerts Blocked in Browser';
    }
}

notifyBtn.addEventListener('click', () => {
    if ('Notification' in window) {
        Notification.requestPermission().then(permission => {
            updateNotifyButton();
            if (permission === 'granted') {
                new Notification('bsTasks Alerts Active!', {
                    body: 'You will be warned as your task deadlines get close.',
                    icon: 'icon-192.png'
                });
            }
        });
    }
});

// 2. Calculate Escalating Warning Level
function getUrgencyInfo(deadlineStr) {
    if (!deadlineStr) return { level: 0, className: '', label: '' };

    const now = new Date();
    const due = new Date(deadlineStr);
    const diffMs = due - now;
    const diffHours = diffMs / (1000 * 60 * 60);
    const formattedDate = due.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    if (diffMs <= 0) {
        return { level: 3, className: 'warn-overdue', label: `🚨 OVERDUE (${formattedDate})` };
    } else if (diffHours <= 1) {
        const minsLeft = Math.ceil(diffMs / (1000 * 60));
        return { level: 2, className: 'warn-urgent', label: `🔥 Due in ${minsLeft}m! (${formattedDate})` };
    } else if (diffHours <= 24) {
        const hrsLeft = Math.ceil(diffHours);
        return { level: 1, className: 'warn-soon', label: `⚠️ Due in ${hrsLeft}h (${formattedDate})` };
    } else {
        return { level: 0, className: 'warn-safe', label: `📅 Due: ${formattedDate}` };
    }
}

// 3. Send Notification When Warning Escalates
function checkAndNotify() {
    let changed = false;

    tasks.forEach(task => {
        if (!task.deadline) return;
        const urgency = getUrgencyInfo(task.deadline);

        // Notify once when entering Urgent (level 2) and once when Overdue (level 3)
        if (urgency.level >= 2 && urgency.level > (task.notifiedLevel || 0)) {
            if ('Notification' in window && Notification.permission === 'granted') {
                const title = urgency.level === 3 ? '🚨 Task Overdue!' : '🔥 Deadline Approaching!';
                new Notification(title, {
                    body: `${task.text} — ${urgency.label}`,
                    icon: 'icon-192.png'
                });
            }
            task.notifiedLevel = urgency.level;
            changed = true;
        }
    });

    if (changed) saveTasks();
    renderTasks();
}

// 4. Render Task List
function renderTasks() {
    taskList.innerHTML = '';

    tasks.forEach((task, index) => {
        const urgency = getUrgencyInfo(task.deadline);
        const listItem = document.createElement('li');
        if (urgency.className) listItem.classList.add(urgency.className);

        // Task text + Deadline badge
        const infoDiv = document.createElement('div');
        infoDiv.className = 'task-info';

        const textSpan = document.createElement('span');
        textSpan.textContent = task.text;
        infoDiv.appendChild(textSpan);

        if (urgency.label) {
            const badge = document.createElement('small');
            badge.className = 'deadline-badge';
            badge.textContent = urgency.label;
            infoDiv.appendChild(badge);
        }

        // Action buttons
        const buttonGroup = document.createElement('div');
        buttonGroup.className = 'task-actions';

        const editButton = document.createElement('button');
        editButton.textContent = 'Edit';
        editButton.className = 'edit-btn';
        editButton.addEventListener('click', () => {
            // Switch this row into inline edit mode
            infoDiv.innerHTML = '';
            buttonGroup.innerHTML = '';

            const editTextInput = document.createElement('input');
            editTextInput.type = 'text';
            editTextInput.value = task.text;

            const editDateInput = document.createElement('input');
            editDateInput.type = 'datetime-local';
            editDateInput.value = task.deadline || '';

            infoDiv.appendChild(editTextInput);
            infoDiv.appendChild(editDateInput);

            const saveButton = document.createElement('button');
            saveButton.textContent = 'Save';
            saveButton.className = 'save-btn';
            saveButton.addEventListener('click', () => {
                const newText = editTextInput.value.trim();
                if (newText !== '') {
                    // Reset notification state only if the deadline actually changed
                    if (tasks[index].deadline !== editDateInput.value) {
                        tasks[index].notifiedLevel = 0;
                    }
                    tasks[index].text = newText;
                    tasks[index].deadline = editDateInput.value;
                    saveTasks();
                    checkAndNotify();
                }
            });

            const cancelButton = document.createElement('button');
            cancelButton.textContent = 'Cancel';
            cancelButton.className = 'cancel-btn';
            cancelButton.addEventListener('click', renderTasks);

            buttonGroup.appendChild(saveButton);
            buttonGroup.appendChild(cancelButton);
            editTextInput.focus();
        });

        const deleteButton = document.createElement('button');
        deleteButton.textContent = 'Delete';
        deleteButton.className = 'delete-btn';
        deleteButton.addEventListener('click', () => {
            tasks.splice(index, 1);
            saveTasks();
            renderTasks();
        });

        buttonGroup.appendChild(editButton);
        buttonGroup.appendChild(deleteButton);

        listItem.appendChild(infoDiv);
        listItem.appendChild(buttonGroup);
        taskList.appendChild(listItem);
    });
}

function addTask() {
    const taskText = taskInput.value.trim();
    if (taskText === '') return;

    tasks.push({
        text: taskText,
        deadline: deadlineInput.value,
        notifiedLevel: 0
    });

    saveTasks();
    checkAndNotify();

    taskInput.value = '';
    deadlineInput.value = '';
    taskInput.focus();
}

// Initialize app and check deadlines every 30 seconds
updateNotifyButton();
checkAndNotify();
setInterval(checkAndNotify, 30000);

addTaskButton.addEventListener('click', addTask);
taskInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') addTask();
});

// ===== Constants =====
const STORAGE_KEYS = {
    SETTINGS: 'zaynTracker_settings',
    STREAK: 'zaynTracker_streak',
    TASKS: 'zaynTracker_tasks',
    TODAY: 'zaynTracker_today'
};

const DEFAULT_TASKS = [
    { id: 1, name: 'Study (1:30 hrs)', points: 12 },
    { id: 2, name: 'Sleep at 3 AM', points: 8 },
    { id: 3, name: 'Bath before sleep', points: 4 },
    { id: 4, name: 'Exercise/Running', points: 8 },
    { id: 5, name: 'Cracked Past Paper', points: 12 },
    { id: 6, name: 'Avoided Reels', points: 8 },
    { id: 7, name: 'Dinner/Breakfast on time', points: 8 },
    { id: 8, name: 'Vocabulary & Current Affairs (60 mins)', points: 8 },
    { id: 9, name: 'Avoided Distractions', points: 8 },
    { id: 10, name: 'Self Control', points: 8 },
    { id: 11, name: 'Water (12+ glasses)', points: 8 },
    { id: 12, name: 'Arrived office at time', points: 8 }
];

const MILESTONE_DAYS = [7, 15, 20];

// ===== State Management =====
let appState = {
    settings: { totalDays: 20 },
    streak: { currentDay: 1 },
    tasks: [...DEFAULT_TASKS],
    today: {
        dateKey: getTodayDateKey(),
        checkedTaskIds: [],
        todayScore: 0
    }
};

function getTodayDateKey() {
    const now = new Date();
    // Asia/Karachi timezone offset (UTC+5)
    const karachiOffset = 5 * 60;
    const localOffset = now.getTimezoneOffset();
    const karachiTime = new Date(now.getTime() + (karachiOffset + localOffset) * 60000);
    
    const year = karachiTime.getFullYear();
    const month = String(karachiTime.getMonth() + 1).padStart(2, '0');
    const day = String(karachiTime.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function loadState() {
    try {
        const settings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (settings) appState.settings = JSON.parse(settings);
        
        const streak = localStorage.getItem(STORAGE_KEYS.STREAK);
        if (streak) appState.streak = JSON.parse(streak);
        
        const tasks = localStorage.getItem(STORAGE_KEYS.TASKS);
        if (tasks) appState.tasks = JSON.parse(tasks);
        
        const today = localStorage.getItem(STORAGE_KEYS.TODAY);
        if (today) {
            appState.today = JSON.parse(today);
            
            // Auto-reset if new day
            if (appState.today.dateKey !== getTodayDateKey()) {
                resetDailyState(false);
            }
        }
    } catch (error) {
        console.error('Error loading state:', error);
        // Keep defaults on error
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(appState.settings));
        localStorage.setItem(STORAGE_KEYS.STREAK, JSON.stringify(appState.streak));
        localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(appState.tasks));
        localStorage.setItem(STORAGE_KEYS.TODAY, JSON.stringify(appState.today));
    } catch (error) {
        console.error('Error saving state:', error);
    }
}

function resetDailyState(clearDateKey = true) {
    appState.today.checkedTaskIds = [];
    appState.today.todayScore = 0;
    if (clearDateKey) {
        appState.today.dateKey = getTodayDateKey();
    }
    saveState();
    renderTasks();
    updateUI();
}

// ===== Rendering =====
function renderTasks() {
    const container = document.getElementById('tasksContainer');
    container.innerHTML = '';
    
    appState.tasks.forEach(task => {
        const isChecked = appState.today.checkedTaskIds.includes(task.id);
        
        const row = document.createElement('div');
        row.className = 'task-row';
        row.setAttribute('tabindex', '0');
        row.setAttribute('role', 'checkbox');
        row.setAttribute('aria-checked', isChecked);
        row.setAttribute('aria-label', task.name);
        
        row.innerHTML = `
            <input type="checkbox" 
                   class="task-checkbox" 
                   ${isChecked ? 'checked' : ''} 
                   aria-label="Toggle ${task.name}">
            <input type="text" 
                   class="task-name-input" 
                   value="${escapeHtml(task.name)}" 
                   aria-label="Task name">
            <div class="task-points-wrapper">
                <input type="number" 
                       class="task-points-input" 
                       value="${task.points}" 
                       min="0" 
                       aria-label="Points for ${task.name}">
                <span class="points-label">pts</span>
            </div>
        `;
        
        // Event listeners
        const checkbox = row.querySelector('.task-checkbox');
        const nameInput = row.querySelector('.task-name-input');
        const pointsInput = row.querySelector('.task-points-input');
        
        // Toggle checkbox on row click (but not when editing inputs)
        row.addEventListener('click', (e) => {
            if (e.target !== checkbox && e.target !== nameInput && e.target !== pointsInput) {
                checkbox.checked = !checkbox.checked;
                handleCheckboxChange(task.id, checkbox.checked);
            }
        });
        
        checkbox.addEventListener('change', (e) => {
            e.stopPropagation();
            handleCheckboxChange(task.id, checkbox.checked);
        });
        
        nameInput.addEventListener('change', () => {
            const newName = nameInput.value.trim();
            if (newName && newName !== task.name) {
                task.name = newName;
                saveState();
                updateUI();
            } else if (!newName) {
                nameInput.value = task.name; // Revert if empty
            }
        });
        
        nameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                nameInput.blur();
            }
        });
        
        pointsInput.addEventListener('change', () => {
            let newPoints = parseInt(pointsInput.value);
            if (isNaN(newPoints) || newPoints < 0) {
                pointsInput.value = task.points; // Revert on invalid
            } else {
                task.points = newPoints;
                saveState();
                updateUI();
            }
        });
        
        pointsInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                pointsInput.blur();
            }
        });
        
        // Prevent row click when interacting with inputs
        nameInput.addEventListener('click', (e) => e.stopPropagation());
        pointsInput.addEventListener('click', (e) => e.stopPropagation());
        
        container.appendChild(row);
    });
    
    updateTotalPoints();
}

function handleCheckboxChange(taskId, isChecked) {
    if (isChecked) {
        if (!appState.today.checkedTaskIds.includes(taskId)) {
            appState.today.checkedTaskIds.push(taskId);
        }
    } else {
        appState.today.checkedTaskIds = appState.today.checkedTaskIds.filter(id => id !== taskId);
    }
    
    saveState();
    updateRowAria(taskId, isChecked);
}

function updateRowAria(taskId, isChecked) {
    const container = document.getElementById('tasksContainer');
    const rows = container.querySelectorAll('.task-row');
    rows.forEach(row => {
        const checkbox = row.querySelector('.task-checkbox');
        if (checkbox && appState.tasks.find(t => t.id === taskId)) {
            const rowTaskId = parseInt(checkbox.closest('.task-row').querySelector('.task-points-input').getAttribute('aria-label')?.match(/\d+/)?.[0]);
            if (appState.tasks.find(t => t.id === rowTaskId)?.id === taskId) {
                row.setAttribute('aria-checked', isChecked);
            }
        }
    });
}

function updateTotalPoints() {
    const total = appState.tasks.reduce((sum, task) => sum + task.points, 0);
    document.getElementById('totalPoints').textContent = total;
    
    const warning = document.getElementById('totalWarning');
    if (total !== 100) {
        warning.classList.remove('hidden');
    } else {
        warning.classList.add('hidden');
    }
}

function updateUI() {
    // Update day display
    document.getElementById('currentDayDisplay').textContent = appState.streak.currentDay;
    document.getElementById('totalDaysInput').value = appState.settings.totalDays;
    
    // Update progress bar
    updateProgressUI();
    
    // Update total points
    updateTotalPoints();
}

function updateProgressUI() {
    const currentDay = appState.streak.currentDay;
    const totalDays = appState.settings.totalDays;
    const percentage = Math.min((currentDay / totalDays) * 100, 100);
    
    document.getElementById('progressFill').style.width = `${percentage}%`;
    document.getElementById('progressLabel').textContent = `Progress: ${currentDay} / ${totalDays} days`;
    
    const progressBar = document.getElementById('progressBar');
    progressBar.setAttribute('aria-valuenow', Math.round(percentage));
    progressBar.setAttribute('aria-valuemax', 100);
}

// ===== Score Calculation =====
function calculateScore() {
    let score = 0;
    
    appState.today.checkedTaskIds.forEach(taskId => {
        const task = appState.tasks.find(t => t.id === taskId);
        if (task) {
            score += task.points;
        }
    });
    
    appState.today.todayScore = score;
    saveState();
    
    displayScoreResult(score);
    return score;
}

function displayScoreResult(score) {
    const resultDiv = document.getElementById('scoreResult');
    const scoreValue = document.getElementById('scoreValue');
    const scoreMessage = document.getElementById('scoreMessage');
    
    resultDiv.classList.remove('hidden');
    
    const totalPossible = appState.tasks.reduce((sum, task) => sum + task.points, 0);
    scoreValue.textContent = `Today's Score: ${score} / ${totalPossible}`;
    
    scoreMessage.classList.remove('reward', 'neutral', 'punishment');
    
    if (score >= 95) {
        scoreMessage.textContent = 'REWARD: 30 Mins Reels Time! 🗿';
        scoreMessage.classList.add('reward');
    } else if (score >= 80) {
        scoreMessage.textContent = 'STREAK ALIVE: Good job, but do better. 🔥';
        scoreMessage.classList.add('neutral');
    } else {
        scoreMessage.textContent = 'PUNISHMENT: Study 30 Mins More! ❌';
        scoreMessage.classList.add('punishment');
    }
    
    // Scroll to result
    resultDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ===== Next Day Logic =====
function handleNextDay() {
    const todayScore = calculateScore();
    
    if (todayScore >= 80) {
        // Increment day
        appState.streak.currentDay += 1;
    } else {
        // Reset to 3
        appState.streak.currentDay = 3;
    }
    
    // Check milestones
    checkMilestones();
    
    // Reset daily state
    resetDailyState(true);
    
    // Update UI
    updateUI();
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function checkMilestones() {
    const currentDay = appState.streak.currentDay;
    const totalDays = appState.settings.totalDays;
    
    let milestoneText = '';
    
    if (currentDay === 7) {
        milestoneText = 'MILESTONE (7): Reward unlocked! 🎉';
    } else if (currentDay === 15) {
        milestoneText = 'MILESTONE (15): Reward unlocked! 🎊';
    } else if (currentDay === totalDays) {
        milestoneText = `CHALLENGE COMPLETE (${totalDays}/${totalDays})! 🏆`;
    }
    
    if (milestoneText) {
        displayMilestone(milestoneText);
    }
}

function displayMilestone(text) {
    const milestoneDiv = document.getElementById('milestoneMessage');
    milestoneDiv.textContent = text;
    milestoneDiv.classList.remove('hidden');
    
    // Auto-dismiss after 5 seconds
    setTimeout(() => {
        milestoneDiv.classList.add('hidden');
    }, 5000);
    
    // Scroll to milestone
    milestoneDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ===== Handlers =====
function handleTotalDaysChange() {
    const input = document.getElementById('totalDaysInput');
    let newTotal = parseInt(input.value);
    
    if (isNaN(newTotal) || newTotal < 1) {
        input.value = appState.settings.totalDays;
        return;
    }
    
    if (newTotal > 365) {
        newTotal = 365;
        input.value = 365;
    }
    
    appState.settings.totalDays = newTotal;
    
    // Adjust currentDay if it exceeds new total
    if (appState.streak.currentDay > newTotal) {
        appState.streak.currentDay = newTotal;
    }
    
    saveState();
    updateUI();
}

function handleResetDaily() {
    if (confirm('Are you sure you want to reset today\'s progress? This will clear all checkboxes and today\'s score.')) {
        resetDailyState(true);
        document.getElementById('scoreResult').classList.add('hidden');
        document.getElementById('milestoneMessage').classList.add('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// ===== Utility Functions =====
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== Event Listeners =====
function attachEventListeners() {
    // Total days input
    document.getElementById('totalDaysInput').addEventListener('change', handleTotalDaysChange);
    document.getElementById('totalDaysInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('totalDaysInput').blur();
        }
    });
    
    // Calculate button
    document.getElementById('calculateBtn').addEventListener('click', calculateScore);
    
    // Next Day button
    document.getElementById('nextDayBtn').addEventListener('click', handleNextDay);
    
    // Reset Daily button
    document.getElementById('resetDailyBtn').addEventListener('click', handleResetDaily);
}

// ===== Initialize =====
function init() {
    loadState();
    renderTasks();
    updateUI();
    attachEventListeners();
    
    // Hide score result on init
    document.getElementById('scoreResult').classList.add('hidden');
    document.getElementById('milestoneMessage').classList.add('hidden');
}

// Start the app
document.addEventListener('DOMContentLoaded', init);

// Initialize with dummy data if localStorage is empty
function initializeDummyData() {
    const existingPlans = localStorage.getItem('marathonTrainingPlans');
    
    if (!existingPlans || JSON.parse(existingPlans).length === 0) {
        const dummyPlans = [
            {
                savedDate: '2025-09-15T10:30:00.000Z',
                marathon: {
                    name: "London Marathon",
                    description: "Flat and fast course through historic London. Known for excellent crowd support and ideal PR conditions.",
                    difficulty: "moderate",
                    elevation: "minimal",
                    date: "April 27, 2026"
                },
                targetTime: '03:45:00',
                targetPace: '8:35 /mile',
                weeklyMileage: 35,
                trainingDays: 5,
                experience: 'intermediate',
                videos: [
                    {
                        title: "The 3 Marathon Training Runs That Matter Most",
                        channel: "Ben Parkes",
                        duration: "10:03",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Key+Workouts",
                        description: "Long runs, easy runs, and speed work"
                    },
                    {
                        title: "Marathon Training: Speed Work Essentials",
                        channel: "Running Channel",
                        duration: "14:22",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Speed+Training",
                        description: "Interval training for faster times"
                    },
                    {
                        title: "Breaking Your Marathon PR",
                        channel: "Sage Running",
                        duration: "16:45",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=PR+Breakthrough",
                        description: "Advanced techniques for personal records"
                    }
                ],
                weeklySchedule: [
                    { day: "Monday", type: "Rest", distance: "-", pace: "-", details: "Complete rest or light stretching" },
                    { day: "Tuesday", type: "Easy Run", distance: "4-5 miles", pace: "9:35 /mile", details: "Conversational pace, build aerobic base" },
                    { day: "Wednesday", type: "Cross Training", distance: "-", pace: "-", details: "Swimming, cycling, or yoga" },
                    { day: "Thursday", type: "Tempo Run", distance: "5-6 miles", pace: "8:20 /mile", details: "2 miles easy, 2-3 miles tempo, 1 mile easy" },
                    { day: "Friday", type: "Rest", distance: "-", pace: "-", details: "Active recovery: walking or stretching" },
                    { day: "Saturday", type: "Long Run", distance: "12-16 miles", pace: "9:20 /mile", details: "Slow and steady, practise fuelling" },
                    { day: "Sunday", type: "Recovery Run", distance: "3-4 miles", pace: "9:35 /mile", details: "Very easy pace, flush out legs" }
                ],
                progression: [
                    { week: 1, focus: "Base Building", mileage: 37, longRun: "13 miles", keyWorkout: "Easy mileage" },
                    { week: 2, focus: "Base Building", mileage: 39, longRun: "14 miles", keyWorkout: "Easy mileage" },
                    { week: 3, focus: "Base Building", mileage: 41, longRun: "14 miles", keyWorkout: "Easy mileage" },
                    { week: 4, focus: "Base Building", mileage: 43, longRun: "15 miles", keyWorkout: "5K Time Trial" },
                    { week: 5, focus: "Strength Building", mileage: 47, longRun: "18 miles", keyWorkout: "Hill Repeats" },
                    { week: 6, focus: "Strength Building", mileage: 53, longRun: "20 miles", keyWorkout: "Hill Repeats" },
                    { week: 7, focus: "Strength Building", mileage: 59, longRun: "22 miles", keyWorkout: "10K Tempo Run" },
                    { week: 8, focus: "Recovery Week", mileage: 41, longRun: "16 miles", keyWorkout: "Hill Repeats" },
                    { week: 9, focus: "Peak Training", mileage: 43, longRun: "17 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 10, focus: "Peak Training", mileage: 45, longRun: "18 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 11, focus: "Peak Training", mileage: 48, longRun: "19 miles", keyWorkout: "Half Marathon Tune-up" },
                    { week: 12, focus: "Recovery Week", mileage: 33, longRun: "13 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 13, focus: "Taper", mileage: 43, longRun: "15 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 14, focus: "Taper", mileage: 35, longRun: "12 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 15, focus: "Taper", mileage: 28, longRun: "10 miles", keyWorkout: "3 mi Shakeout" },
                    { week: 16, focus: "Race Week!", mileage: 20, longRun: "RACE DAY", keyWorkout: "26.2 Miles!" }
                ]
            },
            {
                savedDate: '2025-08-20T14:15:00.000Z',
                marathon: {
                    name: "Berlin Marathon",
                    description: "World record course - extremely flat and fast. Perfect for achieving personal bests.",
                    difficulty: "easy",
                    elevation: "flat",
                    date: "September 27, 2026"
                },
                targetTime: '02:59:00',
                targetPace: '6:50 /mile',
                weeklyMileage: 50,
                trainingDays: 6,
                experience: 'advanced',
                videos: [
                    {
                        title: "Advanced Marathon Training Strategies",
                        channel: "Running Explained",
                        duration: "22:30",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Advanced+Strategy",
                        description: "Elite training methods and periodisation"
                    },
                    {
                        title: "Marathon Tempo Runs and Lactate Threshold",
                        channel: "Science of Running",
                        duration: "19:12",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Tempo+Training",
                        description: "Optimise your lactate threshold training"
                    },
                    {
                        title: "Race Day Execution: Sub-3 Hour Marathon",
                        channel: "Marathon Training",
                        duration: "17:55",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Race+Execution",
                        description: "Pro strategies for race day success"
                    }
                ],
                weeklySchedule: [
                    { day: "Monday", type: "Easy Run", distance: "6 miles", pace: "7:50 /mile", details: "Recovery run with strides" },
                    { day: "Tuesday", type: "Speed Work", distance: "10 miles", pace: "6:20 /mile", details: "Warm-up + 10x400m @ 5K pace + cool-down" },
                    { day: "Wednesday", type: "Medium Long", distance: "10 miles", pace: "7:50 /mile", details: "Steady aerobic effort" },
                    { day: "Thursday", type: "Tempo Run", distance: "10 miles", pace: "6:35 /mile", details: "2 mi warm + 6 mi @ marathon pace + 2 mi cool" },
                    { day: "Friday", type: "Easy Run", distance: "5 miles", pace: "7:50 /mile", details: "Shake-out run, very easy" },
                    { day: "Saturday", type: "Long Run", distance: "18-22 miles", pace: "7:35 /mile", details: "Last 6 miles at marathon pace" },
                    { day: "Sunday", type: "Recovery Run", distance: "6 miles", pace: "7:50 /mile", details: "Light recovery, active rest" }
                ],
                progression: [
                    { week: 1, focus: "Base Building", mileage: 52, longRun: "18 miles", keyWorkout: "Easy mileage" },
                    { week: 2, focus: "Base Building", mileage: 54, longRun: "19 miles", keyWorkout: "Easy mileage" },
                    { week: 3, focus: "Base Building", mileage: 56, longRun: "20 miles", keyWorkout: "Easy mileage" },
                    { week: 4, focus: "Base Building", mileage: 58, longRun: "20 miles", keyWorkout: "5K Time Trial" },
                    { week: 5, focus: "Strength Building", mileage: 62, longRun: "24 miles", keyWorkout: "Hill Repeats" },
                    { week: 6, focus: "Strength Building", mileage: 68, longRun: "26 miles", keyWorkout: "Hill Repeats" },
                    { week: 7, focus: "Strength Building", mileage: 74, longRun: "28 miles", keyWorkout: "10K Tempo Run" },
                    { week: 8, focus: "Recovery Week", mileage: 52, longRun: "20 miles", keyWorkout: "Hill Repeats" },
                    { week: 9, focus: "Peak Training", mileage: 51, longRun: "20 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 10, focus: "Peak Training", mileage: 54, longRun: "22 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 11, focus: "Peak Training", mileage: 57, longRun: "23 miles", keyWorkout: "Half Marathon Tune-up" },
                    { week: 12, focus: "Recovery Week", mileage: 39, longRun: "16 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 13, focus: "Taper", mileage: 51, longRun: "18 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 14, focus: "Taper", mileage: 43, longRun: "15 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 15, focus: "Taper", mileage: 34, longRun: "12 miles", keyWorkout: "3 mi Shakeout" },
                    { week: 16, focus: "Race Week!", mileage: 26, longRun: "RACE DAY", keyWorkout: "26.2 Miles!" }
                ]
            },
            {
                savedDate: '2025-10-01T09:45:00.000Z',
                marathon: {
                    name: "NYC Marathon",
                    description: "Five boroughs tour with varied terrain. Bridge climbs and incredible city atmosphere.",
                    difficulty: "moderate-challenging",
                    elevation: "rolling",
                    date: "November 1, 2026"
                },
                targetTime: '04:30:00',
                targetPace: '10:18 /mile',
                weeklyMileage: 25,
                trainingDays: 4,
                experience: 'beginner',
                videos: [
                    {
                        title: "Marathon Training for Complete Beginners",
                        channel: "The Running Channel",
                        duration: "15:42",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Beginner+Training",
                        description: "Essential tips for your first marathon"
                    },
                    {
                        title: "How to Build Running Endurance",
                        channel: "Ben Parkes",
                        duration: "12:30",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Build+Endurance",
                        description: "Progressive mileage building strategies"
                    },
                    {
                        title: "Marathon Pacing Strategies for Beginners",
                        channel: "Marathon Training Academy",
                        duration: "18:15",
                        thumbnail: "https://via.placeholder.com/300x180/1a1a1a/6366f1?text=Pacing+Guide",
                        description: "Learn to pace yourself effectively"
                    }
                ],
                weeklySchedule: [
                    { day: "Monday", type: "Rest", distance: "-", pace: "-", details: "Complete rest or light stretching" },
                    { day: "Tuesday", type: "Easy Run", distance: "4-5 miles", pace: "11:18 /mile", details: "Conversational pace, build aerobic base" },
                    { day: "Wednesday", type: "Rest", distance: "-", pace: "-", details: "Recovery day" },
                    { day: "Thursday", type: "Tempo Run", distance: "5-6 miles", pace: "10:03 /mile", details: "2 miles easy, 2-3 miles tempo, 1 mile easy" },
                    { day: "Friday", type: "Rest", distance: "-", pace: "-", details: "Active recovery: walking or stretching" },
                    { day: "Saturday", type: "Long Run", distance: "12-16 miles", pace: "11:03 /mile", details: "Slow and steady, practise fuelling" },
                    { day: "Sunday", type: "Recovery Run", distance: "3-4 miles", pace: "11:18 /mile", details: "Very easy pace, flush out legs" }
                ],
                progression: [
                    { week: 1, focus: "Base Building", mileage: 27, longRun: "9 miles", keyWorkout: "Easy mileage" },
                    { week: 2, focus: "Base Building", mileage: 29, longRun: "10 miles", keyWorkout: "Easy mileage" },
                    { week: 3, focus: "Base Building", mileage: 31, longRun: "11 miles", keyWorkout: "Easy mileage" },
                    { week: 4, focus: "Base Building", mileage: 33, longRun: "12 miles", keyWorkout: "5K Time Trial" },
                    { week: 5, focus: "Strength Building", mileage: 37, longRun: "14 miles", keyWorkout: "Hill Repeats" },
                    { week: 6, focus: "Strength Building", mileage: 43, longRun: "16 miles", keyWorkout: "Hill Repeats" },
                    { week: 7, focus: "Strength Building", mileage: 49, longRun: "19 miles", keyWorkout: "10K Tempo Run" },
                    { week: 8, focus: "Recovery Week", mileage: 34, longRun: "13 miles", keyWorkout: "Hill Repeats" },
                    { week: 9, focus: "Peak Training", mileage: 34, longRun: "14 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 10, focus: "Peak Training", mileage: 36, longRun: "14 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 11, focus: "Peak Training", mileage: 38, longRun: "15 miles", keyWorkout: "Half Marathon Tune-up" },
                    { week: 12, focus: "Recovery Week", mileage: 26, longRun: "10 miles", keyWorkout: "Marathon Pace Intervals" },
                    { week: 13, focus: "Taper", mileage: 34, longRun: "12 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 14, focus: "Taper", mileage: 29, longRun: "10 miles", keyWorkout: "Reduced Speed Work" },
                    { week: 15, focus: "Taper", mileage: 23, longRun: "8 miles", keyWorkout: "3 mi Shakeout" },
                    { week: 16, focus: "Race Week!", mileage: 17, longRun: "RACE DAY", keyWorkout: "26.2 Miles!" }
                ]
            }
        ];
        
        localStorage.setItem('marathonTrainingPlans', JSON.stringify(dummyPlans));
    }
}

// Load saved plans from localStorage
function loadSavedPlans() {
    const plans = JSON.parse(localStorage.getItem('marathonTrainingPlans') || '[]');
    return plans;
}

// Save plans to localStorage
function savePlans(plans) {
    localStorage.setItem('marathonTrainingPlans', JSON.stringify(plans));
}

// Format date for display
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-GB', options);
}

// Calculate days until race
function calculateDaysUntilRace(raceDate) {
    const race = new Date(raceDate);
    const today = new Date();
    const diffTime = race - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

// Display saved plans
function displaySavedPlans() {
    const plans = loadSavedPlans();
    const container = document.getElementById('savedPlansContainer');
    const emptyState = document.getElementById('emptyState');

    if (plans.length === 0) {
        emptyState.style.display = 'block';
        container.innerHTML = '';
        return;
    }

    emptyState.style.display = 'none';
    container.innerHTML = '';

    plans.forEach((plan, index) => {
        const daysUntilRace = calculateDaysUntilRace(plan.marathon.date);
        const statusClass = daysUntilRace < 0 ? 'danger' : daysUntilRace < 30 ? 'warning' : 'success';
        const statusText = daysUntilRace < 0 ? 'Race Completed' : `${daysUntilRace} days until race`;

        const card = `
            <div class="col-lg-6 col-xl-4">
                <div class="card bg-card border-0 h-100">
                    <div class="card-body p-4">
                        <div class="d-flex justify-content-between align-items-start mb-3">
                            <h5 class="text-light mb-0">
                                <i class="bi bi-flag-fill text-brand me-2"></i>
                                ${plan.marathon.name}
                            </h5>
                            <button class="btn btn-sm btn-outline-danger" onclick="confirmDeletePlan(${index})" title="Delete plan">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>

                        <div class="mb-3">
                            <span class="badge bg-${statusClass} mb-2">
                                <i class="bi bi-calendar-event me-1"></i>
                                ${statusText}
                            </span>
                        </div>

                        <div class="mb-3">
                            <small class="text-white-50 d-block mb-1">
                                <i class="bi bi-clock me-1"></i>
                                Saved: ${formatDate(plan.savedDate)}
                            </small>
                            <small class="text-white-50 d-block mb-1">
                                <i class="bi bi-calendar3 me-1"></i>
                                Race Date: ${formatDate(plan.marathon.date)}
                            </small>
                        </div>

                        <hr class="border-secondary my-3">

                        <div class="row text-center mb-3">
                            <div class="col-4">
                                <small class="text-white-50 d-block">Target Time</small>
                                <strong class="text-light">${plan.targetTime}</strong>
                            </div>
                            <div class="col-4">
                                <small class="text-white-50 d-block">Weekly Miles</small>
                                <strong class="text-light">${plan.weeklyMileage}</strong>
                            </div>
                            <div class="col-4">
                                <small class="text-white-50 d-block">Days/Week</small>
                                <strong class="text-light">${plan.trainingDays}</strong>
                            </div>
                        </div>

                        <button class="btn btn-brand w-100" onclick="viewPlanDetails(${index})">
                            <i class="bi bi-eye me-2"></i>View Full Plan
                        </button>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML += card;
    });
}

// View plan details in modal
function viewPlanDetails(index) {
    const plans = loadSavedPlans();
    const plan = plans[index];

    document.getElementById('modalTitle').innerHTML = `
        <i class="bi bi-flag-fill text-brand me-2"></i>
        ${plan.marathon.name} Training Plan
    `;

    let modalContent = `
        <!-- Marathon Overview -->
        <div class="card bg-dark border-secondary mb-4">
            <div class="card-body">
                <h5 class="text-light mb-3">${plan.marathon.name}</h5>
                <p class="text-white-50">${plan.marathon.description}</p>
                <div class="row mt-3">
                    <div class="col-md-4">
                        <small class="text-white-50 d-block">Target Time</small>
                        <strong class="text-light">${plan.targetTime}</strong>
                    </div>
                    <div class="col-md-4">
                        <small class="text-white-50 d-block">Target Pace</small>
                        <strong class="text-light">${plan.targetPace}</strong>
                    </div>
                    <div class="col-md-4">
                        <small class="text-white-50 d-block">Race Date</small>
                        <strong class="text-light">${formatDate(plan.marathon.date)}</strong>
                    </div>
                </div>
            </div>
        </div>

        <!-- Recommended Videos -->
        <div class="card bg-dark border-secondary mb-4">
            <div class="card-body">
                <h5 class="text-light mb-3">
                    <i class="bi bi-play-circle text-brand me-2"></i>
                    Recommended Training Videos
                </h5>
                <div class="row g-3">
    `;

    plan.videos.forEach(video => {
        modalContent += `
            <div class="col-md-4">
                <div class="card bg-card border-secondary h-100">
                    <img src="${video.thumbnail}" class="card-img-top" alt="${video.title}">
                    <div class="card-body p-3">
                        <h6 class="card-title text-light small">${video.title}</h6>
                        <p class="card-text text-white-50" style="font-size: 0.8rem;">${video.description}</p>
                        <div class="d-flex justify-content-between align-items-center">
                            <small class="text-white-50">${video.channel}</small>
                            <small class="text-brand">${video.duration}</small>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });

    modalContent += `
                </div>
            </div>
        </div>

        <!-- Weekly Schedule -->
        <div class="card bg-dark border-secondary mb-4">
            <div class="card-body">
                <h5 class="text-light mb-3">
                    <i class="bi bi-calendar-week text-brand me-2"></i>
                    Weekly Training Schedule
                </h5>
                <div class="table-responsive">
                    <table class="table table-dark table-hover table-sm">
                        <thead>
                            <tr>
                                <th class="text-light">Day</th>
                                <th class="text-light">Workout Type</th>
                                <th class="text-light">Distance</th>
                                <th class="text-light">Target Pace</th>
                                <th class="text-light">Details</th>
                            </tr>
                        </thead>
                        <tbody>
    `;

    plan.weeklySchedule.forEach(day => {
        modalContent += `
            <tr>
                <td><strong>${day.day}</strong></td>
                <td>${day.type}</td>
                <td>${day.distance}</td>
                <td>${day.pace}</td>
                <td>${day.details}</td>
            </tr>
        `;
    });

    modalContent += `
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- 16-Week Progression -->
        <div class="card bg-dark border-secondary">
            <div class="card-body">
                <h5 class="text-light mb-3">
                    <i class="bi bi-bar-chart-line text-brand me-2"></i>
                    16-Week Training Progression
                </h5>
                <div class="table-responsive">
                    <table class="table table-dark table-hover table-sm">
                        <thead>
                            <tr>
                                <th class="text-light">Week</th>
                                <th class="text-light">Focus</th>
                                <th class="text-light">Weekly Mileage</th>
                                <th class="text-light">Long Run</th>
                                <th class="text-light">Key Workout</th>
                            </tr>
                        </thead>
                        <tbody>
    `;

    plan.progression.forEach(week => {
        modalContent += `
            <tr>
                <td><strong>Week ${week.week}</strong></td>
                <td>${week.focus}</td>
                <td>${week.mileage} miles</td>
                <td>${week.longRun}</td>
                <td>${week.keyWorkout}</td>
            </tr>
        `;
    });

    modalContent += `
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;

    document.getElementById('modalBody').innerHTML = modalContent;

    const modal = new bootstrap.Modal(document.getElementById('planModal'));
    modal.show();
}

// Confirm delete with modal
let planToDelete = null;

function confirmDeletePlan(index) {
    planToDelete = index;
    const modal = new bootstrap.Modal(document.getElementById('deleteModal'));
    modal.show();
}

// Delete plan
document.getElementById('confirmDelete').addEventListener('click', function() {
    if (planToDelete !== null) {
        const plans = loadSavedPlans();
        plans.splice(planToDelete, 1);
        savePlans(plans);
        planToDelete = null;

        const deleteModal = bootstrap.Modal.getInstance(document.getElementById('deleteModal'));
        deleteModal.hide();

        displaySavedPlans();
    }
});

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    initializeDummyData();
    displaySavedPlans();
});

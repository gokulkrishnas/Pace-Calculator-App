const marathonData = {
    london: {
        name: "London Marathon",
        description: "Flat and fast course through historic London. Known for excellent crowd support and ideal PR conditions.",
        difficulty: "moderate",
        elevation: "minimal",
        date: "April 27, 2026"
    },
    berlin: {
        name: "Berlin Marathon",
        description: "World record course - extremely flat and fast. Perfect for achieving personal bests.",
        difficulty: "easy",
        elevation: "flat",
        date: "September 27, 2026"
    },
    chicago: {
        name: "Chicago Marathon",
        description: "Fast and flat course through Chicago's neighbourhoods. Great spectator support.",
        difficulty: "moderate",
        elevation: "minimal",
        date: "October 11, 2026"
    },
    boston: {
        name: "Boston Marathon",
        description: "Historic and challenging course with significant downhill start and the infamous Heartbreak Hill.",
        difficulty: "challenging",
        elevation: "hilly",
        date: "April 20, 2026"
    },
    nyc: {
        name: "NYC Marathon",
        description: "Five boroughs tour with varied terrain. Bridge climbs and incredible city atmosphere.",
        difficulty: "moderate-challenging",
        elevation: "rolling",
        date: "November 1, 2026"
    },
    paris: {
        name: "Paris Marathon",
        description: "Scenic tour of Paris landmarks. Generally flat with some cobblestones.",
        difficulty: "moderate",
        elevation: "mostly-flat",
        date: "April 5, 2026"
    }
};

// Calculate which skill runner is using videos
const videoRecommendations = {
    beginner: [
        {
            title: "Training For My First Marathon",
            channel: "The Running Channel",
            duration: "15:42",
            videoId: "mYtSr7sdpSE",
            url: "https://www.youtube.com/watch?v=mYtSr7sdpSE",
            thumbnail: "https://i.ytimg.com/vi/mYtSr7sdpSE/mqdefault.jpg",
            description: "Essential tips and guidance for complete beginners starting their marathon journey"
        },
        {
            title: "How to Run Fast at a Low Heart Rate",
            channel: "Ben Parkes",
            duration: "12:30",
            videoId: "H9Nr-KrY7xQ",
            url: "https://www.youtube.com/watch?v=H9Nr-KrY7xQ",
            thumbnail: "https://i.ytimg.com/vi/H9Nr-KrY7xQ/mqdefault.jpg",
            description: "Learn to build endurance efficiently with proper pacing and heart rate management"
        },
        {
            title: "MARATHON RACE PACE STRATEGY FOR ALL RUNNERS",
            channel: "Sage Running",
            duration: "18:15",
            videoId: "4Ho6FslBCVQ",
            url: "https://www.youtube.com/watch?v=4Ho6FslBCVQ",
            thumbnail: "https://i.ytimg.com/vi/4Ho6FslBCVQ/mqdefault.jpg",
            description: "Master even pacing and race strategy for your best marathon performance"
        }
    ],
    intermediate: [
        {
            title: "The 3 Marathon Training Runs That Matter Most",
            channel: "Ben Parkes",
            duration: "10:03",
            videoId: "5tabss1Iye0",
            url: "https://www.youtube.com/watch?v=5tabss1Iye0",
            thumbnail: "https://i.ytimg.com/vi/5tabss1Iye0/mqdefault.jpg",
            description: "Focus on long runs, easy runs, and speed work to maximize training efficiency"
        },
        {
            title: "Want A Faster Half Marathon? Try THIS Workout",
            channel: "The Running Channel",
            duration: "14:22",
            videoId: "CJKclgzp2-0",
            url: "https://www.youtube.com/watch?v=CJKclgzp2-0",
            thumbnail: "https://i.ytimg.com/vi/CJKclgzp2-0/mqdefault.jpg",
            description: "Hill workouts and speed training essentials for faster race times"
        },
        {
            title: "3 Quick Tips to Run a Faster Marathon",
            channel: "Sage Running (Higher Running)",
            duration: "16:45",
            videoId: "featured",
            url: "https://higherrunning.com/3-quick-tips-to-run-a-faster-marathon/",
            thumbnail: "https://i.ytimg.com/vi/featured/mqdefault.jpg",
            description: "Advanced techniques including mileage building, speed work, and recovery optimization"
        }
    ],
    advanced: [
        {
            title: "Evidence Backed Approach to Marathon Training",
            channel: "Dr Will O'Connor",
            duration: "21:08",
            videoId: "sLTPDP1RGmE",
            url: "https://www.youtube.com/watch?v=sLTPDP1RGmE",
            thumbnail: "https://i.ytimg.com/vi/sLTPDP1RGmE/mqdefault.jpg",
            description: "Science-based periodization covering base, build, preparation and race phases"
        },
        {
            title: "The Smartest Way to Run a Faster Marathon (Science Explained)",
            channel: "Running Explained",
            duration: "19:12",
            videoId: "QEtIxBL497U",
            url: "https://www.youtube.com/watch?v=QEtIxBL497U",
            thumbnail: "https://i.ytimg.com/vi/QEtIxBL497U/mqdefault.jpg",
            description: "Training intensity distribution, periodization and lactate threshold optimization"
        },
        {
            title: "8 Race Day Execution Steps for a Sub-3 Marathon",
            channel: "All In Running",
            duration: "17:55",
            videoId: "u6i_NGlOmws",
            url: "https://www.youtube.com/watch?v=u6i_NGlOmws",
            thumbnail: "https://i.ytimg.com/vi/u6i_NGlOmws/mqdefault.jpg",
            description: "Pro strategies for pacing, fueling and mental execution on race day"
        }
    ]
};

// Generate weekly schedule based on target pace
function generateWeeklySchedule(targetPaceSeconds, trainingDays) {
    const days = trainingDays || 5;
    const easyPace = formatPace(targetPaceSeconds + 60);
    const tempoPace = formatPace(targetPaceSeconds - 15);
    const intervalPace = formatPace(targetPaceSeconds - 30);
    const longRunPace = formatPace(targetPaceSeconds + 45);

    const schedules = {
        3: [
            { day: "Monday", type: "Rest", distance: "-", pace: "-", details: "Complete rest or light stretching" },
            { day: "Tuesday", type: "Easy Run", distance: "5-6 miles", pace: easyPace, details: "Conversational pace, build aerobic base" },
            { day: "Wednesday", type: "Rest", distance: "-", pace: "-", details: "Recovery day" },
            { day: "Thursday", type: "Tempo Run", distance: "5-6 miles", pace: tempoPace, details: "Comfortably hard effort" },
            { day: "Friday", type: "Rest", distance: "-", pace: "-", details: "Active recovery" },
            { day: "Saturday", type: "Long Run", distance: "12-16 miles", pace: longRunPace, details: "Slow and steady, practise fuelling" },
            { day: "Sunday", type: "Rest", distance: "-", pace: "-", details: "Complete rest" }
        ],
        4: [
            { day: "Monday", type: "Rest", distance: "-", pace: "-", details: "Complete rest or light stretching" },
            { day: "Tuesday", type: "Easy Run", distance: "4-5 miles", pace: easyPace, details: "Conversational pace, build aerobic base" },
            { day: "Wednesday", type: "Rest", distance: "-", pace: "-", details: "Recovery day" },
            { day: "Thursday", type: "Tempo Run", distance: "5-6 miles", pace: tempoPace, details: "2 miles easy, 2-3 miles tempo, 1 mile easy" },
            { day: "Friday", type: "Rest", distance: "-", pace: "-", details: "Active recovery: walking or stretching" },
            { day: "Saturday", type: "Long Run", distance: "12-16 miles", pace: longRunPace, details: "Slow and steady, practise fuelling" },
            { day: "Sunday", type: "Recovery Run", distance: "3-4 miles", pace: easyPace, details: "Very easy pace, flush out legs" }
        ],
        5: [
            { day: "Monday", type: "Rest", distance: "-", pace: "-", details: "Complete rest or light stretching" },
            { day: "Tuesday", type: "Easy Run", distance: "4-5 miles", pace: easyPace, details: "Conversational pace, build aerobic base" },
            { day: "Wednesday", type: "Cross Training", distance: "-", pace: "-", details: "Swimming, cycling, or yoga" },
            { day: "Thursday", type: "Tempo Run", distance: "5-6 miles", pace: tempoPace, details: "2 miles easy, 2-3 miles tempo, 1 mile easy" },
            { day: "Friday", type: "Rest", distance: "-", pace: "-", details: "Active recovery: walking or stretching" },
            { day: "Saturday", type: "Long Run", distance: "12-16 miles", pace: longRunPace, details: "Slow and steady, practise fuelling" },
            { day: "Sunday", type: "Recovery Run", distance: "3-4 miles", pace: easyPace, details: "Very easy pace, flush out legs" }
        ],
        6: [
            { day: "Monday", type: "Easy Run", distance: "6 miles", pace: easyPace, details: "Recovery run with strides" },
            { day: "Tuesday", type: "Speed Work", distance: "10 miles", pace: intervalPace, details: "Warm-up + 10x400m @ 5K pace + cool-down" },
            { day: "Wednesday", type: "Medium Long", distance: "10 miles", pace: easyPace, details: "Steady aerobic effort" },
            { day: "Thursday", type: "Tempo Run", distance: "10 miles", pace: tempoPace, details: "2 mi warm + 6 mi @ marathon pace + 2 mi cool" },
            { day: "Friday", type: "Easy Run", distance: "5 miles", pace: easyPace, details: "Shake-out run, very easy" },
            { day: "Saturday", type: "Long Run", distance: "18-22 miles", pace: longRunPace, details: "Last 6 miles at marathon pace" },
            { day: "Sunday", type: "Recovery Run", distance: "6 miles", pace: easyPace, details: "Light recovery, active rest" }
        ]
    };

    return schedules[days] || schedules[5];
}

// Generate 16-week training progression
function generate16WeekPlan(startingMileage, trainingDays) {
    const plan = [];
    const days = trainingDays || 5;
    const peakWeek = days >= 6 ? 60 : days >= 5 ? 50 : 40;
    const baseWeekly = startingMileage || 20;
    
    for (let week = 1; week <= 16; week++) {
        let weeklyMileage, longRun, focus, keyWorkout;
        
        if (week <= 4) {
            weeklyMileage = Math.round(baseWeekly + (week * 2));
            longRun = Math.round(weeklyMileage * 0.35);
            focus = "Base Building";
            keyWorkout = week === 4 ? "5K Time Trial" : "Easy mileage";
        }
        else if (week <= 8) {
            weeklyMileage = Math.round(baseWeekly + ((week - 1) * 3));
            longRun = Math.round(weeklyMileage * 0.38);
            focus = week === 8 ? "Recovery Week" : "Strength Building";
            if (week === 8) weeklyMileage = Math.round(weeklyMileage * 0.7);
            keyWorkout = week === 7 ? "10K Tempo Run" : "Hill Repeats";
        }
        else if (week <= 12) {
            if (week === 12) {
                weeklyMileage = Math.round(peakWeek * 0.65);
                focus = "Recovery Week";
            } else {
                weeklyMileage = Math.round(peakWeek * (0.85 + (week - 9) * 0.05));
                focus = "Peak Training";
            }
            longRun = Math.round(weeklyMileage * 0.40);
            keyWorkout = week === 11 ? "Half Marathon Tune-up" : "Marathon Pace Intervals";
        }
        else {
            const taperWeek = week - 12;
            weeklyMileage = Math.round(peakWeek * (1 - (taperWeek * 0.15)));
            longRun = taperWeek === 4 ? 0 : Math.round(weeklyMileage * 0.35);
            focus = week === 16 ? "Race Week!" : "Taper";
            keyWorkout = week === 16 ? "26.2 Miles!" : week === 15 ? "3 mi Shakeout" : "Reduced Speed Work";
        }

        plan.push({
            week: week,
            focus: focus,
            mileage: weeklyMileage,
            longRun: week === 16 ? "RACE DAY" : `${longRun} miles`,
            keyWorkout: keyWorkout
        });
    }
    
    return plan;
}

// Helper function to calculate pace in seconds from time string
function calculatePaceSeconds(targetTime) {
    if (!targetTime) return 480; // Default 8:00/mile pace
    
    const parts = targetTime.split(':');
    const hours = parseInt(parts[0]);
    const minutes = parseInt(parts[1]);
    const seconds = parseInt(parts[2]);
    const totalSeconds = (hours * 3600) + (minutes * 60) + seconds;
    const pacePerMile = totalSeconds / 26.2;
    return Math.round(pacePerMile);
}

// Helper function to format pace
function formatPace(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')} /mile`;
}

// Calculate weeks until race
function calculateWeeksUntilRace(raceDate) {
    if (!raceDate) return 16;
    
    const race = new Date(raceDate);
    const today = new Date();
    const diffTime = race - today;
    const diffWeeks = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 7));
    return diffWeeks > 0 ? diffWeeks : 16;
}

// Determine experience level based on target time
function determineExperience(targetTime, weeklyMileage) {
    if (!targetTime) {
        return weeklyMileage >= 30 ? "intermediate" : "beginner";
    }
    
    const hours = parseInt(targetTime.split(':')[0]);
    if (hours < 3) return "advanced";
    if (hours < 4) return "intermediate";
    return "beginner";
}

// Form submission handler
document.getElementById('trainingForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    // Marathon selection is REQUIRED - validated by HTML
    const marathonKey = document.getElementById('marathonSelect').value;
    
    // Other fields are optional with defaults
    const targetTime = document.getElementById('targetTime').value || '04:00:00';
    const weeklyMileage = parseInt(document.getElementById('weeklyMileage').value) || 20;
    const trainingDays = parseInt(document.getElementById('trainingDays').value) || 5;
    
    const marathon = marathonData[marathonKey];
    const targetPaceSeconds = calculatePaceSeconds(targetTime);
    const weeksUntilRace = calculateWeeksUntilRace(marathon.date);
    const experience = determineExperience(targetTime, weeklyMileage);
    
    // Update marathon overview
    document.getElementById('marathonName').textContent = marathon.name;
    document.getElementById('marathonDescription').textContent = marathon.description;
    document.getElementById('displayTargetTime').textContent = targetTime;
    document.getElementById('displayTargetPace').textContent = formatPace(targetPaceSeconds);
    document.getElementById('displayWeeks').textContent = `${weeksUntilRace} weeks`;
    
    // Populate video recommendations - NOW CLICKABLE
    const videos = videoRecommendations[experience];
    const videoContainer = document.getElementById('videoRecommendations');
    videoContainer.innerHTML = '';
    videos.forEach(video => {
        videoContainer.innerHTML += `
            <div class="col-md-4">
                <div class="card bg-dark border-secondary h-100" onclick="window.open('${video.url}', '_blank')" style="cursor: pointer;">
                    <img src="${video.thumbnail}" class="card-img-top" alt="${video.title}">
                    <div class="card-body">
                        <h6 class="card-title text-light">${video.title}</h6>
                        <p class="card-text text-white-50 small">${video.description}</p>
                        <div class="d-flex justify-content-between align-items-center">
                            <small class="text-white-50">${video.channel}</small>
                            <small class="text-brand">${video.duration}</small>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });
    
    // Populate weekly schedule
    const weeklySchedule = generateWeeklySchedule(targetPaceSeconds, trainingDays);
    const scheduleContainer = document.getElementById('weeklySchedule');
    scheduleContainer.innerHTML = '';
    weeklySchedule.forEach(day => {
        scheduleContainer.innerHTML += `
            <tr>
                <td><strong>${day.day}</strong></td>
                <td>${day.type}</td>
                <td>${day.distance}</td>
                <td>${day.pace}</td>
                <td>${day.details}</td>
            </tr>
        `;
    });
    
    // Populate 16-week progression
    const progression = generate16WeekPlan(weeklyMileage, trainingDays);
    const progressionContainer = document.getElementById('trainingProgression');
    progressionContainer.innerHTML = '';
    progression.forEach(week => {
        progressionContainer.innerHTML += `
            <tr>
                <td><strong>Week ${week.week}</strong></td>
                <td>${week.focus}</td>
                <td>${week.mileage} miles</td>
                <td>${week.longRun}</td>
                <td>${week.keyWorkout}</td>
            </tr>
        `;
    });
    
    // Show results and scroll to them
    document.getElementById('resultsContainer').style.display = 'block';
    document.getElementById('resultsContainer').scrollIntoView({ behavior: 'smooth' });
});

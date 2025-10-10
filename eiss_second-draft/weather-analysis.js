// API key configuration - Replace with your actual API key
const WEATHER_API_KEY = 'your_api_key_here';
const WEATHER_API_BASE_URL = 'https://api.openweathermap.org/data/2.5';

// DOM Elements
document.addEventListener('DOMContentLoaded', () => {
    const weatherForm = document.querySelector('#weatherForm');
    const paceForm = document.querySelector('#paceForm');
    const weatherResults = document.querySelector('#weatherResults');
    const paceResults = document.querySelector('#paceResults');
    const weatherChart = document.querySelector('#weatherChart');

    // Weather Forecast Handler
    async function getForecast(location, date) {
        try {
            const response = await fetch(
                `${WEATHER_API_BASE_URL}/forecast?q=${location}&appid=${WEATHER_API_KEY}&units=metric`
            );
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('Error fetching weather data:', error);
            return null;
        }
    }

    // Pace Adjustment Calculator
    function calculatePaceAdjustment(temperature, humidity, basePace) {
        // Convert pace string to minutes
        const [mins, secs] = basePace.split(':').map(Number);
        const baseMinutes = mins + secs / 60;

        // Temperature adjustment factor (simplified)
        let tempFactor = 1.0;
        if (temperature > 20) {
            tempFactor += (temperature - 20) * 0.03;
        }

        // Humidity adjustment factor (simplified)
        let humidityFactor = 1.0;
        if (humidity > 60) {
            humidityFactor += (humidity - 60) * 0.001;
        }

        // Calculate adjusted pace
        const adjustedMinutes = baseMinutes * tempFactor * humidityFactor;
        
        // Convert back to mm:ss format
        const adjustedMins = Math.floor(adjustedMinutes);
        const adjustedSecs = Math.round((adjustedMinutes - adjustedMins) * 60);
        
        return `${adjustedMins}:${adjustedSecs.toString().padStart(2, '0')}`;
    }

    // Initialize Weather Chart
    function initializeWeatherChart(data) {
        const ctx = weatherChart.getContext('2d');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.dates,
                datasets: [{
                    label: 'Temperature (°C)',
                    data: data.temperatures,
                    borderColor: 'rgb(255, 99, 132)',
                    tension: 0.1
                }, {
                    label: 'Humidity (%)',
                    data: data.humidity,
                    borderColor: 'rgb(54, 162, 235)',
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                    },
                    title: {
                        display: true,
                        text: 'Historical Weather Data'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    // Event Listeners
    weatherForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const location = document.querySelector('#location').value;
        const date = document.querySelector('#raceDate').value;
        
        const forecast = await getForecast(location, date);
        if (forecast) {
            displayWeatherResults(forecast);
        }
    });

    paceForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const temperature = parseFloat(document.querySelector('#temperature').value);
        const humidity = parseFloat(document.querySelector('#humidity').value);
        const targetPace = document.querySelector('#targetPace').value;
        
        const adjustedPace = calculatePaceAdjustment(temperature, humidity, targetPace);
        displayPaceResults(targetPace, adjustedPace, temperature, humidity);
    });

    // Display Functions
    function displayWeatherResults(forecast) {
        weatherResults.innerHTML = `
            <div class="alert alert-info">
                <h6>Weather Forecast for ${forecast.city.name}</h6>
                <p>Temperature: ${forecast.list[0].main.temp}°C</p>
                <p>Humidity: ${forecast.list[0].main.humidity}%</p>
                <p>Conditions: ${forecast.list[0].weather[0].description}</p>
            </div>
        `;
    }

    function displayPaceResults(originalPace, adjustedPace, temp, humidity) {
        paceResults.innerHTML = `
            <div class="alert alert-info">
                <h6>Pace Adjustment Results</h6>
                <p>Original Pace: ${originalPace} min/km</p>
                <p>Adjusted Pace: ${adjustedPace} min/km</p>
                <p>Based on:</p>
                <ul>
                    <li>Temperature: ${temp}°C</li>
                    <li>Humidity: ${humidity}%</li>
                </ul>
            </div>
        `;
    }

    // Initialize with sample historical data
    initializeWeatherChart({
        dates: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        temperatures: [12, 15, 18, 22, 25, 28],
        humidity: [65, 70, 75, 72, 68, 70]
    });
});
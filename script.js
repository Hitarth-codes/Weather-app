const defaultCity = 'Dallas, Texas, United States';

// Search Box Functionality
const resultCity = document.querySelector('.search-results');
const inputBox = document.querySelector('.search-input');

const WEATHER_CODE_TO_CATEGORY = {
  0: "clear",
  1: "clear",
  2: "partlyCloudy",
  3: "overcast",
  45: "fog",
  48: "fog",
  51: "drizzle",
  53: "drizzle",
  55: "drizzle",
  56: "drizzle",
  57: "drizzle",
  61: "rain",
  63: "rain",
  65: "rain",
  66: "rain",
  67: "rain",
  80: "rain",
  81: "rain",
  82: "rain",
  71: "snow",
  73: "snow",
  75: "snow",
  77: "snow",
  85: "snow",
  86: "snow",
  95: "storm",
  96: "storm",
  99: "storm"
};

const CATEGORY_TO_IMAGE = {
  clear: "icon-sunny.webp",
  partlyCloudy: "icon-partly-cloudy.webp",
  overcast: "icon-overcast.webp",
  fog: "icon-fog.webp",
  drizzle: "icon-drizzle.webp",
  rain: "icon-rain.webp",
  snow: "icon-snow.webp",
  storm: "icon-storm.webp"
};

let lastGeoData = null;
let lat = null;
let lon = null;
let resultCityMap = new Map();

async function callGeoAPI(city) {
    const geocodingapi = `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=10`;
    const geoResponse = await fetch(geocodingapi); 
    lastGeoData = await geoResponse.json();
    if (!lastGeoData.results || lastGeoData.results.length === 0){
        return [];
    }
    resultCityMap.clear();
    lastGeoData.results.forEach(loc => {
        const key = loc.name + (loc.admin1 ? ', ' + loc.admin1 : '') + ', ' + loc.country;
        resultCityMap.set(key, [loc.latitude, loc.longitude]);
    });
    return resultCityMap.keys();
}

function debounce(func, delay) {
    let timeoutId;
    return function(...args){
        if(timeoutId) {
            clearTimeout(timeoutId);
        }
        timeoutId = setTimeout(() => {
            func(...args);
        }, delay);
    }
}

const debouncedSearch = debounce(async (searchCity) => {
    const cities = await callGeoAPI(searchCity);
    let resultCities = [];
    resultCities = Array.from(cities).map(function(city) {
            return '<li onclick=selectInput(this)>' + city + '</li>';
        });
        
    if(resultCities.length !== 0) {
        resultCity.innerHTML = '<ul>' + resultCities.join('') + '</ul>';
    }else{
        resultCity.innerHTML = '';
    }
}, 500);

inputBox.addEventListener('keyup', function() {
    let searchCity = inputBox.value;

    if (searchCity.length > 0) {
        debouncedSearch(searchCity);
    }
    else {
        resultCity.innerHTML = '';
    }
});

function selectInput(element) {
    let selectCity = element.textContent;
    inputBox.value = selectCity;
    resultCity.innerHTML = '';
}

// Loading state
function toggleLoading(isLoading) {
    const loader = document.getElementById('main-loader');
    const content = document.querySelector('.main-weather');
    
    if (isLoading) {
        loader.style.display = 'flex';
        content.style.display = 'none';
        // Clear existing stats to show "-" like your image
        feelsLike.textContent = "—";
        humidity.textContent = "—";
        windSpeed.textContent = "—";
        precipitation.textContent = "—";
        // hourly forecast placeholders
        hourlyForecastContainer = document.querySelector('.hourly-forecast');
        hourlyForecastContainer.innerHTML = '';
        for(let i=0; i<24; i++) {
            const hourCard = document.createElement('div');
            hourCard.classList.add('hour-card');
            hourlyForecastContainer.appendChild(hourCard);
        }
        // daily forecast placeholders
        dailyForecastContainer = document.querySelector('.daily-forecast');
        dailyForecastContainer.innerHTML = '';
        for(let i=0; i<7; i++) {
            const dayCard = document.createElement('div');
            dayCard.classList.add('day');
            dailyForecastContainer.appendChild(dayCard);
        }
    } else {
        loader.style.display = 'none';
        content.style.display = 'flex';
    }
}

// Weather Data Fetching and Display
const feelsLike = document.getElementById('feels-like');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('wind-speed');
const precipitation = document.getElementById('precipitation');
const cityNameElem = document.querySelector('.city-name');
const dateElem = document.querySelector('.date');
const temperatureElem = document.querySelector('.temperature');
const contentContainer = document.querySelector('.content-container');
let hourlyForecastContainer = document.querySelector('.hourly-forecast');
let dailyForecastContainer = document.querySelector('.daily-forecast');
let city = null;

let isCelsius = true;
let isKmh = true;
let isMm = true;

let lastWeatherData = null; // This will hold our "cached" response

function toggleWeatherContent(isVisible) {
    contentContainer.style.display = isVisible ? 'flex' : 'none';
}

// Helper to reset error messages
function resetErrors() {
    document.getElementById('city-error').style.display = 'none';
    document.getElementById('api-error').style.display = 'none';
}

async function callWeatherAPI() {
    toggleLoading(true);
    toggleWeatherContent(true);
    resetErrors();
    city = inputBox.value || defaultCity;

    try {
    //1. Fetch Location Data
    if (city === defaultCity){
        const geocodingapi = `https://geocoding-api.open-meteo.com/v1/search?name=${city.split(',')[0]}&count=1`;
        const geoResponse = await fetch(geocodingapi);
        lastGeoData = await geoResponse.json();
        if (!lastGeoData.results || lastGeoData.results.length === 0) {
            throw new Error("WEATHER_API_FAIL");
        }
        console.log("Geo Data:", lastGeoData);
        lat = lastGeoData.results[0].latitude;
        lon = lastGeoData.results[0].longitude;
        console.log(lat, lon);
    } else {
        lat = resultCityMap.get(city)[0];
        lon = resultCityMap.get(city)[1];
        if (!lat || !lon) {
            throw new Error("CITY_NOT_FOUND");
        }
    }
    
    // 2. Fetch Weather Data
    const weatherapi = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,weather_code&hourly=temperature_2m,weather_code&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,precipitation,weather_code`;
    const response = await fetch(weatherapi);
    if (!response.ok) {
        throw new Error("WEATHER_API_FAIL");
    }
    lastWeatherData = await response.json();
    // 3. Render the UI
    renderWeatherUI(city);
    } catch (error) {
        console.error("Error fetching weather data:", error);
        toggleLoading(false);
        toggleWeatherContent(false);
        document.getElementById('api-error').style.display = 'block';
    }finally {
        toggleLoading(false);
    }
}

function renderWeatherUI(city) {
    if (!lastWeatherData || !lastGeoData) return;

    const units = getSavedUnits();
    console.log("Saved Units:", units);
    isCelsius = units.temperature === "celsius";
    isKmh = units.wind === "kmh";
    isMm = units.precipitation === "mm";
    
    temperatureElem.textContent = isCelsius 
        ? lastWeatherData.current.temperature_2m + '°C' 
        : (lastWeatherData.current.temperature_2m * 9/5 + 32).toFixed(1) + '°F';
    
    const weathericon = document.querySelector('.weather-icon');
    const weatherCategory = WEATHER_CODE_TO_CATEGORY[lastWeatherData.current.weather_code];
    weathericon.src = `assets/images/${CATEGORY_TO_IMAGE[weatherCategory]}`;

    cityNameElem.textContent = city;
    temperatureElem.textContent = isCelsius ? lastWeatherData.current.temperature_2m + '°C' : (lastWeatherData.current.temperature_2m * 9/5 + 32).toFixed(1) + '°F';
    feelsLike.textContent = isCelsius ? lastWeatherData.current.apparent_temperature + '°C' : (lastWeatherData.current.apparent_temperature * 9/5 + 32).toFixed(1) + '°F';
    humidity.textContent = lastWeatherData.current.relative_humidity_2m + ' %';
    windSpeed.textContent = isKmh ? lastWeatherData.current.wind_speed_10m + ' km/h' : (lastWeatherData.current.wind_speed_10m * 0.621371).toFixed(1) + ' mph';
    precipitation.textContent = isMm ? lastWeatherData.current.precipitation + ' mm' : (lastWeatherData.current.precipitation * 0.0393701).toFixed(2) + ' in';
    dateElem.textContent = new Date().toLocaleDateString("en-US", { weekday: 'long', month: 'long', day: 'numeric' });

    // Pass data to your sub-renderers
    createDailyForecast(lastWeatherData.daily);
    createHourlyMap(lastWeatherData.hourly);
    createHourlyForecast();
    toggleLoading(false);
}

async function createDailyForecast(dailyData) {
    console.log("Inside createDailyForecast");
    dailyForecastContainer = document.querySelector('.daily-forecast');
    dailyForecastContainer.innerHTML = '';
    const nextDates = dailyData.time;
    for(let i=0; i<nextDates.length; i++) {
        const [y, m, d] = nextDates[i].split("-");
        const date = new Date(y, m - 1, d);
        const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
        const weatherCategory = WEATHER_CODE_TO_CATEGORY[dailyData.weather_code[i]];
        const maxTemp = isCelsius ? dailyData.temperature_2m_max[i] : (dailyData.temperature_2m_max[i] * 9/5 + 32).toFixed(1);
        const minTemp = isCelsius ? dailyData.temperature_2m_min[i] : (dailyData.temperature_2m_min[i] * 9/5 + 32).toFixed(1);

        const dayCard = document.createElement('div');
        dayCard.classList.add('day',dayName);
        dayCard.innerHTML = '<div class="day-img">' + dayName + '<img src="assets/images/' + CATEGORY_TO_IMAGE[weatherCategory] + '" alt="weather-icon" class="weather-icon"></div>' +
            '<div class="low-high">' +
              '<div>' + minTemp + '</div>' +
              '<div>' + maxTemp + '</div>' +
            '</div>';
        dailyForecastContainer.appendChild(dayCard);
    }
}

async function createHourlyForecast() {
    console.log("Inside createHourlyForecast");
    hourlyForecastContainer = document.querySelector('.hourly-forecast');
    hourlyForecastContainer.innerHTML = '';
    
    const todayName = document.querySelector('.day-selection').textContent.trim();
    const now = new Date();
    const hour = now.getHours();
    console.log("Current Hour:", hour);  
    console.log("Selected Day:", todayName);
    for(const [hourLabel, temp, weatherCode] of groupedHours[todayName] || []) {
        const hourCard = document.createElement('div');
        hourCard.classList.add('hour-card');
        hourCard.innerHTML = '<div class="time-indicator"><img src="assets/images/' + CATEGORY_TO_IMAGE[WEATHER_CODE_TO_CATEGORY[weatherCode]] + '" alt="weather-icon" class="w-icon">' +
              hourLabel + '</div>' +
            '<div class="temp" style="padding: 10px">' + temp + (isCelsius ? '°C' : '°F') + '</div>';
        hourlyForecastContainer.appendChild(hourCard);
    }
}

async function createHourlyMap(hourlyData) {
    console.log("Inside createHourlyMap");
    const nextHours = hourlyData.time;
    groupedHours = {};

    for(let i=0; i<nextHours.length; i++) {
        const [date,hour] = nextHours[i].split("T");
        const hourNumber = parseInt(hour);
        let hourLabel = '';
        if(hourNumber > 12) {
            hourLabel = (hourNumber - 12) + ' PM';
        } else if (hourNumber === 12) {
            hourLabel = hourNumber + ' PM';
        } else if (hourNumber === 0) {
            hourLabel = 12 + ' AM';
        } else {
            hourLabel = hourNumber + ' AM';
        }
        const [y, m, d] = date.split("-");
        const dt = new Date(y, m - 1, d);
        const dayName = dt.toLocaleDateString("en-US", { weekday: "long" });

        if(!groupedHours[dayName]) {
            groupedHours[dayName] = [];
        }
        groupedHours[dayName].push([hourLabel, isCelsius ? hourlyData.temperature_2m[i] : (hourlyData.temperature_2m[i] * 9/5 + 32).toFixed(1), hourlyData.weather_code[i]]);
    }
    console.log(groupedHours);
}

callWeatherAPI();

//  Day Selection Dropdown for hourly forecast
const dayButton = document.querySelector(".day-selection");
const dropdownMenu = document.querySelector(".dropdown-menu");

function toggleDropdown() {
    if (dropdownMenu.style.display === "block") {
        dropdownMenu.style.display = "none";
    } else {
        dropdownMenu.style.display = "block";
    }
}

function selectDay(element) {
    let selectedDay = element.textContent;
    dayButton.innerHTML = selectedDay
            + '<img src="assets/images/icon-dropdown.svg" alt="dropdownicon">';
    dropdownMenu.style.display = "none";
    createHourlyForecast();
}

// Unit Selection Dropdown
const unitsBtn = document.querySelector(".units-btn");
const unitMenu = document.querySelector(".unit-selection");

unitsBtn.addEventListener("click", (e) => {
  e.stopPropagation(); 
  unitMenu.classList.toggle("show");
  
  const units = getSavedUnits();

  Object.entries(units).forEach(([type, value]) => {
    updateUnitUI(type, value);
  });
});

document.addEventListener("click", () => {
  unitMenu.classList.remove("show");
});

unitMenu.addEventListener("click", (e) => {
  e.stopPropagation();
  const item = e.target.closest("li");
  if (!item || !item.dataset.value) return;
  selectUnit(item);
});

function getSavedUnits() {
  return JSON.parse(localStorage.getItem("units")) || {
    temperature: "celsius",
    wind: "kmh",
    precipitation: "mm"
  };
}

function selectUnit(el) {
  const type = el.dataset.type;
  const value = el.dataset.value;

  saveUnit(type, value);
  updateUnitUI(type, value);
}

function updateUnitUI(type, value) {
  const unitItems = unitMenu.querySelectorAll(`li[data-type="${type}"]`);
  unitItems.forEach((item) => {
    // This adds 'selected' to the matching item and removes it from others
    item.classList.toggle("selected", item.dataset.value === value);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const units = getSavedUnits();

  Object.entries(units).forEach(([type, value]) => {
    updateUnitUI(type, value);
  });
});

function saveUnit(type, value) {
  const units = getSavedUnits(); // get current state

  units[type] = value;           // update one category

  localStorage.setItem("units", JSON.stringify(units));
  renderWeatherUI(city);
}
















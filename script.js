function getWeatherInfo(code, isDay=1) {
    const map = {
      0: { label: 'Clear Sky', icon: isDay ? '☀️' : '🌙' },
      1: { label: 'Mainly Clear', icon: isDay ? '🌤️' : '🌙' },
      2: { label: 'Partly Cloudy', icon: '⛅' },
      3: { label: 'Overcast', icon: '☁️' },
      45: { label: 'Fog', icon: '🌫️' },
      48: { label: 'Icy Fog', icon: '🌫️' },
      51: { label: 'Light Drizzle', icon: '🌦️' },
      53: { label: 'Moderate Drizzle', icon: '🌦️' },
      55: { label: 'Heavy Drizzle', icon: '🌧️' },
      61: { label: 'Light Rain', icon: '🌧️' },
      63: { label: 'Moderate Rain', icon: '🌧️' },
      65: { label: 'Heavy Rain', icon: '🌧️' },
      71: { label: 'Light Snow', icon: '🌨️' },
      73: { label: 'Moderate Snow', icon: '❄️' },
      75: { label: 'Heavy Snow', icon: '❄️' },
      77: { label: 'Snow Grains', icon: '🌨️' },
      80: { label: 'Light Showers', icon: '🌦️' },
      81: { label: 'Moderate Showers', icon: '🌧️' },
      82: { label: 'Violent Showers', icon: '⛈️' },
      85: { label: 'Snow Showers', icon: '🌨️' },
      86: { label: 'Heavy Snow Showers', icon: '❄️' },
      95: { label: 'Thunderstorm', icon: '⛈️' },
      96: { label: 'Thunderstorm w/ Hail', icon: '⛈️' },
      99: { label: 'Severe Thunderstorm', icon: '🌩️' },
    };
    return map[code] || { label: 'Unknown', icon: '🌡️' };
}
   
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday', 'Sunday'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
   
function formatDate(date) {
    const d = new Date(date);
    return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}
   
async function searchLocations(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    return data.results || [];
}
   
async function fetchWeather(latitude, longitude) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation,is_day` +
      `&hourly=temperature_2m,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&wind_speed_unit=kmh&timezone=auto&forecast_days=5&forecast_hours=24`;
    const result = await fetch(url);
    return await result.json();
}

function renderCurrentWeather(current, cityName, regionName, timezone) {
    const weatherInfo = getWeatherInfo(current.weather_code, current.is_day);
   
    document.getElementById('city').textContent = cityName;
    document.getElementById('region').textContent = regionName;
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', {
        timeZone: timezone,
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
    document.getElementById('locationDate').textContent = dateStr;
    document.getElementById('weatherIcon').textContent = weatherInfo.icon;
    document.getElementById('currTemp').innerHTML = `${Math.round(current.temperature_2m)}<span class="unit">°C</span>`;
    document.getElementById('conditionText').textContent = weatherInfo.label;
   
    document.getElementById('statPrecip').textContent = current.precipitation + ' mm';
    document.getElementById('statHumid').textContent = current.relative_humidity_2m + '%';
    document.getElementById('statWind').textContent = Math.round(current.wind_speed_10m) + ' km/h';
}

function renderHourlyForecast(hourly, timezone) {
    const hourlyDiv = document.getElementById('hourlyScroll');
    hourlyDiv.innerHTML = '';

    const {
        time: times, 
        temperature_2m: hourTemps,
        weather_code: hourCodes,
        is_day: hourIsDay
    } = hourly;

    const now = new Date();
    const currentTime = now.toLocaleString('sv-SE', { timeZone: timezone });
    const currentHour = currentTime.slice(0, 13).replace(' ', 'T');

    let startIndex = times.findIndex(t => t.startsWith(currentHour));
    if (startIndex < 0) startIndex = 0;
   
    for (let i = startIndex; i < Math.min(startIndex + 12, times.length); i++) {
      const hh = parseInt(times[i].slice(11, 13), 10);

      let label;
       if (hh === 0) {
        label = '12 AM';
      } else if (hh < 12) {
        label = hh + ' AM';
      } else if (hh === 12) {
        label = '12 PM';
      } else {
        label = (hh - 12) + ' PM';
      }

      const weatherIcon = getWeatherInfo(hourCodes[i], hourIsDay[i]);
      const card = document.createElement('div');
      card.className = 'hour-card' + (i === startIndex ? ' active' : '');
      card.innerHTML = `<div class="hour-time">${label}</div>
                        <div class="hour-icon">${weatherIcon.icon}</div>
                        <div class="hour-temp">${Math.round(hourTemps[i])}°C</div>`;
      hourlyDiv.appendChild(card);
    }
}

function renderDailyForecast(daily) {
    const fDiv = document.getElementById('forecastRows');
    fDiv.innerHTML = '';

    for (let i = 0; i < 5; i++) {
      const d = new Date(daily.time[i]);
      const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[d.getDay()];
      const weatherIcon = getWeatherInfo(daily.weather_code[i]);
      const row = document.createElement('div');

      row.className = 'forecast-row';
      row.innerHTML = `
        <div class="forecast-day">${dayLabel}</div>
        <div class="forecast-icon">${weatherIcon.icon}</div>
        <div class="forecast-range">
          <span class="range-low">${Math.round(daily.temperature_2m_min[i])}°</span>
          <div class="range-bar"></div>
          <span class="range-high">${Math.round(daily.temperature_2m_max[i])}°</span>
        </div>`;
      fDiv.appendChild(row);
    }
}

function renderStatLabels() {
    const stats = [
        { selector: '#statPrecip', icon: '🌧️', label: 'Precipitation' },
        { selector: '#statHumid',  icon: '💧',  label: 'Humidity' },
        { selector: '#statWind',   icon: '💨',  label: 'Wind' },
    ];
    stats.forEach(({selector, icon, label}) => {
        const valueEl = document.querySelector(selector);
        if (!valueEl) return;
        const stat = valueEl.closest('.stat');
        stat.querySelector('.icon').textContent = icon;
        stat.querySelector('.label').textContent = label;
    });
}

function render(data, cityName, regionName) {
    renderCurrentWeather(data.current, cityName, regionName, data.timezone);
    renderStatLabels();
    renderHourlyForecast(data.hourly, data.timezone);
    renderDailyForecast(data.daily);
}

let debounceTimer;
   
function setupSearch(inputId, btnId, suggestionsId, errorId, loadingId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    const sugDiv = document.getElementById(suggestionsId);
    const errDiv = document.getElementById(errorId);
    const loadDiv = document.getElementById(loadingId);
   
    let results = [];
   
    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const q = input.value.trim();
      sugDiv.classList.remove('show');
      errDiv.classList.remove('show');
      if (q.length < 2) return;

      debounceTimer = setTimeout(async () => {
        results = await searchLocations(q);
        if (!results.length) return;
        sugDiv.innerHTML = '';
        results.forEach((r) => {
          const item = document.createElement('div');
          item.className = 'suggestion-item';
          const country = [r.admin1, r.country].filter(Boolean).join(', ');
          item.innerHTML = `<span class="suggestion-city">${r.name}</span>
                            <span class="suggestion-country">${country}</span>`;
          item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            selectLocation(r, input, sugDiv, errDiv, loadDiv);
          });
          sugDiv.appendChild(item);
        });
        sugDiv.classList.add('show');
      }, 0);
    });
   
    btn.addEventListener('click', () => {
      const q = input.value.trim();
      if (!q) return;
      if (results.length > 0) {
        selectLocation(results[0], input, sugDiv, errDiv, loadDiv);
      } else {
        doSearch(q, input, sugDiv, errDiv, loadDiv);
      }
    });
   
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btn.click();
    });
   
    document.addEventListener('click', (e) => {
      if (!input.contains(e.target) && !sugDiv.contains(e.target)) {
        sugDiv.classList.remove('show');
      }
    });
}
   
async function doSearch(query, input, sugDiv, errDiv, loadDiv) {
    sugDiv.classList.remove('show');
    errDiv.classList.remove('show');
    loadDiv.classList.add('show');
    try {
      const results = await searchLocations(query);
      if (!results.length) {
        errDiv.textContent = `No results found for "${query}". Try a different spelling or city name.`;
        errDiv.classList.add('show');
        return;
      }
      await selectLocation(results[0], input, sugDiv, errDiv, loadDiv);
    } catch(e) {
      errDiv.textContent = 'Network error. Please check your connection and try again.';
      errDiv.classList.add('show');
    } finally {
      loadDiv.classList.remove('show');
    }
}
   
async function selectLocation(location, input, sugDiv, errDiv, loadDiv) {
    sugDiv.classList.remove('show');
    errDiv.classList.remove('show');
    loadDiv.classList.add('show');
    document.getElementById('weather').classList.remove('show');
   
    const cityName = location.name;
    const regionName = [location.admin1, location.country].filter(Boolean).join(', ');
    input.value = location.name;
   
    try {
      const data = await fetchWeather(location.latitude, location.longitude);
      render(data, cityName, regionName);
   
      document.getElementById('searchScreen').style.display = 'none';
      document.getElementById('searchSection').style.display = 'block';
      document.getElementById('mainScreen').classList.add('show');
      
      document.getElementById('locationInput2').placeholder = `Search another city…`;
    } catch(e) {
      errDiv.textContent = 'Failed to fetch weather data. Please try again.';
      errDiv.classList.add('show');
      document.getElementById('searchScreen').style.display = 'flex';
      document.getElementById('searchSection').style.display = 'none';
    } finally {
      loadDiv.classList.remove('show');
    }
}

let previousScreen = 'search';
 
function showInfo() {
    previousScreen = document.getElementById('mainScreen').classList.contains('show') ? 'main' : 'search';
    document.getElementById('searchScreen').style.display = 'none';
    document.getElementById('mainScreen').classList.remove('show');
    document.getElementById('mainScreen').style.display = 'none';
    const infoScreen = document.getElementById('infoScreen');
    infoScreen.classList.add('show');
    }
 
function hideInfo() {
    document.getElementById('infoScreen').classList.remove('show');
    if (previousScreen === 'main') {
        document.getElementById('mainScreen').style.display = 'block';
        document.getElementById('mainScreen').classList.add('show');
    } else {
        document.getElementById('searchScreen').style.display = 'flex';
    }
}
   
setupSearch('locationInput1', 'searchButton1', 'suggestions1', 'error1', 'loading1');
setupSearch('locationInput2', 'searchButton2', 'suggestions2', 'error2', 'loading2');
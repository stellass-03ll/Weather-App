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
   
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
   
function formatDate(dateStr) {
    const d = new Date(dateStr);
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
   
async function searchLocations(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    return data.results || [];
}
   
async function fetchWeather(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation,is_day` +
      `&hourly=temperature_2m,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&wind_speed_unit=kmh&timezone=auto&forecast_days=5&forecast_hours=24`;
    const res = await fetch(url);
    return await res.json();
}

function renderWeather(data, locationName) {
    const c = data.current;
    const wInfo = getWeatherInfo(c.weather_code, c.is_day);
   
    document.getElementById('locationName').textContent = locationName;
    const now = new Date();
    document.getElementById('locationDate').textContent = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    document.getElementById('weatherIcon').textContent = wInfo.icon;
    document.getElementById('currTemp').textContent = Math.round(c.temperature_2m) + '°';
    document.getElementById('conditionText').textContent = wInfo.label;
   
    document.getElementById('statPrecip').textContent = c.precipitation + ' mm';
    document.getElementById('statHumid').textContent = c.relative_humidity_2m + '%';
    document.getElementById('statWind').textContent = Math.round(c.wind_speed_10m) + ' km/h';
   
    const hourlyDiv = document.getElementById('hourlyScroll');
    hourlyDiv.innerHTML = '';
    const times = data.hourly.time;
    const hourTemps = data.hourly.temperature_2m;
    const hourCodes = data.hourly.weather_code;
    const hourIsDay = data.hourly.is_day;
   
    const nowStr = now.toISOString().slice(0,13);
    let startIdx = times.findIndex(t => t.startsWith(nowStr));
    if (startIdx < 0) startIdx = 0;
   
    for (let i = startIdx; i < Math.min(startIdx + 12, times.length); i++) {
      const t = new Date(times[i]);
      const hh = t.getHours();
      const label = i === startIdx ? 'Now' : (hh === 0 ? '12 AM' : hh < 12 ? hh + ' AM' : hh === 12 ? '12 PM' : (hh-12) + ' PM');
      const wi = getWeatherInfo(hourCodes[i], hourIsDay[i]);
      const card = document.createElement('div');
      card.className = 'hour-card' + (i === startIdx ? ' active' : '');
      card.innerHTML = `<div class="hour-time">${label}</div><div class="hour-icon">${wi.icon}</div><div class="hour-temp">${Math.round(hourTemps[i])}°</div>`;
      hourlyDiv.appendChild(card);
    }
   
    const fDiv = document.getElementById('forecastRows');
    fDiv.innerHTML = '';
    const daily = data.daily;
    for (let i = 0; i < 5; i++) {
      const d = new Date(daily.time[i]);
      const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[d.getDay()];
      const wi = getWeatherInfo(daily.weather_code[i]);
      const row = document.createElement('div');
      row.className = 'forecast-row';
      row.innerHTML = `
        <div class="forecast-day">${dayLabel}</div>
        <div class="forecast-icon">${wi.icon}</div>
        <div class="forecast-range">
          <span class="range-low">${Math.round(daily.temperature_2m_min[i])}°</span>
          <div class="range-bar"></div>
          <span class="range-high">${Math.round(daily.temperature_2m_max[i])}°</span>
        </div>`;
      fDiv.appendChild(row);
    }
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
        results.forEach((r, idx) => {
          const item = document.createElement('div');
          item.className = 'suggestion-item';
          const country = [r.admin1, r.country].filter(Boolean).join(', ');
          item.innerHTML = `<span class="suggestion-city">${r.name}</span><span class="suggestion-country">${country}</span>`;
          item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            selectLocation(r, input, sugDiv, errDiv, loadDiv);
          });
          sugDiv.appendChild(item);
        });
        sugDiv.classList.add('show');
      }, 300);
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
   
    const displayName = [location.name, location.admin1, location.country].filter(Boolean).join(', ');
    input.value = location.name;
   
    try {
      const data = await fetchWeather(location.latitude, location.longitude);
      renderWeather(data, displayName);
   
      document.getElementById('searchScreen').style.display = 'none';
      document.getElementById('searchSection').style.display = 'block';
      document.getElementById('mainScreen').classList.add('show');
      
      document.getElementById('searchInput2').placeholder = `Search another city…`;
    } catch(e) {
      errDiv.textContent = 'Failed to fetch weather data. Please try again.';
      errDiv.classList.add('show');
      document.getElementById('searchScreen').style.display = 'flex';
      document.getElementById('searchSection').style.display = 'none';
    } finally {
      loadDiv.classList.remove('show');
    }
}
   
setupSearch('locationInput1', 'searchButton1', 'suggestions1', 'error1', 'loading1');
setupSearch('locationInput2', 'searchButton2', 'suggestions2', 'error2', 'loading2');
const searchForm = document.querySelector("#city-search-form");
const cityInput = document.querySelector("#city-name");
const searchResult = document.querySelector("#search-result");
const applyCity = document.querySelector("#apply-city");
const refreshButton = document.querySelector("#refresh-weather");
const applyUnitsButton = document.querySelector("#apply-units");
const cityList = document.querySelector(".city-list");

let selectedCity = null;
let units = localStorage.getItem("weatherUnits") || "celsius";
let cities = ["Київ", "Львів", "Одеса"];
const CITIES_STORAGE_KEY = "weather-cities";

const unitLabels = {
  celsius: { temperature: "°C", wind: "км/год", windApi: "kmh" },
  fahrenheit: { temperature: "°F", wind: "миль/год", windApi: "mph" }
};

function setText(selector, text) {
  document.querySelector(selector).textContent = text;
}

function saveCities() {
  localStorage.setItem(CITIES_STORAGE_KEY, JSON.stringify(cities));
}

function loadCities() {
  const text = localStorage.getItem(CITIES_STORAGE_KEY);
  if (text === null) return;

  try {
    const savedCities = JSON.parse(text);
    if (Array.isArray(savedCities)) {
      cities = savedCities;
    }
  } catch (error) {
    localStorage.removeItem(CITIES_STORAGE_KEY);
  }
}

function renderCities() {
  cityList.textContent = "";
  for (const cityName of cities) {
    const item = document.createElement("li");
    item.className = "card";

    const nameText = document.createElement("span");
    nameText.className = "city-name";
    nameText.textContent = cityName;

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-danger";
    deleteButton.type = "button";
    deleteButton.textContent = "Видалити";
    deleteButton.addEventListener("click", function () {
      deleteCity(cityName);
    });

    item.append(nameText, deleteButton);
    cityList.append(item);
  }
}

function deleteCity(cityName) {
  const index = cities.indexOf(cityName);
  if (index === -1) return;

  cities.splice(index, 1);
  saveCities();
  searchResult.textContent = `${cityName} видалено`;
  renderCities();
}

function addCity(cityName) {
  if (cities.includes(cityName)) {
    searchResult.textContent = "Таке місто уже є";
    return;
  }

  cities.push(cityName);
  saveCities();
  cityInput.value = "";
  searchResult.textContent = "";
  renderCities();
}

function formatTime(isoTime) {
  if (!isoTime) return "немає даних";
  return isoTime.slice(11, 16);
}

function windDirection(degrees) {
  if (degrees == null) return "";
  const directions = ["Пн", "Пн-Сх", "Сх", "Пд-Сх", "Пд", "Пд-Зх", "Зх", "Пн-Зх"];
  return directions[Math.round(degrees / 45) % 8];
}

function clothingAdvice(temperature, windSpeed) {
  if (temperature == null) return "Неможливо сформувати пораду";
  if (temperature < 0) return "Одягніть теплу куртку, шапку й рукавички";
  if (temperature < 10) return "Одягніть теплу куртку";
  if (temperature < 18) return windSpeed > 12
    ? "Одягніть куртку та вітрівку"
    : "Одягніть легку куртку";
  if (temperature < 26) return "Одягніться легко й зручно";
  return "Одягніть легкий одяг і не забувайте про воду";
}

async function findCity(name) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "uk");
  url.searchParams.set("format", "json");

  const response = await fetch(url);
  if (!response.ok) throw new Error("Місто знайти не вдалося");

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error("Місто не знайдено");
  }

  return data.results[0];
}

async function loadWeather(city) {
  setText("#weather-status", "Оновлюємо погоду...");

  const labels = unitLabels[units];
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", city.latitude);
  url.searchParams.set("longitude", city.longitude);
  url.searchParams.set("current", "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m");
  url.searchParams.set("daily", "sunrise,sunset");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("temperature_unit", units === "fahrenheit" ? "fahrenheit" : "celsius");
  url.searchParams.set("wind_speed_unit", labels.windApi);

  const response = await fetch(url);
  if (!response.ok) throw new Error("Не вдалося отримати прогноз");

  const data = await response.json();
  const current = data.current;
  const daily = data.daily;
  const temperature = Math.round(current.temperature_2m);
  const feelsLike = Math.round(current.apparent_temperature);
  const windSpeed = Math.round(current.wind_speed_10m);
  const pressureMmHg = current.surface_pressure
    ? Math.round(current.surface_pressure * 0.75006)
    : null;

  setText("#pogoda-title", `Погода в ${city.name}`);
  setText("#current-temperature", `${temperature > 0 ? "+" : ""}${temperature}${labels.temperature}`);
  setText("#feels-like", `Відчувається як ${feelsLike > 0 ? "+" : ""}${feelsLike}${labels.temperature}`);
  setText("#clothing-advice", clothingAdvice(temperature, windSpeed));
  setText("#wind-info", `Вітер: ${windSpeed} ${labels.wind}, ${windDirection(current.wind_direction_10m)}`);
  setText("#sunrise-info", `Схід: ${formatTime(daily.sunrise[0])}`);
  setText("#sunset-info", `Захід: ${formatTime(daily.sunset[0])}`);
  setText("#humidity-info", `Вологість: ${current.relative_humidity_2m}%`);
  setText("#pressure-info", pressureMmHg
    ? `Тиск: ${pressureMmHg} мм рт. ст.`
    : "Показники тиску та вологості недоступні");

  const cachedWeather = {
    city,
    current,
    daily,
    updatedAt: new Date().toISOString(),
    units
  };
  localStorage.setItem("weatherCache", JSON.stringify(cachedWeather));
  setText("#offline-status", `Оновлено: ${new Date().toLocaleString("uk-UA")}`);
  setText("#weather-status", "Погоду оновлено");

  return cachedWeather;
}

function renderCachedWeather() {
  const rawCache = localStorage.getItem("weatherCache");
  if (!rawCache) return;

  try {
    const cache = JSON.parse(rawCache);
    selectedCity = cache.city;
    units = cache.units || units;

    document.querySelectorAll('input[name="temperature"]').forEach((input) => {
      input.checked = input.value === units;
    });

    setText("#pogoda-title", `Погода в ${cache.city.name}`);
    setText("#offline-status", `Офлайн-режим (дані за ${new Date(cache.updatedAt).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })})`);

    const current = cache.current;
    const labels = unitLabels[units];
    const temperature = Math.round(current.temperature_2m);
    const feelsLike = Math.round(current.apparent_temperature);
    const windSpeed = Math.round(current.wind_speed_10m);

    setText("#current-temperature", `${temperature > 0 ? "+" : ""}${temperature}${labels.temperature}`);
    setText("#feels-like", `Відчувається як ${feelsLike > 0 ? "+" : ""}${feelsLike}${labels.temperature}`);
    setText("#clothing-advice", clothingAdvice(temperature, windSpeed));
    setText("#wind-info", `Вітер: ${windSpeed} ${labels.wind}, ${windDirection(current.wind_direction_10m)}`);
    setText("#sunrise-info", `Схід: ${formatTime(cache.daily.sunrise[0])}`);
    setText("#sunset-info", `Захід: ${formatTime(cache.daily.sunset[0])}`);
    setText("#humidity-info", `Вологість: ${current.relative_humidity_2m}%`);
  } catch (error) {
    localStorage.removeItem("weatherCache");
  }
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = cityInput.value.trim();

  if (!name) {
    searchResult.textContent = "Будь ласка, введіть назву міста";
    applyCity.hidden = true;
    return;
  }

  searchResult.textContent = "Шукаємо місто...";
  applyCity.hidden = true;

  try {
    const city = await findCity(name);
    selectedCity = city;
    const country = city.country || "";
    const isNewCity = !cities.includes(city.name);
    addCity(city.name);
    if (isNewCity) {
      searchResult.textContent = `${city.name}${country ? `, ${country}` : ""}`;
    }
    applyCity.hidden = false;
  } catch (error) {
    searchResult.textContent = error.message;
  }
});

applyCity.addEventListener("click", async () => {
  if (!selectedCity) return;

  try {
    await loadWeather(selectedCity);
  } catch (error) {
    setText("#weather-status", error.message);
  }
});

refreshButton.addEventListener("click", async () => {
  if (!selectedCity) return;

  try {
    await loadWeather(selectedCity);
  } catch (error) {
    setText("#weather-status", error.message);
  }
});

applyUnitsButton.addEventListener("click", async () => {
  units = document.querySelector('input[name="temperature"]:checked').value;
  localStorage.setItem("weatherUnits", units);

  if (selectedCity) {
    try {
      await loadWeather(selectedCity);
    } catch (error) {
      setText("#weather-status", error.message);
    }
  }
});

loadCities();
renderCachedWeather();
document.querySelectorAll('input[name="temperature"]').forEach((input) => {
  input.checked = input.value === units;
});

if (!selectedCity) {
  findCity("Київ")
    .then(loadWeather)
    .catch((error) => setText("#weather-status", error.message));
}

renderCities();

// Перша відповідь ШІ для сценарію US-6
const cities = ["Київ", "Львів", "Одеса"];

const cityInput = document.querySelector("#city-name");
const searchButton = document.querySelector("#search-city");
const searchMessage = document.querySelector("#search-result");
const cityList = document.querySelector("#cities");

function renderCities() {
  cityList.innerHTML = "";
  for (const cityName of cities) {
    cityList.innerHTML += "<li>" + cityName + "</li>";
  }
}

function addCity() {
  const cityName = cityInput.value;
  if (cityName === "") {
    alert("Будь ласка, введіть назву міста");
    return;
  }
  if (cities.indexOf(cityName) > 0) {
    searchMessage.textContent = "Таке місто уже є";
    return;
  }
  cities.push(cityName);
  cityInput.value = "";
  renderCities();
}

searchButton.addEventListener("click", addCity);
renderCities();

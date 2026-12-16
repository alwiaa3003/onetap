/* =====================================================================
   app.js  -  THE BRAIN OF ONETAP
   Read it from top to bottom. It follows the same order as the app:
     1. Memory        what the app remembers
     2. Screens       showing one screen at a time
     3. Location      asking the phone where you are
     4. Questions     age, who
     5. Places        asking OpenStreetMap what is nearby
     6. Interests     the chips you can tap
     7. Scoring       choosing the best place
     8. The pick      showing the suggestion card
     9. Full list     every place found, so you can choose one yourself
    10. Narrowing     what happens after "Not this"
    11. Problems      friendly error messages
    12. Pond          the water ripples in the background
    13. 3D title      the letters that turn toward your finger
    14. Start         connecting the buttons and starting up
   Sections 12 and 13 are only decoration. They are the hardest to read,
   so skip them until you are curious.
   Settings you may want to change are in config.js, not here.
   ===================================================================== */


/* ---------- 1. MEMORY ---------- */

// "state" is the app's short-term memory. It is forgotten on refresh.
const state = {
  answers: loadAnswers(),        // age, who, interests
  position: null,                // { lat, lon, accuracy } once we know it
  acceptsRough: false,           // true after "Carry on anyway" with a rough location
  typedArea: loadFromBrowser(sessionStorage, "onetap-area", null), // { name, position } if you typed one
  areas: [],                     // names of areas nearby, and where they are
  areaName: "",                  // what the map calls the area around you
  hasAnswered: false,            // true once the questions are done
  backTo: {},                    // which screen the back button returns to
  suggestion: null,              // the last suggestion, so we can come back to it
  radius: SEARCH_RADIUS,         // how far to search, in metres
  places: [],                    // every place found nearby
  filters: {},                   // follow-up answers, e.g. { setting: {label: "Indoor", ...} }
  notThisCount: 0,               // how many times "Not this" was tapped
  seenIds: new Set(loadFromBrowser(sessionStorage, "onetap-seen", [])), // never shown twice
};

// Browsers can keep small notes for a website. There are two notebooks:
//   localStorage   = kept until you clear it (your answers)
//   sessionStorage = wiped when the tab closes (the scan, places already seen)
// Private browsing can block both, so we "try" and carry on if it fails.
function loadFromBrowser(storage, name, fallback) {
  try {
    return JSON.parse(storage.getItem(name)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveToBrowser(storage, name, value) {
  try {
    storage.setItem(name, JSON.stringify(value));
  } catch {
    // Not a disaster: the app still works, it just won't remember this.
  }
}

function loadAnswers() {
  return loadFromBrowser(localStorage, "onetap-answers", {});
}

function saveAnswer(name, value) {
  state.answers[name] = value;
  saveToBrowser(localStorage, "onetap-answers", state.answers);
}


/* ---------- 2. SCREENS ---------- */

// The question screens, in order. Used for the progress dots.
const QUESTION_SCREENS = ["age", "who"];

// A short way to find something on the page by its id
function find(id) {
  return document.getElementById(id);
}

function currentScreen() {
  return document.body.dataset.screen;
}

// Hide every screen, then show the one we want. style.css slides it in.
function showScreen(name) {
  document.querySelectorAll(".screen").forEach((screen) => { screen.hidden = true; });
  const screen = find("screen-" + name);
  screen.hidden = false;
  document.body.dataset.screen = name;
  updateTopbar(name);
  window.scrollTo(0, 0);
  // Moving focus to the title makes screen readers announce the new screen
  screen.querySelector("h1, h2").focus({ preventScroll: true });
  updateEffects(name);
}

// Screens you can open from several places, such as the full list.
// We remember where you came from, for the back button.
const SIDE_SCREENS = ["area", "places"];

function openSideScreen(name) {
  state.backTo[name] = currentScreen();
  showScreen(name);
}

// The back button shows on questions and side screens, the dots only on questions
function updateTopbar(name) {
  const step = QUESTION_SCREENS.indexOf(name); // -1 means "not a question"
  const isQuestion = step !== -1;
  find("topbar").hidden = !isQuestion && !SIDE_SCREENS.includes(name);
  find("dots").hidden = !isQuestion;
  find("step").hidden = !isQuestion;
  if (!isQuestion) return;
  find("step").textContent = `Question ${step + 1} of ${QUESTION_SCREENS.length}`;
  [...find("dots").children].forEach((dot, index) => {
    dot.classList.toggle("active", index === step);
  });
}

function goBack() {
  const from = currentScreen();
  const previous = state.backTo[from];
  if (from === "who") askAge();
  else if (previous === "location") explainLocation();
  else if (previous === "pick") showPlaceCard(state.suggestion.place, state.suggestion.notice);
  else showScreen(previous ?? "welcome");
}

// Make one element with a style name and some text.
// textContent treats place names as plain text, so they can't break the page.
function makeElement(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// Make one of the line icons stored at the top of index.html
function makeIcon(name) {
  const box = document.createElement("template");
  box.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
  return box.content.firstChild;
}

// Write a headline. The part between *stars* becomes pink italics.
function setHeadline(id, text) {
  const parts = text.split("*"); // "How *far* is it" becomes "How ", "far", " is it"
  find(id).replaceChildren(...parts.map((part, index) => (index === 1 ? makeElement("em", "", part) : part)));
}

// Fill a box with glass option cards. onChoose runs when one is tapped.
function showOptions(boxId, options, selectedValue, onChoose) {
  const cards = options.map((option) => {
    const card = makeElement("button", "option glass");
    card.type = "button";
    card.setAttribute("aria-pressed", String(option.value === selectedValue));
    const words = makeElement("span", "option-words", option.label);
    if (option.detail) words.append(makeElement("small", "", option.detail));
    card.append(makeIcon(option.icon), words);
    card.addEventListener("click", () => {
      cards.forEach((other) => other.setAttribute("aria-pressed", String(other === card)));
      onChoose(option);
    });
    return card;
  });
  find(boxId).replaceChildren(...cards);
}


/* ---------- 3. LOCATION ---------- */

// Start was tapped. Location comes before the questions, because the map can be
// slow: this way the search runs while you answer.
async function start() {
  state.hasAnswered = false;
  const isShared = state.typedArea || recentPosition() || await isLocationAllowed();
  if (isShared) startLookingEarly();
  rippleThen("start-button", isShared ? askAge : explainLocation);
}

async function isLocationAllowed() {
  try {
    const permission = await navigator.permissions.query({ name: "geolocation" });
    return permission.state === "granted";
  } catch {
    return false; // some browsers can't tell us, so just explain
  }
}

// Say why we need the location before the browser shows its own "Allow?" box
function explainLocation() {
  find("location-button").textContent = "Share my location";
  showScreen("location");
}

// Runs when you tap "Share my location"
async function shareLocation() {
  find("location-button").textContent = "Finding you...";
  let problem = null;
  try {
    await getPosition();
  } catch (error) {
    problem = error.message;
  }
  if (currentScreen() !== "location") return; // ignore an accidental double tap
  if (problem) showProblem(problem);
  else carryOn();
}

// We know where to look now, so go on from where you were
function carryOn() {
  if (state.hasAnswered) {
    scan();
  } else {
    startLookingEarly();
    askAge();
  }
}

// "Try again" after a location problem: forget the old position and ask again
function retryLocation() {
  lastPosition = null;
  if (state.hasAnswered) {
    scan();
  } else {
    explainLocation();
    shareLocation();
  }
}

// "Carry on anyway" after the warning about a rough position
function acceptRoughLocation() {
  state.acceptsRough = true;
  carryOn();
}

// Remember where you are for a few minutes, so the browser isn't asked twice
let lastPosition = null; // { position, time }

function recentPosition() {
  const isUsable = lastPosition && Date.now() - lastPosition.time < LOCATION_KEEP
    && !isTooRough(lastPosition.position);
  return isUsable ? lastPosition.position : null;
}

function isTooRough(position) {
  return position.accuracy > ROUGH_LOCATION && !state.acceptsRough;
}

// Where should we look? An area you typed wins over what the device says.
async function getPosition() {
  if (state.typedArea) return state.typedArea.position;
  const recent = recentPosition();
  if (recent) return recent;
  const position = await askBrowserForPosition();
  lastPosition = { position, time: Date.now() };
  if (isTooRough(position)) throw new Error("location-rough");
  return position;
}

// Ask for a precise position first (GPS on a phone). If that doesn't work,
// take a rough one. getPosition() complains when it is too rough to trust.
async function askBrowserForPosition() {
  try {
    return await askBrowserOnce({ enableHighAccuracy: true, timeout: LOCATION_TIMEOUT });
  } catch (error) {
    if (error.message === "location-denied") throw error;
    return askBrowserOnce({ timeout: LOCATION_TIMEOUT, maximumAge: 60000 });
  }
}

// A Promise means "I'll have the answer in a moment", and "await" waits for it
function askBrowserOnce(settings) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("location-unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }),
      (error) => reject(new Error(error.code === 1 ? "location-denied" : "location-unavailable")),
      settings,
    );
  });
}

// Devices can be wrong about where you are, so you can also type your area
function askArea() {
  find("area-input").value = state.answers.area ?? ""; // remembered from last time
  find("area-message").textContent = "";
  find("area-options").replaceChildren();
  openSideScreen("area");
}

// Look up what you typed, then show the matches so you can tap the right one
async function submitArea(event) {
  event.preventDefault(); // stop the browser from reloading the page
  const text = find("area-input").value.trim();
  if (!text) {
    find("area-message").textContent = "Please type an area first.";
    return;
  }
  find("area-options").replaceChildren();
  find("area-message").textContent = "Looking it up...";
  find("area-search-button").disabled = true;
  try {
    const areas = await searchAreas(text);
    saveAnswer("area", text);
    find("area-message").textContent = areas.length > 0
      ? "Tap the right one."
      : "We couldn't find that. Check the spelling, or add the city.";
    showOptions("area-options", areas, null, chooseArea);
  } catch (error) {
    console.warn("Area search failed:", error.message);
    find("area-message").textContent = "The address search isn't answering. Check your internet and try again.";
  } finally {
    find("area-search-button").disabled = false;
  }
}

async function searchAreas(text) {
  const address = `${AREA_SEARCH}?lang=en&limit=6&q=${encodeURIComponent(text)}`;
  const response = await fetch(address, { signal: AbortSignal.timeout(LOCATION_TIMEOUT) });
  if (!response.ok) throw new Error("status " + response.status);
  const result = await response.json();
  const areas = result.features.map((match) => describeMatch(match, text));
  // The same spot can be listed twice. Keep the first of each.
  return areas.filter((area, index) => index === areas.findIndex(
    (other) => other.label === area.label && other.detail === area.detail,
  ));
}

// Turn one address match into an option card: a name, and where that is
function describeMatch({ geometry, properties }, text) {
  const { name, street, district, city, state: region, country } = properties;
  const label = name ?? street ?? text;
  const around = [street, district, city, region, country].filter((part) => part && part !== label);
  const [lon, lat] = geometry.coordinates; // this service puts lon first
  return { label, detail: [...new Set(around)].join(", "), icon: "pin", position: { lat, lon, accuracy: 0 } };
}

function chooseArea(area) {
  setTypedArea({ name: area.label, position: area.position });
  carryOn();
}

function useDeviceLocation() {
  setTypedArea(null);
  retryLocation();
}

function setTypedArea(area) {
  state.typedArea = area;
  state.radius = SEARCH_RADIUS;
  saveToBrowser(sessionStorage, "onetap-area", area);
}

// Distance in metres between two points, as the crow flies.
// This is a well-known recipe called the "haversine formula".
function distanceBetween(a, b) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;
  const latGap = toRadians(b.lat - a.lat);
  const lonGap = toRadians(b.lon - a.lon);
  const h = Math.sin(latGap / 2) ** 2
    + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(lonGap / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}


/* ---------- 4. QUESTIONS ---------- */

function askAge() {
  find("age-input").value = state.answers.age ?? DEFAULT_AGE; // remembered from last time
  find("age-error").textContent = "";
  // Written from config.js, so the note stays true if you change the limits
  find("age-note").textContent = `Bars and nightlife unlock at ${AGE_RULES.alcohol.minAge}. Games and arcades at ${AGE_RULES.adult.minAge}.`;
  showScreen("age");
}

function changeAge(amount) {
  const age = Math.round(Number(find("age-input").value)) + amount;
  find("age-input").value = Math.min(MAX_AGE, Math.max(MIN_AGE, age));
  find("age-error").textContent = "";
}

// A tap changes the age by one. Holding the button down keeps it going.
function connectAgeButton(id, amount) {
  const button = find(id);
  let timer;
  let wasHeld = false;
  button.addEventListener("pointerdown", () => {
    wasHeld = false;
    timer = setTimeout(() => {
      wasHeld = true;
      timer = setInterval(() => changeAge(amount), 80);
    }, 400);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((name) => {
    button.addEventListener(name, () => { clearTimeout(timer); clearInterval(timer); });
  });
  button.addEventListener("click", () => {
    if (!wasHeld) changeAge(amount);
    wasHeld = false;
  });
}

function submitAge(event) {
  event.preventDefault(); // stop the browser from reloading the page
  const age = Number(find("age-input").value);
  const isValid = Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;
  if (!isValid) {
    find("age-error").textContent = `Please use a whole number from ${MIN_AGE} to ${MAX_AGE}.`;
    return;
  }
  saveAnswer("age", age);
  askWho();
}

// Pick one card, then the button wakes up
function askWho() {
  find("who-button").disabled = !state.answers.who;
  showOptions("who-options", WHO_OPTIONS, state.answers.who, (option) => {
    saveAnswer("who", option.value);
    find("who-button").disabled = false;
  });
  showScreen("who");
}


/* ---------- 5. PLACES ---------- */

const MAX_DOTS = 18; // dots drawn on the radar, however many places there are

// The scan you see: show the radar, wait for the places, then show the count
async function scan() {
  state.hasAnswered = true;
  prepareScanScreen();
  try {
    const shortWait = wait(SHORTEST_SCAN); // so the radar doesn't just flash by
    const { position, found } = await findPlaces();
    state.position = position;
    state.places = preparePlaces(found.places);
    state.areas = found.areas;
    state.areaName = state.typedArea?.name ?? describeArea(found.areas);
    await shortWait;
    showFound();
  } catch (error) {
    showProblem(error.message);
  }
}

// Start looking for places, or join the search that is already running
let searchInProgress = null;
function findPlaces() {
  searchInProgress ??= lookForPlaces().finally(() => { searchInProgress = null; });
  return searchInProgress;
}

async function lookForPlaces() {
  setScanMessage("Finding where you are. If your browser asks, tap Allow.");
  const position = await getPosition();
  setScanMessage("Looking for good places around you...");
  return { position, found: await getPlaces(position, state.radius) };
}

// Look for places quietly while you answer the questions
function startLookingEarly() {
  findPlaces().catch(() => {}); // if it fails, scan() tries again and explains
}

function prepareScanScreen() {
  find("radar").replaceChildren(makeElement("span", "radar-you"));
  find("scan-count").hidden = true;
  find("scan-button").hidden = true;
  find("wrong-area-button").hidden = true;
  showScreen("scan");
}

function setScanMessage(text) {
  find("scan-message").textContent = text;
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

// Use the saved scan if it is still good. Otherwise ask the map servers.
// Either way you get { places, areas }: places to go, and names of areas nearby.
async function getPlaces(position, radius) {
  const saved = loadFromBrowser(sessionStorage, "onetap-scan", null);
  const settings = JSON.stringify([CATEGORIES, RESTRICTED_TAGS]); // rescan if you edit config.js
  const isStillGood = saved?.found && saved.radius === radius && saved.settings === settings
    && distanceBetween(saved.position, position) < CACHE_DISTANCE;
  if (isStillGood) return saved.found;

  const found = await fetchPlaces(position, radius);
  saveToBrowser(sessionStorage, "onetap-scan", { position, radius, settings, found });
  return found;
}

// Ask all the map servers at nearly the same time and use the first good answer.
// It is like phoning four shops at once instead of waiting on hold with one.
async function fetchPlaces(position, radius) {
  if (!navigator.onLine) throw new Error("offline");
  const query = buildQuery(position, radius);
  const stop = new AbortController(); // a switch that cancels every request
  const slowTimer = setTimeout(
    () => setScanMessage("Still looking. The free map servers are busy right now..."),
    SLOW_MESSAGE_AFTER,
  );
  const calls = serversBestFirst().map(
    (server, index) => keepAsking(server, query, index * HEAD_START, stop.signal),
  );
  try {
    const winner = await Promise.race([...calls, giveUpLater()]);
    saveToBrowser(localStorage, "onetap-server", winner.server);
    return winner.found;
  } finally {
    clearTimeout(slowTimer);
    stop.abort(); // we have an answer (or gave up), so cancel the others
  }
}

// The server that answered last time goes first
function serversBestFirst() {
  const lastWinner = loadFromBrowser(localStorage, "onetap-server", null);
  const others = MAP_SERVERS.filter((server) => server !== lastWinner);
  return MAP_SERVERS.includes(lastWinner) ? [lastWinner, ...others] : others;
}

// Ask one server again and again until it answers or we are told to stop.
// The pause in between keeps us from pestering a server that is struggling.
async function keepAsking(server, query, headStart, stopSignal) {
  await wait(headStart);
  while (!stopSignal.aborted) {
    try {
      return { server, found: await askMapServer(server, query, stopSignal) };
    } catch (error) {
      if (!stopSignal.aborted) console.warn("Map server failed:", server, error.message);
    }
    await wait(RETRY_PAUSE);
  }
  return null; // another server already won, so nobody is waiting for this
}

async function giveUpLater() {
  await wait(MAP_GIVE_UP);
  throw new Error(navigator.onLine ? "map-failed" : "offline");
}

// Write one question, in the map's own language, covering every category.
// nwr = points, outlines and groups. around = within this many metres of you.
// ["name"] skips places with no name.
function buildQuery(position, radius) {
  const valuesByKey = {}; // ends up like { amenity: ["cafe", "bar"], shop: ["books"] }
  CATEGORIES.flatMap((category) => category.tags).forEach((tag) => {
    valuesByKey[tag.key] ??= [];
    valuesByKey[tag.key].push(tag.value);
  });
  const area = `(around:${radius},${position.lat.toFixed(5)},${position.lon.toFixed(5)})`;
  const lines = Object.entries(valuesByKey).map(
    ([key, values]) => `nwr["${key}"~"^(${values.join("|")})$"]["name"]${area};`,
  );
  // Also ask what the areas around you are called, so you can spot a wrong location
  lines.push(`node["place"~"^(town|village|hamlet|suburb|quarter|neighbourhood)$"]["name"]${area};`);
  const seconds = Math.round(MAP_GIVE_UP / 1000); // the server should give up when we do
  return `[out:json][timeout:${seconds}];(${lines.join("")});out center;`;
}

async function askMapServer(server, query, stopSignal) {
  const response = await fetch(server, {
    method: "POST",
    body: new URLSearchParams({ data: query }),
    signal: stopSignal, // lets us cancel it
  });
  if (!response.ok) throw new Error("status " + response.status);
  const result = await response.json(); // fails if we were sent an error page
  // A busy server can say "OK" but leave a note that it gave up half-way
  if (result.remark?.includes("error")) throw new Error(result.remark);
  return { places: tidyPlaces(result.elements), areas: tidyAreas(result.elements) };
}

function tidyAreas(elements) {
  return elements
    .filter((element) => element.tags?.place && element.lat !== undefined)
    .map((element) => ({ name: element.tags["name:en"] ?? element.tags.name, lat: element.lat, lon: element.lon }));
}

// The two nearest area names: "Shoreditch and Hoxton". Can be empty.
function describeArea(areas) {
  const names = sortByDistance(areas, state.position).map((area) => area.name);
  return [...new Set(names)].slice(0, 2).join(" and ");
}

function sortByDistance(spots, from) {
  return [...spots].sort((a, b) => distanceBetween(from, a) - distanceBetween(from, b));
}

// Turn the map's long answer into a short, clean list
function tidyPlaces(elements) {
  const tidy = new Map(); // a Map keeps one entry per key, so doubles disappear
  for (const element of elements) {
    const tags = element.tags ?? {};
    const point = element.center ?? element; // big places have a centre point
    const match = findCategory(tags);
    const isPrivate = tags.access === "private" || tags.access === "no";
    if (!tags.name || !match || isPrivate || point.lat === undefined) continue;

    // Same name and category in nearly the same spot = the same place
    const key = [tags.name, match.category.id, point.lat.toFixed(3), point.lon.toFixed(3)].join("|");
    if (tidy.has(key)) continue;
    tidy.set(key, {
      id: key,
      name: tags.name,
      lat: point.lat,
      lon: point.lon,
      categoryId: match.category.id,
      setting: match.tag.setting ?? match.category.setting,
      ageRules: findAgeRules(tags, match.category),
    });
  }
  return [...tidy.values()];
}

// Which category does a place belong to? The first match in config.js wins.
function findCategory(tags) {
  for (const category of CATEGORIES) {
    const tag = category.tags.find((wanted) => tags[wanted.key] === wanted.value);
    if (tag) return { category, tag };
  }
  return null;
}

// Collect every age rule that applies: the category's, plus the safety net
function findAgeRules(tags, category) {
  const extraRules = RESTRICTED_TAGS
    .filter((restricted) => tags[restricted.key] === restricted.value)
    .map((restricted) => restricted.rule);
  return [category.ageRule, ...extraRules];
}

// Add the distance from you, and the full category details, to each place
function preparePlaces(rawPlaces) {
  return rawPlaces.map((place) => {
    const distance = distanceBetween(state.position, place); // in a straight line
    return {
      ...place,
      distance,
      roadDistance: guessRoadDistance(distance),
      category: CATEGORIES.find((category) => category.id === place.categoryId),
    };
  });
}

// Roads bend, so the real trip is longer than a straight line. This guess comes
// from comparing 22 trips around Delhi with Google Maps: very short trips are about
// a third longer, most city trips about double, and long trips a bit less than that.
function guessRoadDistance(straight) {
  const cityGuess = straight * (1.3 + 0.7 * Math.min(1, straight / 1000));
  const longGuess = straight * 1.4 + 2000;
  return Math.min(cityGuess, longGuess);
}

// Every age rule on the place must be satisfied
function isAllowed(place) {
  return place.ageRules.every((name) => {
    const rule = AGE_RULES[name];
    const isOldEnough = state.answers.age >= rule.minAge;
    const isHiddenForFamily = rule.hideForFamily && state.answers.who === "family";
    return isOldEnough && !isHiddenForFamily;
  });
}

// Show the real count, and a dot for some of the places
function showFound() {
  const found = state.places.filter(isAllowed);
  if (found.length === 0) {
    showProblem(state.radius < WIDER_SEARCH_RADIUS ? "nothing-nearby" : "nothing-nearby-wide");
    return;
  }
  stopRepeatingRipples();
  showPlaceDots(found);
  find("scan-count").textContent = found.length.toLocaleString();
  find("scan-count").hidden = false;
  setScanMessage(`${found.length === 1 ? "place" : "places"} near ${state.areaName || "you"}`);
  find("scan-button").hidden = false;
  find("wrong-area-button").hidden = false;
  drawScene(); // in case the layout moved and the rings need to follow
}

// The dots are real: each one sits in the true direction and distance from you
function showPlaceDots(places) {
  const gap = Math.max(1, Math.floor(places.length / MAX_DOTS)); // take a spread, not just the first few
  const some = places.filter((place, index) => index % gap === 0).slice(0, MAX_DOTS);
  const eastShrink = Math.cos((state.position.lat * Math.PI) / 180); // the globe narrows toward the poles
  some.forEach((place, index) => {
    const angle = Math.atan2(place.lat - state.position.lat, (place.lon - state.position.lon) * eastShrink);
    const reach = Math.min(1, place.distance / state.radius) * 48; // percent of the radar's width
    const dot = makeElement("span", "radar-dot");
    dot.style.left = `${50 + Math.cos(angle) * reach}%`;
    dot.style.top = `${50 - Math.sin(angle) * reach}%`;
    dot.style.animationDelay = `${index * 80}ms`; // so they pop in one by one
    find("radar").append(dot);
  });
}


/* ---------- 6. INTERESTS ---------- */

// Only categories that exist nearby AND are allowed for this person,
// each with how many there are
function availableCategories() {
  const allowed = state.places.filter(isAllowed);
  return CATEGORIES
    .map((category) => ({ ...category, count: allowed.filter((place) => place.categoryId === category.id).length }))
    .filter((category) => category.count > 0);
}

// The chosen categories that are available. Nothing chosen = everything.
function chosenCategoryIds() {
  const available = availableCategories().map((category) => category.id);
  const chosen = available.filter((id) => state.answers.interests?.includes(id));
  return chosen.length > 0 ? chosen : available;
}

function askInterests() {
  resetNarrowing();
  find("interest-chips").replaceChildren(...availableCategories().map(makeChip));
  updateInterestNote();
  showScreen("interests");
}

function makeChip(category) {
  const chip = makeElement("button", "chip glass", category.label);
  chip.type = "button";
  chip.dataset.id = category.id;
  chip.dataset.count = category.count;
  chip.append(makeElement("span", "chip-count", category.count.toLocaleString()));
  const minAge = AGE_RULES[category.ageRule].minAge;
  if (minAge > 0) chip.append(makeElement("span", "chip-age", `${minAge}+`));
  chip.setAttribute("aria-pressed", String(Boolean(state.answers.interests?.includes(category.id))));
  chip.addEventListener("click", () => {
    const isOn = chip.getAttribute("aria-pressed") === "true";
    chip.setAttribute("aria-pressed", String(!isOn));
    updateInterestNote();
  });
  return chip;
}

function pressedChips() {
  return [...document.querySelectorAll('.chip[aria-pressed="true"]')];
}

function updateInterestNote() {
  const total = pressedChips().reduce((sum, chip) => sum + Number(chip.dataset.count), 0);
  find("interest-note").textContent = total === 0
    ? "Tap as many as you like. Pick none and we'll choose from everything."
    : `${total.toLocaleString()} ${total === 1 ? "place" : "places"} to choose from. We'll pick one.`;
  const listSize = total || state.places.filter(isAllowed).length;
  find("interests-list-button").textContent = `Or choose from the full list (${listSize.toLocaleString()})`;
}

function saveInterests() {
  saveAnswer("interests", pressedChips().map((chip) => chip.dataset.id));
}

function submitInterests() {
  saveInterests();
  showNextResult();
}


/* ---------- 7. SCORING ---------- */

// Places that are allowed, not seen yet, in the chosen interests,
// and that pass every follow-up answer so far
function getCandidates() {
  const chosenIds = chosenCategoryIds();
  const filters = activeFilters().map((filter) => filter.option);
  return state.places.filter((place) => isAllowed(place)
    && !state.seenIds.has(place.id)
    && chosenIds.includes(place.categoryId)
    && filters.every((option) => option.fits(place)));
}

// Add up the points for one place. The weights are in config.js.
// categoryLuck is a random number from 0 to 1 for each category.
function scorePlace(place, categoryLuck) {
  const { who, bestHours } = place.category;
  const whoPoints = who[state.answers.who] * SCORE_WEIGHTS.who;
  const timePoints = isGoodTime(bestHours) ? SCORE_WEIGHTS.timeOfDay : 0;
  // If you said "Anywhere", being close stops mattering
  const goesAnywhere = state.filters.distance?.option.value === "anywhere";
  const closenessPoints = goesAnywhere ? 0 : (1 - place.distance / state.radius) * SCORE_WEIGHTS.closeness;
  // Most of the luck belongs to the category, the rest to the place itself.
  // Otherwise 400 restaurants would get 400 lucky rolls and nearly always win.
  const luck = categoryLuck[place.categoryId] * 0.8 + Math.random() * 0.2;
  const randomPoints = luck * SCORE_WEIGHTS.random;
  return whoPoints + timePoints + closenessPoints + randomPoints;
}

// Is it currently between these two hours?
function isGoodTime(bestHours) {
  if (!bestHours) return false;
  const [from, to] = bestHours;
  const now = new Date().getHours();
  const crossesMidnight = from > to; // for example 19 to 2
  return crossesMidnight ? now >= from || now < to : now >= from && now < to;
}

// Score every candidate, sort from best to worst, and take the top few.
// Anything taken is marked as seen, so it can't come up again.
function takeBestPlaces(howMany) {
  const categoryLuck = {};
  CATEGORIES.forEach((category) => { categoryLuck[category.id] = Math.random(); });
  const best = getCandidates()
    .map((place) => ({ place, score: scorePlace(place, categoryLuck) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, howMany)
    .map((scored) => scored.place);
  markAsSeen(best);
  return best;
}

function markAsSeen(places) {
  places.forEach((place) => state.seenIds.add(place.id));
  saveToBrowser(sessionStorage, "onetap-seen", [...state.seenIds]);
}


/* ---------- 8. THE PICK ---------- */

// Show one card, or the short list after enough "Not this" taps
function showNextResult() {
  const notice = relaxFiltersIfEmpty();
  if (getCandidates().length === 0) {
    showProblem(state.radius < WIDER_SEARCH_RADIUS ? "seen-everything" : "seen-everything-wide");
  } else if (state.notThisCount >= NOT_THIS_LIMIT) {
    showList(notice);
  } else {
    showPick(notice);
  }
}

function showPick(notice) {
  const [place] = takeBestPlaces(1);
  state.suggestion = { place, notice };
  showPlaceCard(place, notice);
}

// The card for one place: our suggestion, or one you tapped in the full list
function showPlaceCard(place, notice, isFromList = false) {
  showNotice("pick-notice", notice);
  find("pick-tag").textContent = describeTag(place);
  setHeadline("pick-name", accentLastWord(place.name));
  find("pick-reason").textContent = describeReason(place);
  find("pick-directions").href = directionsLink(place);
  find("not-this-button").hidden = isFromList;
  find("pick-list-button").hidden = isFromList;
  find("back-to-list-button").hidden = !isFromList;
  showScreen("pick");
}

// "Blue Door Cafe" becomes "Blue Door *Cafe*" (stars mean pink italics)
function accentLastWord(name) {
  const words = name.replaceAll("*", "").trim().split(/\s+/);
  const last = words.pop();
  return [...words, `*${last}*`].join(" ");
}

function showList(notice) {
  const places = takeBestPlaces(LIST_SIZE);
  setHeadline("list-title", places.length === 1 ? "One *left*" : `Your top *${places.length}*`);
  showNotice("list-notice", notice);
  find("place-list").replaceChildren(...places.map(makeListItem));
  showScreen("list");
}

function makeListItem(place) {
  const link = makeElement("a", "option glass");
  link.href = directionsLink(place);
  link.target = "_blank";
  link.rel = "noopener";
  const words = makeElement("span", "option-words", place.name);
  words.append(makeElement("small", "", describeTag(place)));
  link.append(makeIcon("pin"), words);
  return link;
}

function showNotice(id, text) {
  find(id).textContent = text;
  find(id).hidden = text === "";
}

// Opens Google Maps with the place's name, marked at its exact spot.
// With the name alone, Google can pick another branch of the same shop.
// With the spot alone, it says "Dropped pin". The last part of the link,
// after "data=", is Google's own shorthand: 1d is the longitude, 2d the latitude.
function directionsLink(place) {
  const area = nearestArea(place);
  const label = [place.name, area].filter(Boolean).join(", ").replaceAll("/", " ");
  // Phones have GPS, so start from your live position. Computers are often
  // wrong about where you are, so there we start from the spot OneTap used.
  const isPhone = window.matchMedia("(pointer: coarse)").matches; // a finger, not a mouse
  const start = isPhone ? "My+Location" : `${state.position.lat},${state.position.lon}`;
  const startCode = isPhone ? "!4m10!4m9!1m1!4e1" : "!4m9!4m8!1m0";
  const spotCode = `!1m5!1m1!1s0x0:0x0!2m2!1d${place.lon}!2d${place.lat}`;
  const travelCode = isWalkable(place) ? "!3e2" : "!3e0"; // on foot, or by car
  return `https://www.google.com/maps/dir/${start}/${encodeURIComponent(label)}/data=${startCode}${spotCode}${travelCode}`;
}

// The name of the area a place is in, or "" if the map doesn't say
function nearestArea(place) {
  const [nearest] = sortByDistance(state.areas, place);
  return nearest && distanceBetween(nearest, place) < AREA_REACH ? nearest.name : "";
}

// Walking distance, judged by road
function isWalkable(place) {
  return place.roadDistance < 1000;
}

// We can only guess the road distance, so we round it: "about 400 m", "about 4 km"
function describeDistance(metres) {
  if (metres < 950) return `about ${Math.max(50, Math.round(metres / 50) * 50)} m`;
  return `about ${Math.round(metres / 500) / 2} km`;
}

// Builds: "Cafes · about 400 m walk" or "Cafes · about 4 km from Koramangala"
function describeTag(place) {
  const distance = describeDistance(place.roadDistance);
  let ending = isWalkable(place) ? "walk" : "away";
  if (state.typedArea) ending = `from ${state.typedArea.name}`;
  return `${place.category.label} · ${distance} ${ending}`;
}

function describeCloseness(metres) {
  if (metres < 1000) return "close by";
  if (metres < 7000) return "a short ride away";
  return "worth the trip";
}

// Builds: "Laid-back cafe close by, near Hoxton. Good for a solo evening."
function describeReason(place) {
  const { who } = state.answers;
  const area = nearestArea(place);
  const where = describeCloseness(place.roadDistance) + (area ? `, near ${area}` : "");
  const occasion = who === "solo" ? `a solo ${timeOfDayWord()}` : addArticle(timeOfDayWord());
  const company = { solo: "", friends: " with friends", partner: " with your partner", family: " with the family" }[who];
  return `${place.category.phrase} ${where}. Good for ${occasion}${company}.`;
}

// "evening" becomes "an evening", "night" becomes "a night"
function addArticle(word) {
  return `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
}

function timeOfDayWord() {
  const hour = new Date().getHours();
  if (hour < 5) return "night";
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  if (hour < 21) return "evening";
  return "night";
}


/* ---------- 9. FULL LIST ---------- */

// Every place we found, nearest first. You can search it, filter it, and tap one.
let listedPlaces = []; // the places that match right now
let rowsShown = 0;     // how many of them are on the page
let listScroll = 0;    // how far down you were, for when you come back

function openPlaces() {
  if (currentScreen() === "interests") saveInterests();
  find("places-search").value = "";
  fillKindMenu();
  updatePlaces();
  openSideScreen("places");
}

// The menu: everything, your interests, then each category that exists nearby
function fillKindMenu() {
  const available = availableCategories();
  const chosenIds = chosenCategoryIds();
  const chosen = available.filter((category) => chosenIds.includes(category.id));
  const hasInterests = chosen.length < available.length;
  const addUp = (categories) => categories.reduce((sum, category) => sum + category.count, 0);
  const kinds = [
    { label: "Everything", value: "everything", count: addUp(available) },
    ...(hasInterests ? [{ label: "My interests", value: "interests", count: addUp(chosen) }] : []),
    ...available.map((category) => ({ label: category.label, value: category.id, count: category.count })),
  ];
  find("places-kind").replaceChildren(...kinds.map(
    (kind) => new Option(`${kind.label} (${kind.count.toLocaleString()})`, kind.value),
  ));
  find("places-kind").value = hasInterests ? "interests" : "everything";
}

// Runs when the list opens, and each time you type or change the menu
function updatePlaces() {
  const kind = find("places-kind").value;
  const words = simplify(find("places-search").value);
  const ids = kind === "interests" ? chosenCategoryIds() : [kind];
  listedPlaces = state.places
    .filter((place) => isAllowed(place)
      && (kind === "everything" || ids.includes(place.categoryId))
      && simplify(place.name).includes(words))
    .sort((a, b) => a.distance - b.distance);
  const total = listedPlaces.length;
  const near = state.areaName ? ` near ${state.areaName}` : "";
  find("places-count").textContent = total === 0
    ? "No places match. Try another word or kind."
    : `${total.toLocaleString()} ${total === 1 ? "place" : "places"}${near}. Nearest first.`;
  rowsShown = 0;
  find("places-rows").replaceChildren();
  showMoreRows();
}

// A thousand rows at once would make a phone slow, so we add a few at a time
function showMoreRows() {
  const next = listedPlaces.slice(rowsShown, rowsShown + LIST_PAGE);
  find("places-rows").append(...next.map(makePlaceRow));
  rowsShown += next.length;
  find("places-more").hidden = rowsShown >= listedPlaces.length;
}

function makePlaceRow(place) {
  const row = makeElement("button", "place-row");
  row.type = "button";
  const words = makeElement("span", "option-words", place.name);
  words.append(makeElement("small", "", describeTag(place)));
  row.append(words);
  row.addEventListener("click", () => choosePlace(place));
  return row;
}

function choosePlace(place) {
  listScroll = window.scrollY;
  markAsSeen([place]); // you have seen it, so we won't suggest it later
  showPlaceCard(place, "", true);
}

function returnToPlaces() {
  showScreen("places");
  window.scrollTo(0, listScroll);
}

// "Café" and "cafe" should match, so drop capitals and accents
function simplify(text) {
  return text.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}


/* ---------- 10. NARROWING ("Not this") ---------- */

function resetNarrowing() {
  state.filters = {};
  state.notThisCount = 0;
}

// "Not this": count it, ask the next unanswered question, then pick again
function notThis() {
  state.notThisCount += 1;
  const question = FOLLOW_UPS.find((followUp) => !(followUp.id in state.filters));
  if (question) {
    askFollowUp(question);
  } else {
    showNextResult(); // every question is already answered
  }
}

function askFollowUp(question) {
  const number = FOLLOW_UPS.indexOf(question) + 1;
  find("followup-step").textContent = `Narrowing it down · ${number} of ${FOLLOW_UPS.length}`;
  find("followup-bar").style.width = `${(number / FOLLOW_UPS.length) * 100}%`;
  setHeadline("followup-question", question.question);
  showOptions("followup-options", question.options, null, (option) => {
    state.filters[question.id] = { option, isOn: true };
    showNextResult();
  });
  showScreen("followup");
}

// "Doesn't matter" and "Anywhere" have no "fits" rule, so they filter nothing
function activeFilters() {
  return Object.values(state.filters).filter((filter) => filter.isOn && filter.option.fits);
}

// If nothing fits, switch off the newest filter until something does.
// The question still counts as answered, so it won't be asked twice.
// Returns a message for the user, or "" if nothing had to change.
function relaxFiltersIfEmpty() {
  const relaxed = [];
  while (getCandidates().length === 0 && activeFilters().length > 0) {
    const newest = activeFilters().at(-1);
    newest.isOn = false;
    relaxed.push(`"${newest.option.label}"`);
  }
  if (relaxed.length === 0) return "";
  return `Nothing new matched ${relaxed.join(" and ")}, so we dropped that and kept looking.`;
}


/* ---------- 11. PROBLEMS ---------- */

// Every problem has friendly words and a button that does something useful.
// "second" is an optional second button.
const PROBLEMS = {
  "location-denied": {
    icon: "lock", title: "We can't see *where* you are",
    text: "Location is blocked for this site. Tap the icon next to the web address, find Location, and choose Allow. On iPhone, also check Settings > Privacy & Security > Location Services. Then try again.",
    button: "Try again", action: retryLocation,
    second: "Type my area instead", secondAction: askArea,
  },
  "location-unavailable": {
    icon: "pin", title: "We couldn't *find* you",
    text: "Check that location is switched on for your device. Being near a window helps too. Then try again.",
    button: "Try again", action: retryLocation,
    second: "Type my area instead", secondAction: askArea,
  },
  "location-rough": {
    icon: "pin", title: "We only know *roughly* where you are",
    text: "Your device could be wrong by a kilometre or more. Type your area, and we'll look there instead.",
    button: "Type my area", action: askArea,
    second: "Carry on anyway", secondAction: acceptRoughLocation,
  },
  "offline": {
    icon: "offline", title: "You're *offline*",
    text: "OneTap needs the internet to look up places. Check your Wi-Fi or mobile data, then try again.",
    button: "Try again", action: scan,
  },
  "map-failed": {
    icon: "hours", title: "The map isn't *answering*",
    text: "This usually isn't your phone or your internet. OneTap uses free, shared map servers, and none of them answered. It can take a few minutes to clear, sometimes a few hours.",
    button: "Try again", action: scan,
  },
  "nothing-nearby": {
    icon: "anywhere", title: "Nothing *nearby*",
    text: "The map doesn't list any suitable places close to you. Let's look further out.",
    button: "Search wider", action: scanWider,
    second: "Type my area", secondAction: askArea,
  },
  "nothing-nearby-wide": {
    icon: "anywhere", title: "*Still* nothing nearby",
    text: "We searched further out and the map still has no suitable places. Try again when you're somewhere else.",
    button: "Try again", action: scan,
    second: "Start over", secondAction: startOver,
  },
  "seen-everything": {
    icon: "flag", title: "That's *everything*",
    text: "You've seen every match nearby. Look further out, or add more interests.",
    button: "Search wider", action: scanWider,
    second: "Change interests", secondAction: askInterests,
  },
  "seen-everything-wide": {
    icon: "flag", title: "That's *everything*",
    text: "You've seen every match, even further out. Try adding more interests.",
    button: "Change interests", action: askInterests,
    second: "Start over", secondAction: startOver,
  },
  // Used if something unexpected goes wrong
  "unknown": {
    icon: "any", title: "Something went *wrong*",
    text: "Sorry about that. Trying again usually fixes it.",
    button: "Try again", action: scan,
  },
};

function showProblem(name) {
  const problem = PROBLEMS[name] ?? PROBLEMS.unknown;
  if (problem === PROBLEMS.unknown) console.error("Unexpected problem:", name);
  find("problem-icon").replaceChildren(makeIcon(problem.icon));
  setHeadline("problem-title", problem.title);
  find("problem-text").textContent = problem.text;
  find("problem-button").textContent = problem.button;
  find("problem-button").onclick = problem.action;
  find("problem-second-button").hidden = !problem.second;
  find("problem-second-button").textContent = problem.second ?? "";
  find("problem-second-button").onclick = problem.secondAction ?? null;
  showScreen("problem");
}

function scanWider() {
  state.radius = WIDER_SEARCH_RADIUS;
  scan();
}




/* ---------- 12. POND (decoration) ----------
   A sheet of pretend water behind the whole app. It is a grid of tiny squares,
   and each square remembers how high the water is. Many times a second, every
   square is updated from its four neighbours, and that alone makes waves.   */

// True when the person has asked their device for less movement
const prefersLessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const MOST_SQUARES = 130000; // keeps big monitors from working too hard
const WATER_FADE = 0.984;    // closer to 1 = waves last longer
const RINGS = {              // screens that show rings, and what they go around
  welcome: { around: "start-button", sizes: [1.28, 1.62, 2.02, 2.5] },
  scan:    { around: "radar",        sizes: [0.25, 0.5, 0.75, 1] },
};

const pond = {
  canvas: find("pond"),
  scale: 0.5,      // half resolution: faster, and water is soft anyway
  width: 0,
  height: 0,
  now: null,       // water height of every square
  before: null,    // the same, one moment earlier
  scene: null,     // the picture lying under the water (the rings)
  isMoving: false,
  lastPaint: 0,
  repeatTimer: null,
};

// Called on every screen change
function updateEffects(name) {
  drawScene();
  stopRepeatingRipples();
  const isSearching = name === "scan" && find("scan-button").hidden;
  if (isSearching) startRepeatingRipples("radar", 1100);
  if (name === "welcome") {
    startRepeatingRipples("start-button", 3600);
    startTitle();
  }
}

function setUpPond() {
  const { offsetWidth, offsetHeight } = pond.canvas; // its size on the page
  pond.scale = Math.min(0.5, Math.sqrt(MOST_SQUARES / (offsetWidth * offsetHeight)));
  pond.width = Math.round(offsetWidth * pond.scale);
  pond.height = Math.round(offsetHeight * pond.scale);
  pond.canvas.width = pond.width;
  pond.canvas.height = pond.height;
  pond.now = new Float32Array(pond.width * pond.height);
  pond.before = new Float32Array(pond.width * pond.height);
  drawScene();
}

// The middle of an element. We add up offsets instead of asking for its
// position on screen, because the screen may still be sliding in.
function centreOf(id) {
  const element = find(id);
  let x = element.offsetWidth / 2;
  let y = element.offsetHeight / 2 - window.scrollY;
  for (let box = element; box; box = box.offsetParent) {
    x += box.offsetLeft;
    y += box.offsetTop;
  }
  return { x, y, size: element.offsetWidth };
}

// Draw the rings that lie under the water
function drawScene() {
  if (!pond.width) return;
  const paper = document.createElement("canvas");
  paper.width = pond.width;
  paper.height = pond.height;
  const pen = paper.getContext("2d");
  const rings = RINGS[currentScreen()];
  if (rings) {
    const { x, y, size } = centreOf(rings.around);
    pen.scale(pond.scale, pond.scale);
    pen.lineWidth = 2.5;
    rings.sizes.forEach((ringSize, index) => {
      pen.strokeStyle = `rgba(31, 168, 155, ${0.75 - index * 0.15})`;
      pen.beginPath();
      pen.arc(x, y, (size / 2) * ringSize, 0, Math.PI * 2);
      pen.stroke();
    });
  }
  pond.scene = pen.getImageData(0, 0, pond.width, pond.height);
  if (!pond.isMoving) pond.canvas.getContext("2d").putImageData(pond.scene, 0, 0);
}

// Push the water down in a soft round dent, then let it move
function dropRipple(id, strength = 26) {
  if (prefersLessMotion.matches || document.hidden) return;
  const { x, y } = centreOf(id);
  const centreX = Math.round(x * pond.scale);
  const centreY = Math.round(y * pond.scale);
  const reach = 9;
  for (let row = centreY - reach; row <= centreY + reach; row++) {
    for (let column = centreX - reach; column <= centreX + reach; column++) {
      const isInside = row > 0 && column > 0 && row < pond.height - 1 && column < pond.width - 1;
      const farness = ((row - centreY) ** 2 + (column - centreX) ** 2) / (reach * 3);
      if (isInside) pond.now[row * pond.width + column] -= strength * Math.exp(-farness);
    }
  }
  if (!pond.isMoving) {
    pond.isMoving = true;
    requestAnimationFrame(animatePond);
  }
}

function startRepeatingRipples(id, everyMilliseconds) {
  dropRipple(id);
  pond.repeatTimer = setInterval(() => dropRipple(id), everyMilliseconds);
}

function stopRepeatingRipples() {
  clearInterval(pond.repeatTimer);
}

// Runs about 60 times a second while there are waves, then stops by itself.
// The browser also pauses it whenever the page is in the background.
function animatePond(time) {
  if (time - pond.lastPaint > 14) {
    pond.lastPaint = time;
    moveWater();
    const highestWave = moveWater(); // twice, so the waves travel faster
    if (highestWave < 0.06) {
      calmPond();
      return;
    }
    paintWater();
  }
  requestAnimationFrame(animatePond);
}

function calmPond() {
  pond.isMoving = false;
  pond.now.fill(0);
  pond.before.fill(0);
  pond.canvas.getContext("2d").putImageData(pond.scene, 0, 0);
}

// New height = (sum of the four neighbours / 2 - previous height) * fade
function moveWater() {
  const { width, height, now, before } = pond;
  let highest = 0;
  for (let row = 1; row < height - 1; row++) {
    for (let i = row * width + 1; i < (row + 1) * width - 1; i++) {
      const neighbours = now[i - 1] + now[i + 1] + now[i - width] + now[i + width];
      before[i] = (neighbours / 2 - before[i]) * WATER_FADE;
      const size = Math.abs(before[i]); // dips count as much as peaks
      if (size > highest) highest = size;
    }
  }
  pond.now = before; // swap: the new heights become "now"
  pond.before = now;
  return highest;
}

// Where the water slopes, look at the scene slightly to the side (so the rings
// bend), then add a little light or shade
function paintWater() {
  const { width, height, now, scene } = pond;
  const context = pond.canvas.getContext("2d");
  const picture = context.createImageData(width, height);
  const from = new Uint32Array(scene.data.buffer); // one number per square
  const to = new Uint32Array(picture.data.buffer);
  for (let row = 1; row < height - 1; row++) {
    for (let i = row * width + 1; i < (row + 1) * width - 1; i++) {
      const slopeX = now[i - 1] - now[i + 1];
      const slopeY = now[i - width] - now[i + width];
      if (Math.abs(slopeX) + Math.abs(slopeY) < 0.02) { // flat water: just copy
        to[i] = from[i];
        continue;
      }
      const column = Math.min(width - 1, Math.max(0, (i % width) + Math.round(slopeX * 5)));
      const line = Math.min(height - 1, Math.max(0, row + Math.round(slopeY * 5)));
      to[i] = from[line * width + column];
      shadeSquare(picture.data, i * 4, (slopeX + slopeY) * 60);
    }
  }
  context.putImageData(picture, 0, 0);
}

// Mix in white on the sunny side of a wave, teal on the shady side.
// Each square is four numbers: red, green, blue and how solid it is (0 to 255).
function shadeSquare(data, at, light) {
  const strength = Math.abs(light);
  const amount = (0.45 * strength) / (strength + 130); // strong waves level off softly
  const tint = light > 0 ? [255, 255, 255] : [31, 168, 155];
  const oldSolid = data[at + 3] / 255;
  const solid = amount + oldSolid * (1 - amount);
  if (solid === 0) return;
  for (let colour = 0; colour < 3; colour++) {
    const old = data[at + colour] * oldSolid * (1 - amount);
    data[at + colour] = (tint[colour] * amount + old) / solid;
  }
  data[at + 3] = solid * 255;
}

// Ripple first, then move on, so the tap can be seen landing in the water
async function rippleThen(id, nextStep) {
  const screen = currentScreen();
  dropRipple(id, 42);
  if (!prefersLessMotion.matches) await wait(260);
  if (currentScreen() === screen) nextStep(); // ignore an accidental double tap
}


/* ---------- 13. 3D TITLE (decoration) ----------
   Each letter is a stack of copies, each one slightly further back.
   Seen from an angle, the stack looks like one solid block.            */

const LETTER_LAYERS = 18;
const MOST_TURN = 32; // degrees
const title = { letters: [], pointer: null, lastTouch: 0, isRunning: false };

function buildTitle() {
  const letters = [..."OneTap"].map((character, index) => {
    const letter = makeElement("span", index < 3 ? "letter" : "letter letter-italic");
    letter.setAttribute("aria-hidden", "true"); // the h1 already has a readable label
    for (let layer = LETTER_LAYERS - 1; layer >= 0; layer--) {
      const copy = makeElement("span", layer === 0 ? "face" : "side", character);
      copy.style.transform = `translateZ(${-layer * 1.2}px)`;
      letter.append(copy);
    }
    return letter;
  });
  find("title").replaceChildren(...letters);
  title.letters = letters.map((element) => ({ element, turnX: 0, turnY: 0 }));
}

function followPointer(event) {
  title.pointer = { x: event.clientX, y: event.clientY };
  title.lastTouch = performance.now();
}

function startTitle() {
  if (title.isRunning) return;
  title.isRunning = true;
  requestAnimationFrame(animateTitle);
}

// Stops as soon as you leave the welcome screen
function animateTitle(time) {
  if (currentScreen() !== "welcome" || prefersLessMotion.matches) {
    title.isRunning = false;
    return;
  }
  const isIdle = !title.pointer || time - title.lastTouch > 2500;
  title.letters.forEach((letter, index) => {
    const goal = isIdle ? idleTurn(time, index) : turnToward(letter.element, title.pointer);
    letter.turnX += (goal.x - letter.turnX) * 0.09; // move only part of the way: smooth
    letter.turnY += (goal.y - letter.turnY) * 0.09;
    letter.element.style.transform = `rotateX(${letter.turnX}deg) rotateY(${letter.turnY}deg)`;
  });
  requestAnimationFrame(animateTitle);
}

// A slow sway, each letter slightly behind the one before
function idleTurn(time, index) {
  const beat = time / 1100 - index * 0.35;
  return { x: 12 + Math.cos(beat) * 6, y: Math.sin(beat) * 22 };
}

function turnToward(element, pointer) {
  const { x, y } = { x: element.offsetLeft + element.offsetWidth / 2, y: element.offsetTop + element.offsetHeight / 2 };
  const line = find("title").getBoundingClientRect();
  const limit = (degrees) => Math.max(-MOST_TURN, Math.min(MOST_TURN, degrees));
  return {
    x: limit(-(pointer.y - line.top - y) * 0.12),
    y: limit((pointer.x - line.left - x) * 0.18),
  };
}


/* ---------- 14. START ---------- */

function startOver() {
  resetNarrowing();
  state.radius = SEARCH_RADIUS;
  showScreen("welcome");
}

// Connect each button to the function it should run
function connectButtons() {
  find("back-button").addEventListener("click", goBack);
  find("start-button").addEventListener("click", start);
  find("location-button").addEventListener("click", shareLocation);
  find("type-area-button").addEventListener("click", askArea);
  find("wrong-area-button").addEventListener("click", askArea);
  find("area-form").addEventListener("submit", submitArea);
  find("device-location-button").addEventListener("click", useDeviceLocation);
  connectAgeButton("age-minus", -1);
  connectAgeButton("age-plus", 1);
  find("age-form").addEventListener("submit", submitAge);
  find("who-button").addEventListener("click", scan);
  find("scan-button").addEventListener("click", askInterests);
  find("find-button").addEventListener("click", () => rippleThen("find-button", submitInterests));
  find("interests-list-button").addEventListener("click", openPlaces);
  find("pick-list-button").addEventListener("click", openPlaces);
  find("top-list-button").addEventListener("click", openPlaces);
  find("back-to-list-button").addEventListener("click", returnToPlaces);
  find("places-search").addEventListener("input", updatePlaces);
  find("places-kind").addEventListener("change", updatePlaces);
  find("places-more").addEventListener("click", showMoreRows);
  find("not-this-button").addEventListener("click", notThis);
  find("none-button").addEventListener("click", notThis);
  find("restart-button").addEventListener("click", startOver);
}

function connectEffects() {
  window.addEventListener("pointermove", followPointer);
  window.addEventListener("pointerdown", followPointer);
  window.addEventListener("resize", setUpPond);
  window.addEventListener("scroll", drawScene, { passive: true });
  // The bending glass works only in Chrome, Edge and other Chromium browsers
  if (window.chrome || navigator.userAgentData) document.documentElement.classList.add("can-bend");
}

connectButtons();
connectEffects();
buildTitle();
setUpPond();
showScreen("welcome");

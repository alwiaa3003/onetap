/* =====================================================================
   config.js  -  THE SETTINGS FILE
   Everything you are likely to want to change lives here.
   You do not need to touch app.js to change ages, categories or wording.

   Tip: after editing, save the file and refresh the page in your browser.
   If the page goes blank, you probably deleted a comma or a quote mark.
   ===================================================================== */


/* ---------- 1. AGE RULES ----------
   minAge         = the youngest age that may see these places
   hideForFamily  = true means "never show when Family is chosen"        */
const AGE_RULES = {
  everyone: { minAge: 0,  hideForFamily: false },
  alcohol:  { minAge: 21, hideForFamily: true },
  adult:    { minAge: 18, hideForFamily: true },
};

/* Safety net. If a place carries ANY of these map tags, the rule applies
   to it, even when it also belongs to a harmless category.
   Example: a restaurant that is also tagged as a casino becomes 18+.    */
const RESTRICTED_TAGS = [
  { key: "amenity", value: "bar",                 rule: "alcohol" },
  { key: "amenity", value: "pub",                 rule: "alcohol" },
  { key: "amenity", value: "nightclub",           rule: "alcohol" },
  { key: "amenity", value: "biergarten",          rule: "alcohol" },
  { key: "shop",    value: "wine",                rule: "alcohol" },
  { key: "shop",    value: "alcohol",             rule: "alcohol" },
  { key: "amenity", value: "casino",              rule: "adult" },
  { key: "amenity", value: "gambling",            rule: "adult" },
  { key: "amenity", value: "hookah_lounge",       rule: "adult" },
  { key: "amenity", value: "stripclub",           rule: "adult" },
  { key: "leisure", value: "amusement_arcade",    rule: "adult" },
  { key: "leisure", value: "adult_gaming_centre", rule: "adult" },
  { key: "shop",    value: "erotic",              rule: "adult" },
];


/* ---------- 2. CATEGORIES ----------
   id         a short unique name (letters only, no spaces)
   label      the text on the button
   phrase     used in the reason line: "Laid-back cafe close by..."
   tags       which OpenStreetMap tags belong here (key = value)
              A tag can have its own "setting" if it differs from the rest.
   setting    "indoor", "outdoor" or "both"
   budget     0 = free, 1 = cheap, 2 = treat myself
   hours      [shortest, longest] time people usually spend there
   ageRule    a name from AGE_RULES above. This sets the minimum age.
   vibe       0 (bad match) to 3 (perfect match) for each vibe
   who        0 to 3 for each kind of company
   bestHours  [from, to] on the 24-hour clock. Gets bonus points then.
              Leave it out if any time is fine.

   If a place fits two categories, the one higher up this list wins.     */
const CATEGORIES = [
  {
    id: "cafes", label: "Cafes", phrase: "Laid-back cafe",
    tags: [{ key: "amenity", value: "cafe" }],
    setting: "indoor", budget: 1, hours: [0.5, 2], ageRule: "everyone",
    vibe: { chill: 3, active: 0, social: 2, adventurous: 1 },
    who:  { solo: 3, friends: 2, partner: 3, family: 1 },
    bestHours: [7, 12],
  },
  {
    id: "restaurants", label: "Restaurants", phrase: "Sit-down restaurant",
    tags: [{ key: "amenity", value: "restaurant" }],
    setting: "indoor", budget: 2, hours: [1, 3], ageRule: "everyone",
    vibe: { chill: 2, active: 0, social: 3, adventurous: 1 },
    who:  { solo: 1, friends: 3, partner: 3, family: 3 },
    bestHours: [18, 22],
  },
  {
    id: "fastfood", label: "Street food", phrase: "Quick bite",
    tags: [{ key: "amenity", value: "fast_food" }],
    setting: "indoor", budget: 1, hours: [0.25, 1], ageRule: "everyone",
    vibe: { chill: 1, active: 1, social: 2, adventurous: 2 },
    who:  { solo: 2, friends: 3, partner: 1, family: 2 },
    bestHours: [12, 14],
  },
  {
    id: "icecream", label: "Ice cream", phrase: "Ice cream stop",
    tags: [{ key: "amenity", value: "ice_cream" }],
    setting: "indoor", budget: 1, hours: [0.25, 1], ageRule: "everyone",
    vibe: { chill: 3, active: 0, social: 2, adventurous: 1 },
    who:  { solo: 1, friends: 2, partner: 3, family: 3 },
    bestHours: [14, 20],
  },
  {
    id: "parks", label: "Parks & gardens", phrase: "Green space",
    tags: [{ key: "leisure", value: "park" }, { key: "leisure", value: "garden" }],
    setting: "outdoor", budget: 0, hours: [0.5, 6], ageRule: "everyone",
    vibe: { chill: 3, active: 2, social: 1, adventurous: 1 },
    who:  { solo: 3, friends: 2, partner: 3, family: 3 },
    bestHours: [16, 19],   // a simple "around sunset" window
  },
  {
    id: "museums", label: "Museums & galleries", phrase: "Museum or gallery",
    tags: [{ key: "tourism", value: "museum" }, { key: "tourism", value: "gallery" }],
    setting: "indoor", budget: 1, hours: [1, 5], ageRule: "everyone",
    vibe: { chill: 2, active: 1, social: 1, adventurous: 2 },
    who:  { solo: 3, friends: 1, partner: 2, family: 2 },
    bestHours: [10, 16],
  },
  {
    id: "cinemas", label: "Cinemas", phrase: "Cinema",
    tags: [{ key: "amenity", value: "cinema" }],
    setting: "indoor", budget: 1, hours: [2, 3], ageRule: "everyone",
    vibe: { chill: 3, active: 0, social: 2, adventurous: 0 },
    who:  { solo: 2, friends: 3, partner: 3, family: 3 },
    bestHours: [17, 23],
  },
  {
    id: "theatres", label: "Theatres", phrase: "Theatre",
    tags: [{ key: "amenity", value: "theatre" }],
    setting: "indoor", budget: 2, hours: [2, 3], ageRule: "everyone",
    vibe: { chill: 2, active: 0, social: 2, adventurous: 2 },
    who:  { solo: 1, friends: 2, partner: 3, family: 2 },
    bestHours: [17, 21],
  },
  {
    id: "sports", label: "Sports & fitness", phrase: "Sports spot",
    tags: [
      { key: "leisure", value: "pitch", setting: "outdoor" },
      { key: "leisure", value: "fitness_centre" },
      { key: "leisure", value: "sports_centre" },
    ],
    setting: "indoor", budget: 1, hours: [1, 4], ageRule: "everyone",
    vibe: { chill: 0, active: 3, social: 2, adventurous: 2 },
    who:  { solo: 2, friends: 3, partner: 1, family: 2 },
  },
  {
    id: "sights", label: "Views & attractions", phrase: "Local sight",
    tags: [
      { key: "tourism", value: "viewpoint", setting: "outdoor" },
      { key: "tourism", value: "attraction" },
    ],
    setting: "both", budget: 0, hours: [0.5, 5], ageRule: "everyone",
    vibe: { chill: 2, active: 2, social: 1, adventurous: 3 },
    who:  { solo: 2, friends: 3, partner: 3, family: 3 },
    bestHours: [15, 19],
  },
  {
    id: "worship", label: "Places of worship", phrase: "Peaceful place of worship",
    tags: [{ key: "amenity", value: "place_of_worship" }],
    setting: "indoor", budget: 0, hours: [0.5, 1], ageRule: "everyone",
    vibe: { chill: 3, active: 0, social: 1, adventurous: 1 },
    who:  { solo: 3, friends: 1, partner: 1, family: 3 },
    bestHours: [7, 11],
  },
  {
    id: "shopping", label: "Shopping & markets", phrase: "Place to browse and shop",
    tags: [{ key: "shop", value: "mall" }, { key: "amenity", value: "marketplace", setting: "outdoor" }],
    setting: "indoor", budget: 1, hours: [1, 6], ageRule: "everyone",
    vibe: { chill: 1, active: 1, social: 3, adventurous: 2 },
    who:  { solo: 1, friends: 3, partner: 2, family: 3 },
    bestHours: [11, 19],
  },
  {
    id: "books", label: "Books & libraries", phrase: "Bookish hideout",
    tags: [{ key: "shop", value: "books" }, { key: "amenity", value: "library" }],
    setting: "indoor", budget: 0, hours: [0.5, 3], ageRule: "everyone",
    vibe: { chill: 3, active: 0, social: 0, adventurous: 1 },
    who:  { solo: 3, friends: 1, partner: 2, family: 2 },
    bestHours: [10, 17],
  },
  {
    id: "games", label: "Games & arcades", phrase: "Arcade",
    tags: [{ key: "leisure", value: "amusement_arcade" }],
    setting: "indoor", budget: 1, hours: [1, 4], ageRule: "adult",
    vibe: { chill: 1, active: 2, social: 3, adventurous: 2 },
    who:  { solo: 1, friends: 3, partner: 2, family: 3 },
    bestHours: [14, 22],
  },
  {
    id: "bars", label: "Bars & nightlife", phrase: "Night-out spot",
    tags: [
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
      { key: "amenity", value: "nightclub" },
    ],
    setting: "indoor", budget: 2, hours: [1, 5], ageRule: "alcohol",
    vibe: { chill: 1, active: 1, social: 3, adventurous: 2 },
    who:  { solo: 1, friends: 3, partner: 2, family: 0 },
    bestHours: [19, 2],    // 7 pm until 2 am
  },
];


/* ---------- 3. THE QUESTIONS ----------
   A word between *stars* is shown in pink italics.
   "icon" is the name of a drawing near the top of index.html.           */
const MIN_AGE = 10;
const MAX_AGE = 99;
const DEFAULT_AGE = 24;

/* "value" must match the names used in the category scores above
   (who: solo, friends...   vibe: chill, active...).                     */
const WHO_OPTIONS = [
  { value: "solo",    label: "Solo",    icon: "solo" },
  { value: "friends", label: "Friends", icon: "friends" },
  { value: "partner", label: "Partner", icon: "partner" },
  { value: "family",  label: "Family",  icon: "family" },
];

const VIBE_OPTIONS = [
  { value: "chill",       label: "Chill",       icon: "chill" },
  { value: "active",      label: "Active",      icon: "active" },
  { value: "social",      label: "Social",      icon: "social" },
  { value: "adventurous", label: "Adventurous", icon: "adventurous" },
];

/* Asked one at a time, in this order, after each "Not this" tap.
   "fits" decides whether a place passes: it must come out true.
   (=== means "is exactly", || means "or", <= means "at most")
   An option without "fits" lets every place through.                    */
const FOLLOW_UPS = [
  {
    id: "setting", question: "Indoor or *outdoor?*",
    options: [
      { value: "indoor",  label: "Indoor",         icon: "indoor",  fits: (place) => place.setting === "indoor"  || place.setting === "both" },
      { value: "outdoor", label: "Outdoor",        icon: "outdoor", fits: (place) => place.setting === "outdoor" || place.setting === "both" },
      { value: "any",     label: "Doesn't matter", icon: "any" },
    ],
  },
  {
    id: "distance", question: "How *far* will you go?",
    options: [
      { value: "walk",     label: "Walkable",   detail: "Under 1 km", icon: "walk", fits: (place) => place.distance < 1000 },
      { value: "ride",     label: "Short ride", detail: "Under 5 km", icon: "ride", fits: (place) => place.distance < 5000 },
      { value: "anywhere", label: "Anywhere",   detail: "Distance doesn't matter", icon: "anywhere" },
    ],
  },
  {
    id: "budget", question: "What's the *budget?*",
    options: [
      { value: "free",  label: "Free",         icon: "free",  fits: (place) => place.category.budget === 0 },
      { value: "cheap", label: "Cheap",        icon: "cheap", fits: (place) => place.category.budget <= 1 },
      { value: "treat", label: "Treat myself", icon: "treat", fits: (place) => place.category.budget === 2 },
    ],
  },
  {
    id: "time", question: "How *long* do you have?",
    options: [
      { value: "hour",  label: "About an hour", icon: "hour",  fits: (place) => place.category.hours[0] <= 1 },
      { value: "hours", label: "A few hours",   icon: "hours", fits: (place) => place.category.hours[1] >= 2 },
      { value: "day",   label: "The whole day", icon: "day",   fits: (place) => place.category.hours[1] >= 4 },
    ],
  },
];

/* After this many "Not this" taps, show a short list instead of guessing */
const NOT_THIS_LIMIT = 3;
const LIST_SIZE = 3;


/* ---------- 4. SEARCHING THE MAP ---------- */
const SEARCH_RADIUS = 3000;        // metres around you
const WIDER_SEARCH_RADIUS = 10000; // used only by the "Search wider" button
const LOCATION_TIMEOUT = 10000;    // milliseconds (10000 = 10 seconds)
const ROUGH_LOCATION = 1000;       // warn if your position could be off by more than this (metres)
const LOCATION_KEEP = 180000;      // remember where you are for this long (3 minutes)
const MAP_GIVE_UP = 60000;         // stop looking if no map server has answered by now
const HEAD_START = 300;            // gap between asking one map server and asking the next
const RETRY_PAUSE = 3000;          // pause before re-asking a server that failed
const SLOW_MESSAGE_AFTER = 7000;   // when to show the "still looking" message
const SHORTEST_SCAN = 1500;        // keep the ripples on screen at least this long
const LIST_PAGE = 40;              // rows added to the full list at a time
const CACHE_DISTANCE = 300;        // reuse the last scan if you moved less than this (metres)

/* Free map servers. All of them are asked, and the first good answer wins.
   That means each of them may receive the location. Delete a line to
   stop using that server.                                               */
const MAP_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

/* Finds an area you type, like "Shoreditch, London". Photon is free and needs
   no key. Its owners ask for fair use, so we only search when you tap Find it. */
const AREA_SEARCH = "https://photon.komoot.io/api/";


/* ---------- 5. SCORING ----------
   Bigger number = matters more when choosing a place.                   */
const SCORE_WEIGHTS = {
  vibe: 2,        // multiplied by the category's vibe score (0 to 3)
  who: 1,         // multiplied by the category's who score (0 to 3)
  timeOfDay: 2,   // added when the current time is inside bestHours
  closeness: 2,   // full points next door, fading to zero at the search edge
  random: 2,      // a little luck, so you don't always get the same answer
};

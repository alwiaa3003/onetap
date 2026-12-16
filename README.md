# OneTap

Two quick questions, one tap, one good thing to do near you.

OneTap is a small website made of plain HTML, CSS and JavaScript. There is nothing to install and no account or key to set up.

| File | What it does |
| --- | --- |
| `index.html` | The words and buttons on every screen |
| `style.css` | Colours, sizes and animations |
| `config.js` | **The settings: age limits, categories, questions, search distance** |
| `app.js` | The code that makes it work |
| `icon.png` | The icon shown on a phone's home screen |

## Run it on your computer

Double-clicking `index.html` isn't reliable, because browsers may block location for files opened that way. Use a small local server instead.

1. Install [Python](https://www.python.org/downloads/) if you don't have it. On Windows, tick "Add Python to PATH" during setup.
2. Open a terminal **in the OneTap folder**. On Windows, open the folder in File Explorer, right-click an empty area and choose "Open in Terminal".
3. Type this and press Enter:

   ```
   python -m http.server 8000
   ```

   On a Mac, type `python3` instead of `python`.
4. Open <http://localhost:8000> in your browser.
5. To stop the server, click the terminal and press Ctrl + C.

**See it phone-sized:** in Chrome, press F12, then Ctrl + Shift + M (Cmd + Shift + M on a Mac).

**On a real phone:** put it on GitHub Pages first (next section). Phones only share location with secure `https://` sites, and the local server isn't one.

## Put it online with GitHub Pages

This is free and gives you a secure link that works on your phone.

1. Create an account at [github.com](https://github.com) and sign in.
2. Click **+** at the top right, then **New repository**.
3. Name it `onetap`, choose **Public**, and click **Create repository**.
4. On the next page, click **uploading an existing file**.
5. Drag in `index.html`, `style.css`, `app.js`, `config.js`, `icon.png` and `README.md`. Drag the files themselves, not the folder around them.
6. Click **Commit changes**.
7. Open **Settings** (in the row of tabs at the top), then **Pages** in the left menu.
8. Under **Branch**, choose `main` and `/ (root)`, then click **Save**.
9. Wait a minute or two and refresh the page. Your link appears at the top, like `https://your-username.github.io/onetap/`.

**To update it later:** choose **Add file > Upload files** in your repository, drag in the changed files and commit. The site updates within a few minutes. If you still see the old version, refresh the page.

**To add it to your home screen:** open the link on your phone. On iPhone, use Safari's Share button, then **Add to Home Screen**. On Android, use Chrome's menu, then **Add to Home screen**.

## Change the age limits

Open `config.js` and find `AGE_RULES` near the top:

```js
const AGE_RULES = {
  everyone: { minAge: 0,  hideForFamily: false },
  alcohol:  { minAge: 21, hideForFamily: true },
  adult:    { minAge: 18, hideForFamily: true },
};
```

To make bars 18+, change `21` to `18` and save. The note on the age screen and the tags on the chips update themselves.

- `alcohol` covers bars, pubs, nightclubs and wine shops.
- `adult` covers casinos, gaming lounges, arcades and adult venues.
- `hideForFamily: true` hides those places whenever "Family" is chosen, whatever the age.

> **Please note:** the age is self-reported. OneTap doesn't check it, so it isn't real age verification. Legal drinking ages also vary by country and state, so set the limits to match where your users are.

## Change the categories

Each category is one block in the `CATEGORIES` list in `config.js`. The comment above the list explains every line.

- **Rename one:** change its `label`.
- **Remove one:** delete its whole block, from `{` to `},`.
- **Add one:** copy a block, paste it below another, and change the details. Every block needs its own `id`.

Wine shops and casinos have age rules but no category yet, so they don't appear. This block would add casinos for adults:

```js
  {
    id: "casinos", label: "Casinos", phrase: "Casino",
    tags: [{ key: "amenity", value: "casino" }],
    setting: "indoor", budget: 2, hours: [1, 5], ageRule: "adult",
    who:  { solo: 1, friends: 3, partner: 2, family: 0 },
    bestHours: [19, 2],
  },
```

The [OpenStreetMap wiki](https://wiki.openstreetmap.org/wiki/Map_features) lists all the tags you can use.

**If the page stops working after an edit,** you most likely lost a comma, bracket or quote mark. Press F12 and open the **Console** tab to see the line number.

## How it picks a place

Every nearby place gets points for suiting who you're with, for suiting the time of day, for being close, and a little for luck. The highest score wins. You can change how much each one counts in `SCORE_WEIGHTS` in `config.js`.

Prefer to choose for yourself? **Choose from the full list** shows every place found, nearest first. You can search it by name or show one kind of place.

## Good to know

- **Privacy:** your answers stay in your browser. Your location is sent to the public OpenStreetMap search services listed under `MAP_SERVERS` in `config.js`, so they can find places. This happens before the questions, as soon as you share it, so the search can run while you answer. If you allowed location on an earlier visit, it happens when you tap Start. If you type your area instead, the words you type are sent to [Photon](https://photon.komoot.io), a free OpenStreetMap search, when you tap **Find it**. **Take me there** opens Google Maps with the name and spot of the place you chose and, on a computer, your starting point. The fonts load from Google Fonts. OneTap has no server and no tracking.
- **The location comes from your device.** Phones are usually accurate. Computers often guess from Wi-Fi or the internet connection, and can be wrong by several kilometres. OneTap shows the area it thinks you're in, and warns you when the position could be more than 1 km off. If it's wrong, tap **Wrong area? Type yours**. You can change the 1 km limit with `ROUGH_LOCATION` in `config.js`. On a computer, **Take me there** starts the route from the same spot OneTap used. On a phone, Google Maps uses your live position.
- **Opening hours aren't checked,** so look before you travel.
- **Distances are guesses.** OneTap measures in a straight line, then adds extra because roads bend. Google Maps shows the exact distance.
- **The map servers are free and shared.** OneTap asks all of them together and uses the first good answer. A scan can take anywhere from a few seconds to a minute, depending on how busy they are. If you see "The map isn't answering", try again later. It can occasionally last a few hours.
- **The map is made by volunteers,** so some places may be missing or closed. Anyone can fix them at [openstreetmap.org](https://www.openstreetmap.org).
- **The bending glass effect** only shows in Chrome, Edge and similar browsers. Others show plain frosted glass.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

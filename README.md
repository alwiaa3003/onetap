# OneTap

**Try it here: https://alwiaa3003.github.io/onetap/**

You're free, you want to go out, and you've spent half an hour scrolling through maps without picking anything. OneTap picks for you.

Tell it your age and who's coming along, and it finds what's around you and suggests one place. Not feeling it? Tap **Not this** and it'll ask something quick, like indoor or outdoor, then try again. After three of those it gives up guessing and shows you its top three.

If you'd rather decide for yourself, there's a full list of everything it found, nearest first. You can search it by name or stick to one kind of place, like cafes or parks.

It works best on your phone.

## A few honest warnings

**Scans can be slow.** OneTap runs on free map servers that lots of people share. Sometimes a scan takes a few seconds, sometimes close to a minute. If you get "The map isn't answering", give it a while and try again.

**Laptops are bad at knowing where they are.** Most don't have GPS, so they guess, and the guess can be kilometres off. If OneTap shows the wrong area, tap **Wrong area? Type yours** and tell it where you are.

**Distances are rough.** OneTap measures a straight line and adds some extra because roads bend. Tap **Take me there** and Google Maps will give you the real number.

**Check that it's open.** OneTap doesn't know opening hours. The map is also made by volunteers, so now and then a place will have closed or be missing. If you spot one, you can [fix it yourself](https://www.openstreetmap.org/fixthemap).

## What happens to your data

There's no account, no tracking and no OneTap server. Your answers stay in your browser.

Your location does have to go somewhere, though, or there'd be nothing to search. Here's who gets what:

- **Free OpenStreetMap search servers** get your location so they can look up places. This happens as soon as you share it, while you're still answering the questions. If you've allowed location before, it happens when you tap Start. The servers are listed under `MAP_SERVERS` in `config.js`.
- **[Photon](https://photon.komoot.io)** gets the words you type if you enter your area by hand.
- **Google Maps** opens when you tap **Take me there**, with the place you picked. On a computer, it also gets your starting point.
- **Google Fonts** supplies the fonts.

## Make it your own

Nearly everything you'd want to change is in `config.js`, and the comments explain each setting.

| File | What's in it |
| --- | --- |
| `config.js` | Age limits, categories, search distance and scoring |
| `index.html` | The words and buttons on each screen |
| `style.css` | Colours, sizes and animations |
| `app.js` | The code that runs it all |
| `icon.png` | The icon you get if you add it to your home screen |

### Age limits

Look for `AGE_RULES` near the top of `config.js`:

```js
const AGE_RULES = {
  everyone: { minAge: 0,  hideForFamily: false },
  alcohol:  { minAge: 21, hideForFamily: true },
  adult:    { minAge: 18, hideForFamily: true },
};
```

`alcohol` covers places like bars, pubs and nightclubs. `adult` covers things like arcades, gaming lounges and casinos. Both are hidden when someone picks Family, whatever their age.

Want bars at 18? Change the `21` to `18` and save. The labels in the app update by themselves.

OneTap takes people's word for their age, so please don't treat this as real age verification. Drinking ages also change from place to place, so set the limits to match yours.

### Categories

Each kind of place is one block in the `CATEGORIES` list. Change its `label` to rename it, or delete the whole block to remove it. To add a new one, copy a block, give it its own `id` and edit the rest. For example, this adds casinos:

```js
  {
    id: "casinos", label: "Casinos", phrase: "Casino",
    tags: [{ key: "amenity", value: "casino" }],
    setting: "indoor", budget: 2, hours: [1, 5], ageRule: "adult",
    who:  { solo: 1, friends: 3, partner: 2, family: 0 },
    bestHours: [19, 2],
  },
```

The `tags` come from OpenStreetMap, and [its wiki](https://wiki.openstreetmap.org/wiki/Map_features) lists them all.

If the page breaks after an edit, it's almost always a missing comma, bracket or quote mark. Press F12 and check the **Console** tab, which tells you the line.

### How it chooses

Each place scores points for suiting your company and the time of day, and for being close. There's a good dose of luck in there too, so you don't get the same kind of place every time. If you want to change the balance, look at `SCORE_WEIGHTS` in `config.js`.

## Put your own copy online

GitHub Pages hosts it for free:

1. Sign in to [GitHub](https://github.com) and create a new public repository.
2. Upload all the files from this project and commit them.
3. Go to **Settings > Pages**, choose the `main` branch and `/ (root)`, and save.
4. Wait a minute or two, then refresh. Your link will be at the top of the page.

Whenever you commit a change, the site updates by itself. If you still see the old version, refresh the page.

## Thanks

All the places come from [OpenStreetMap](https://www.openstreetmap.org/copyright) and the volunteers who keep it going. Map data © OpenStreetMap contributors.

## For developers: run it on your own computer

You don't need any of this to use OneTap. The [live link](https://alwiaa3003.github.io/onetap/) is all you need. This is only for trying out changes to the code before you put them online.

It's plain HTML, CSS and JavaScript, so there's nothing to build. The website itself doesn't use [Python](https://www.python.org/downloads/), but it's an easy way to open the files properly. Browsers can block location if you just double-click `index.html`.

Open a terminal in the project folder and run:

```
python -m http.server 8000
```

On a Mac, type `python3` instead. Then go to <http://localhost:8000>, which is a private copy that only your computer can see. Press Ctrl + C in the terminal when you're done.

Phones won't share their location with a local address like that, so use the live link there.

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

# HEADKNOCKA Phone Lite

A free, light Android-style phone for roleplay servers. It becomes the screen of the game's own phone: take
it out with the Up arrow and the phone in your hand is HEADKNOCKA Lite.

![Screens](docs/screens.png)

- **Phone**: keypad, recent calls, calls with voice (through the server's `voice` resource)
- **Messages**: conversations, texts that arrive live, unread counts
- **Contacts**: add, edit, delete, search, share your number with the person next to you
- **Wallet** (with XEL): bank and cash, send money to a number, recent activity
- **Properties** and **Garage** (with [HEADKNOCKA-HOUSING](#properties-and-garage)): your places, for
  sale, for rent, lock and unlock, keys, buy, rent, sell; your cars, waypoints, bring a car back
- **Camera** and **Photos**: opens the game's own camera in your hand, keeps your photos, and any of them can be your
  wallpaper
- **Controller**: everything works from a gamepad, with an on-screen keyboard for typing
- **Settings**: dark or light, accent colour, six wallpapers or your own picture, a lock screen with its own
  picture (or your own, from any link) and three clock styles, do not disturb
- **Languages**: English, Español, Português, Français, Deutsch, Italiano
- **Apps from other resources**: the same app calls as HEADKNOCKA-PHONES, so apps made for it work here

About 250 KB in all. No blur, no heavy shadows, short moves: it's drawn every frame on the phone in
your hand, so it stays light.

## Requirements

- Server build 203 or later (`phone.takeover`) for the phone in your hand, Camera and Photos.
  Where the game's phone can't come out, **F1** opens the same phone over the game with the mouse.
- Optional: [XEL](https://github.com/xel-framework/xel). With XEL the phone needs a phone item in the
  pockets and the Wallet works. Without a framework everyone has a phone and there's no Wallet.
- Optional: HEADKNOCKA-HOUSING, for Properties and Garage.
- Microsoft Edge WebView2 (the game client installs it for players who don't have it).

## Install

1. Download the release zip (or this repository) and put its folder in your server's `resources` folder,
   named `headknocka-phone-lite`. Keep the name in lower case: the server gives a resource its own database
   only when its name is lower case.
2. Start it (or restart the server). The console says `[HEADKNOCKA Lite] ready: N numbers`.
3. With XEL: give players the `phone` item (`Config.PhoneItem`). Without the item the phone doesn't
   come out.

Run **one** phone at a time: two phones can't both be the phone's screen.

### Pictures from a link (custom wallpaper and lock screen)

Players can paste any picture link for their wallpaper or lock screen. The server fetches it (pages are
offline) through an image proxy that sizes it to the screen, so only the proxy needs allowing. Add this
under `[network.resources]` in `server.toml`, then restart the server:

```toml
[network]

[network.resources]
headknocka-phone-lite = ["wsrv.nl"]
```

Without it everything else works; picture links just won't load. To fetch links directly instead, set
`PictureProxy = nil` in `config.luau` and list each picture host there.

## Using it

| Keyboard | Controller | Does |
| --- | --- | --- |
| Up arrow | D-pad up | take the phone out (the game's own button) |
| Arrows | D-pad | move the highlight; held, it keeps moving |
| Enter | A | press; on a text field, start typing (Enter again sends) |
| Backspace | B | back; on the home screen B is left to the game, to put the phone away |
| Space | X | home |
| Up at the top of home | Y | notifications (Up again puts them away) |
| | LB / RB | the tab beside, or a page up and down |
| | Right stick | scroll (the camera keeps still meanwhile) |

With a controller, a text field opens the phone's own keyboard: A types, X deletes, Y is a space, LB is shift, RB is
numbers and signs, B closes it. A real keyboard types straight into the field. The words on the screen follow what you
used last. The controller needs a server with `input.pad` and `input.hide_pad` (build 197 and later).

There is one phone: the one in your hand. F1 only opens it over the game where that one can't come out. On an empty world the phone turns `block_phone` off while it runs, so the Up
arrow works without changing server.toml (`UpArrow = false` in config.luau to leave it alone).

Over the game (the backup): the mouse and the keyboard work as usual; Escape goes back, F1 closes the phone.
`/answer` and `/hangup` work for calls; `/phonefix` resets the phone if it ever sticks.

## Settings (config.luau)

| Setting | What it does |
| --- | --- |
| `Framework` | `"auto"` (XEL when `xel_core` runs), `"xel"` or `"none"` |
| `Brand` | the name on the home screen's search bar and in Settings > About |
| `Language` | `"auto"` (each player's own PC) or `"en"`, `"es"`, `"pt"`, `"fr"`, `"de"`, `"it"`; players can pick another in Settings |
| `BankName`, `Accent` | the Wallet's bank name; the default highlight colour |
| `DisabledApps` | apps to leave out: `phone`, `messages`, `contacts`, `camera`, `photos`, `wallet`, `props`, `garage` |
| `AreaCode` | every number is (305) xxx-xxxx; a 7-digit number typed in gets it in front |
| `NeedPhoneItem`, `PhoneItem` | the phone only comes out with this item (with a framework) |
| `PhoneModels`, `DefaultPhoneModel` | which of the game's phones comes out (`phone.model`); the default is the punch-hole Android one |
| `MaxContacts`, `MessageLength`, `KeepMessages`, `ShowMessages`, `KeepRecents` | limits |
| `MaxPhotos` | photos kept per character (30); the oldest go first |
| `RingSeconds`, `PayMax`, `ShareDistance` | calls ring this long; most per payment; how close to share a number |
| `TimeZone`, `Clock24` | the phone's clock |
| `PictureProxy`, `PictureSize` | how picture links are fetched and sized |

Data is kept in `data/db/headknocka-phone-lite.db` (numbers, contacts, texts, recent calls, each
character's settings).

## Another language

Copy a block in `html/locales.js` (the words on the phone) and in `locale.luau` (the messages outside it), give both the
same two-letter code, and translate the right side. A word that's missing shows in English. Corrections are welcome.

## Properties and Garage

These two apps show only while `HEADKNOCKA-HOUSING` runs. Housing finds whichever phone runs
(HEADKNOCKA-PHONES or this one) by itself.

## For developers: your own app

The same calls as HEADKNOCKA-PHONES, so one app works on both. Find the phone first:

```lua
local PHONE = "HEADKNOCKA-PHONES"
for _, name in { "HEADKNOCKA-PHONES", "headknocka-phone-lite" } do
	local _, why = call(name, "__probe")
	if not (type(why) == "string" and why:find("is not running", 1, true)) then PHONE = name break end
end
```

Client side:

```lua
-- a tile on the home screen
call(PHONE, "addApp", {
	id = "taxi", label = "Taxi", resource = "my-taxi", handler = "taxiApp",
	colors = { "#ffd60a", "#ff9f0a" }, glyph = "car", desc = "Call a cab",
	-- icon = "data:image/png;base64,...",   -- optional, a small PNG
	-- page = files.read("ui/page.html"),    -- optional: a whole web page instead of screens
})
-- screens: answer "open" and "action"
provide("taxiApp", function(event, data)
	if event == "open" then
		return { title = "Taxi", text = "Where to?", items = { { title = "Airport", sub = "12 min", right = "$40", action = "air" } },
			buttons = { { label = "Call a cab", action = "cab" } }, input = { placeholder = "Address", action = "addr" } }
	elseif event == "action" then
		-- data.action, and data.value for the text box
	end
end)
call(PHONE, "showScreen", "taxi", screen)            -- show a new screen now (push = true to go deeper)
call(PHONE, "notify", "Taxi", "Your cab is here", "taxi")
call(PHONE, "hasApp", "taxi"); call(PHONE, "removeApp", "taxi")
```

A web app (`page`) works with the controller by itself: the D-pad and A, LB / RB press the next `role="tab"` button, the right
stick scrolls, and its fields open the phone's keyboard. To take LB, RB or Y yourself, return true from
`phone.key(key, el)` for `"lb"`, `"rb"`, `"y"`.

A web app (`page`) runs in a sandboxed frame with a small library first (`html/appsdk.js`):
`phone.send(name, data)`, `phone.ask(name, data)` (a Promise), `phone.on(fn)`, `phone.notify(title, text)`,
`phone.close()`. Its handler gets `("message", name, data, re)`; push to the page with
`call(PHONE, "sendApp", id, table)`. Keys in the hand move a highlight over the page's buttons and fields.

Server side:

```lua
call(PHONE, "number", citizenid)       -- "(305) 555-0142"
call(PHONE, "owner", "305 555 0142")   -- the citizenid with that number
call(PHONE, "textFrom", citizenid, "landlord", "Landlord", "Rent is due Friday.") -- a text from someone who isn't a player
```

Re-add your app every few seconds if `hasApp` says it's gone: the phone may start after you, or restart.

## Credits and licence

Made by HEADKNOCKA Scripts. See `LICENSE`.
Roboto: SIL Open Font License 1.1 (`html/fonts/OFL-Roboto.txt`). `xel.luau`: the XEL SDK, LGPL-3.0-or-later.

# Changelog

## 1.3.2 (2026-12-23)

- One phone: the one in your hand (Up arrow, D-pad up). F1 no longer opens a second one over the game; it tells you to use
  the Up arrow.
- The phone over the game is only a backup: it opens when the game's phone doesn't come out within 3 seconds and never
  has, or on a server without the in-hand screen. If the real phone comes out after all, the backup closes.
- Checked with scripted tests. The in-hand phone itself was seen working in the game on 1.3.1.

## 1.3.1 (2026-12-23)

- The Up arrow and F1 now both open the phone, always: Up takes it out in your hand, F1 opens it over the game with the
  mouse. In 1.3.0 F1 only told you to use the Up arrow where the in-hand phone was available.
- Fixed: the phone was blocked on servers with `empty_world = true`. Those block the game's phone (`block_phone`) unless
  the owner turns it off, so the Up arrow did nothing. The phone now turns that part off while it runs
  (`Config.UpArrow = false` leaves it alone).
- If the game's phone still can't come out, the Up arrow opens the phone over the game after a moment.
- Without a phone item, the Up arrow says so instead of doing nothing. If the framework has no phone item at all,
  everyone has a phone.
- Checked with scripted tests of both keys and on a test server. Not yet checked in the game.

## 1.3.0 (2026-12-22)

- Fixed: the phone opened once and then didn't open again. Over the game (F1), when FasterMP took the mouse and keys back
  (Esc held for a second), the phone still counted as open, so the next F1 did nothing you could see. It now notices and
  closes itself.
- F1 also closes the phone now. Before, only Escape did.
- In the hand: a text field left open when the game puts the phone away lets go of the keys by itself, and a new pull-out
  always shows the phone.
- Where the phone is in your hand (FasterMP 203 and later), F1 tells you to use the Up arrow.
- `/phonefix` works in both modes and lets go of everything.
- After the page loads again (a browser restart), the phone gets its screen, apps and call back.
- Another character no longer sees the last one's settings.
- Languages: English, Spanish, Portuguese, French, German and Italian. The phone follows each player's PC; they can pick
  another in Settings > Language, and `Config.Language` sets it for everyone. More can be added in `html/locales.js` and
  `locale.luau`.
- Checked with scripted tests of both modes and every screen in each language. Not yet checked in the game.

## 1.2.0 (2026-12-22)

Use server build 203 or later: it has the in-hand screen, the camera and the controller functions this needs.
Older builds still open the phone over the game with F1.
- Full controller support: D-pad moves (hold to keep moving), A selects, B back, X home, Y notifications,
  LB / RB switch tabs and pages, the right stick scrolls.
- On-screen keyboard for typing with a controller: X deletes, Y space, LB shift, RB numbers and signs.
- Button names on the screen follow what you used last, keyboard or controller.
- Camera: takes photos with the game's own camera. Photos: look at them, delete them, set one as wallpaper.
- Apps from other resources work with the controller too; `phone.key` can take LB, RB and Y itself.
- Fixed: text typed in web apps from other resources didn't arrive.
- Checked with a simulated controller, not yet with a real one in the game.

(1.1.0 was a test version and wasn't released.)

## 1.0.0 (2026-12-22)

First release.
- In-hand Android-style screen (`phone.takeover`), F1 over the game without it.
- Phone (keypad, recents, voice calls), Messages, Contacts (share your number), Wallet (XEL), Properties and Garage (HEADKNOCKA-HOUSING), Settings.
- Custom wallpaper and lock screen pictures from any link, three lock screen clocks, dark and light, six accent colours.
- Notifications shade and heads-up banners, do not disturb.
- Apps from other resources: the same calls as HEADKNOCKA-PHONES (screens and web apps).
- Saved in the resource's own SQLite database.

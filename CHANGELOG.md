# Changelog

## 1.2.0 (2026-12-22)

Use FasterMP build 203 or later: it has the in-hand screen, the camera and the controller functions this needs.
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
- In-hand Android-style screen (FasterMP `phone.takeover`), F1 over the game without it.
- Phone (keypad, recents, voice calls), Messages, Contacts (share your number), Wallet (XEL), Properties and Garage (HEADKNOCKA-HOUSING), Settings.
- Custom wallpaper and lock screen pictures from any link, three lock screen clocks, dark and light, six accent colours.
- Notifications shade and heads-up banners, do not disturb.
- Apps from other resources: the same calls as HEADKNOCKA-PHONES (screens and web apps).
- Saved in the resource's own SQLite database.

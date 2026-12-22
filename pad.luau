-- The controller on the phone in the hand, the same file in HEADKNOCKA-PHONES and headknocka-phone-lite.
-- FasterMP hands a script the whole pad (input.pad). This turns it into what the page understands, next to the keys:
--   D-pad moves (held: keeps moving), A presses, B goes back, X home, Y notifications, LB / RB the tab or page beside,
--   the right stick scrolls. On the phone's keyboard: X deletes, Y is a space, LB is shift, RB is numbers.
-- While the page is up the game doesn't get X, Y, LB, RB (they would get you into a car or draw a gun), nor B, unless
-- the page is at its first screen: there B is the game's own, which puts the phone away.
PhonePad = { device = "keys", on = false }
local P = PhonePad
local CAN = type(input) == "table" and type(input.pad) == "function"
local CAN_HIDE = type(input) == "table" and type(input.hide_pad) == "function"

-- With no pad plugged in, FasterMP's pad is the keyboard's stand-in: the same press must not count twice, and typing an
-- "x" is not the X button. A button whose key is down (or was a moment ago) is not the pad's.
local TWIN = { a = "enter", b = "backspace", x = "x", y = "y", lb = "q", rb = "e", up = "up", down = "down", left = "left", right = "right" }
local twinAt, stale, held, since, last = {}, {}, {}, {}, {}
local hidden, lookOff, lookAt, scrollAcc, scrollAt = {}, false, 0, 0, 0
local shoulder = nil -- LB or RB down alone: it counts when let go, so LB + something stays a shortcut
local rootB = false -- the page is at its first screen
local canScroll = false

local function hide(button, on_)
	if not CAN_HIDE or (hidden[button] or false) == on_ then return end
	hidden[button] = on_
	pcall(input.hide_pad, button, on_)
end
local LOOK = { "INPUT_LOOK_UD", "INPUT_SCALED_LOOK_UD", "INPUT_LOOK_LR", "INPUT_SCALED_LOOK_LR" }
local function look(off)
	if lookOff == off then return end
	lookOff = off
	for _, name in LOOK do pcall(input.block, name, off, "phone_scroll") end
end
local function read()
	if not CAN then return nil end
	local ok, p = pcall(input.pad)
	if not ok or type(p) ~= "table" then return nil end
	local t = os.clock()
	for button, key in TWIN do
		local has, down = pcall(input.down, key)
		if has and down then twinAt[button] = t end
		if p[button] and t - (twinAt[button] or -9) < 0.15 then p[button] = false end
	end
	return p
end
local function used(device, send)
	if P.device == device then return end
	P.device = device
	send("device", device)
end
P.key = function(send) used("keys", send) end -- a key was pressed: the page shows the keys' names

-- The page is up (or the camera is gone): buttons still held from before don't count until they're let go.
function P.start(send)
	if P.on then return end
	P.on = true
	stale, held, since, last, shoulder = {}, {}, {}, {}, nil
	local p = read()
	for button in TWIN do stale[button] = p ~= nil and p[button] == true end
	send("device", P.device)
end
function P.stop()
	if not P.on then return end
	P.on = false
	for button in hidden do hide(button, false) end
	look(false)
end
-- What the page says of itself: at its first screen, and whether something on it scrolls.
function P.page(d)
	rootB = d.root == true
	canScroll = d.scroll == true
end

-- Once a frame while the page is up. Returns what the pad adds to the arrows, Enter and Backspace: { up, down, left,
-- right, enter, backspace } held now. The other buttons go to the page from here.
local NONE = {}
function P.step(send)
	local p = P.on and read()
	if not p then
		look(false)
		return NONE
	end
	local t = os.clock()
	for button in TWIN do
		if not p[button] then stale[button] = false elseif stale[button] then p[button] = false end
	end
	for _, button in { "x", "y", "lb", "rb" } do hide(button, true) end
	-- B comes and goes with the page's first screen, never while it's down: the B that went back to the first
	-- screen would put the phone away too.
	if not p.b then hide("b", not rootB) end

	local shift = p.lb or p.rb
	-- X and Y: down two frames running, so a stand-in key a frame late isn't one
	for _, button in { "x", "y" } do
		if p[button] and not shift then
			if held[button] == nil then held[button] = 0 end
			held[button] += 1
			if held[button] == 2 then
				used("pad", send)
				since[button], last[button] = t, t
				send("pad", { k = button })
			elseif button == "x" and since.x and t - since.x > 0.4 and t - last.x > 0.07 then
				last.x = t
				send("pad", { k = "x", r = true }) -- held: the keyboard's delete goes on
			end
		else
			held[button], since[button] = nil, nil
		end
	end
	-- LB, RB: a tap on its own
	if shift then
		if shoulder == nil then shoulder = { k = p.lb and "lb" or "rb", at = t, ok = true } end
		if (p.lb and p.rb) or p.a or p.b or p.x or p.y or p.up or p.down or p.left or p.right then shoulder.ok = false end
	elseif shoulder then
		if shoulder.ok and t - shoulder.at < 0.6 then
			used("pad", send)
			send("pad", { k = shoulder.k })
		end
		shoulder = nil
	end
	-- The right stick scrolls, and the camera keeps still meanwhile
	local y = tonumber(p.ry) or 0
	local dt = math.clamp(t - scrollAt, 0, 0.05)
	scrollAt = t
	if canScroll and math.abs(y) > 0.25 and math.abs(y) >= math.abs(tonumber(p.rx) or 0) then
		local f = ((math.abs(y) - 0.25) / 0.75) ^ 1.5
		scrollAcc += (y > 0 and -1 or 1) * f * 1500 * dt
		lookAt = t
		look(true)
		if math.abs(scrollAcc) >= 12 then
			used("pad", send)
			send("scroll", math.floor(scrollAcc))
			scrollAcc = 0
		end
	elseif lookOff and (math.abs(y) < 0.15 or t - lookAt > 0.3) then
		scrollAcc = 0
		look(false)
	end
	if shift then return NONE end -- LB / RB with the D-pad is somebody's shortcut
	local out = { up = p.up, down = p.down, left = p.left, right = p.right, enter = p.a, backspace = p.b }
	for _, down in out do
		if down then used("pad", send) break end
	end
	return out
end
-- In the game's own camera: every button is the game's; A takes the photo as Enter does.
function P.shutter()
	local p = read()
	return p ~= nil and p.a == true
end
-- The words for a button, for the device in use.
function P.word(key, button) return P.device == "pad" and button or key end
on("resource_stopping", P.stop)

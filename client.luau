-- HEADKNOCKA Phone Lite, client side. The phone's own screen shows our page (FasterMP's phone.screen_page
-- + phone.takeover): Up arrow takes the phone out, the arrows move, Enter presses, Backspace goes back,
-- Space goes home, and typing goes into the field you're on. Where the game's phone can't come out, F1
-- opens the same page over the game instead, with the mouse.

local TAG = "[HEADKNOCKA Lite] "
local RES = "headknocka-phone-lite"

local function send(action, data)
	local ok, err = SendNUIMessage({ action = action, data = data })
	if ok == false then print(TAG .. "page message refused (" .. tostring(action) .. "): " .. tostring(err)) end
end
local sendBig -- big text to the page in parts (further down)
local function ask(op, a)
	net.emit("hkl:do", op, a or {})
end

-- The player's language: the page picks it (Settings > Language, else the server's, else the PC's) and says so.
local LANG = LiteLanguage(Config.Language) or "en"
local function T(text_, v) return LiteText(LANG, text_, v) end

local function phoneReady()
	return type(phone) == "table" and type(phone.available) == "function" and phone.available()
end
local CAN_TAKEOVER = type(phone) == "table" and type(phone.screen_page) == "function" and type(phone.takeover) == "function"
local takeoverOn = false -- our page is the phone's screen
local inHand = false -- the phone is out, showing our page
local overlay = false -- the F1 page over the game is up
local upWorks = false -- the game's phone has come out at least once
local upFailed = false -- the phone button was pressed and no phone came, and none ever has
local callNow = nil -- the call we're in or that rings
local sendApps -- the add-on apps, to the page (further down)

---------------------------------------------------------------------------
-- The phone item: no item, no phone (the game's phone control is blocked)
---------------------------------------------------------------------------

local PHONE_ACTION = 0x4CF871D0
local hasItem = true
net.on("hkl:item", function(has, model)
	if type(has) ~= "boolean" then return end
	local had = hasItem
	hasItem = has
	pcall(input.block, PHONE_ACTION, not has, "lite_noitem")
	if type(phone) == "table" and type(phone.model) == "function" then
		pcall(phone.model, type(model) == "string" and model ~= "" and model or nil)
	end
	if had and not has then pcall(ui.notify, T("You don't have a phone on you."), 3000) end
end)
-- Everyone else's phone in their hand, as they chose it.
local function copyModel(id, value)
	if type(phone) == "table" and type(phone.copy_model) == "function" and type(id) == "number" then
		pcall(phone.copy_model, id, type(value) == "string" and value or nil)
	end
end
on("player_data", function(id, key, value)
	if key == "phone_model" then copyModel(id, value) end
end)
for _, pl in ipairs(players()) do
	local ok, v = pcall(player_data.get, pl.id, "phone_model")
	if ok and v then copyModel(pl.id, v) end
end

---------------------------------------------------------------------------
-- Keys while the phone is in the hand
---------------------------------------------------------------------------

local typing = false -- a text field has the keyboard
local typedAt = 0
local function setTyping(on)
	if typing == on then return end
	typing, typedAt = on, os.clock()
	pcall(input.capture, on)
	pcall(input.text, on)
end

local NAV = { { "up", "up" }, { "down", "down" }, { "left", "left" }, { "right", "right" }, { "enter", "enter" }, { "backspace", "back" }, { "space", "home" } }
local REPEATS = { up = true, down = true, left = true, right = true }
local held, since, last = {}, {}, {}
local cam = { armed = false, open = false, waiting = false, enterHeld = false } -- the game's camera (Camera app)
on("tick", function()
	if not inHand or cam.open then
		setTyping(false)
		PhonePad.stop()
		for _, k in NAV do held[k[1]] = input.has_key(k[1]) and input.down(k[1]) or false end
		return
	end
	PhonePad.start(send)
	if typing then
		local text = input.typed()
		if text ~= "" then
			PhonePad.key(send)
			send("typed", { text = text })
			typedAt = os.clock()
		elseif os.clock() - typedAt > 45 then
			-- The game can put the phone away by itself (a crash, a fall) without a word: a field left open then would
			-- keep every key, and the phone could never come out again.
			send("typed", { text = "\27" })
			setTyping(false)
		end
	end
	-- Our own press edges from input.down (another resource reading input.pressed could take the edge).
	local now = os.clock()
	local pad = PhonePad.step(send) -- the controller: its D-pad, A and B count as the arrows, Enter and Backspace
	for _, k in NAV do
		local key = input.has_key(k[1]) and input.down(k[1]) or false
		local down = key or pad[k[1]] == true
		-- (typing: Enter, Backspace and Space are the field's own; A and B still press and go back)
		local blocked = typing and not pad[k[1]] and (k[1] == "enter" or k[1] == "backspace" or k[1] == "space")
		if key and not held[k[1]] then PhonePad.key(send) end
		if down and not held[k[1]] and not blocked then
			send("nav", k[2])
			since[k[1]], last[k[1]] = now, now
		elseif down and REPEATS[k[1]] and since[k[1]] and not blocked then
			-- held: it keeps moving, steadily, and faster after a while (long lists)
			if now - since[k[1]] > 0.32 and now - (last[k[1]] or 0) > (now - since[k[1]] > 1.4 and 0.05 or 0.085) then
				send("nav", k[2])
				last[k[1]] = now
			end
		end
		if not down then since[k[1]] = nil end
		held[k[1]] = down
	end
end)

-- The stock phone's key hints, with our words while our screen is up.
local HINTS = { ["1707082c"] = "Home", ["243fde89"] = "Home", ["d7ed7f0c"] = "Back", ["817b2949"] = "Put away" }
local hintsOn = false
local function hints(on)
	if hintsOn == on or type(text) ~= "table" then return end
	hintsOn = on
	for label, words in HINTS do
		if on then pcall(text.set, label, T(words)) else pcall(text.clear, label) end
	end
end

---------------------------------------------------------------------------
-- In the hand (takeover)
---------------------------------------------------------------------------

-- Moving the page between the phone's screen and the game's loads it again: what it needs, sent once more.
local function refill()
	sendApps()
	if callNow then send("call", callNow) end
	ask("open")
end
-- the game's own Camera, kept selected under our screen for the Camera app
local function keepCamera()
	if type(phone.native) == "function" then pcall(phone.native, "25584db6") end
end
local setupTried = false
local wasSetUp = false
local function setupTakeover()
	if setupTried or overlay or not CAN_TAKEOVER or not phoneReady() then return end
	setupTried = true
	local ok, key = pcall(phone.screen_page, "lite")
	if not ok or type(key) ~= "string" then
		print(TAG .. "the in-hand screen isn't available, F1 opens the phone instead: " .. tostring(key))
		CAN_TAKEOVER = false
		return
	end
	local tok, terr = pcall(phone.takeover, true)
	if not tok then
		print(TAG .. "takeover isn't available, F1 opens the phone instead: " .. tostring(terr))
		pcall(phone.screen_page, nil)
		CAN_TAKEOVER = false
		return
	end
	takeoverOn = true
	keepCamera()
	if wasSetUp then
		-- Back from F1: the page was loaded again for the phone's screen, and knows nothing.
		refill()
		pcall(phone.events) -- what the phone did meanwhile is old
	else
		wasSetUp = true
		print(TAG .. "the phone's own screen is HEADKNOCKA Lite")
	end
end

local outAt = 0
local function phoneOut()
	if inHand then
		-- The game doesn't always say it put the phone away: this can be a new pull-out. The page does nothing with it
		-- when it's still up.
		if os.clock() - outAt > 0.5 then
			outAt = os.clock()
			send("open", { inhand = true, again = true })
		end
		return
	end
	inHand, outAt, upWorks, upFailed = true, os.clock(), true, false
	hints(true)
	send("open", { inhand = true })
	ask("open")
end
local function phoneAway()
	if not inHand then return end
	inHand = false
	hints(false)
	setTyping(false)
	send("close")
end

on("tick", function()
	if not takeoverOn then
		setupTakeover()
		return
	end
	if not phoneReady() then return end
	for _, e in ipairs(phone.events()) do
		if e.kind == "exit" then
			phoneAway()
		elseif e.kind == "focus" or e.kind == "row" then
			phoneOut()
		end
	end
end)

---------------------------------------------------------------------------
-- Over the game (F1), where there's no takeover
---------------------------------------------------------------------------

local OPEN_KEY = string.lower(tostring(Config.OpenKey or "f1"))
local KEY = (type(input) == "table" and input.has_key(OPEN_KEY)) and OPEN_KEY or nil
local holding = false
local lostAt = nil -- since when the page over the game has been without the mouse and keys
local function hold(on)
	if type(anim) ~= "table" then return end
	if on and not holding then
		local mine = me()
		local rec = mine and player(mine.id)
		if rec and type(rec.car) == "table" then return end
		holding = pcall(anim.play, "ambient@scenarios@stand@cellphone@male_a@average@base", "base", { mode = "loop" })
	elseif not on and holding then
		holding = false
		pcall(anim.stop)
	end
end
local gotKeys, openedAt = false, 0
local function openOverlay()
	if overlay or not hasItem or input.overlay_busy() then
		if not hasItem then pcall(ui.notify, T("You don't have a phone on you."), 2500) end
		return
	end
	phoneAway() -- (the game doesn't always say it put the phone away)
	overlay, lostAt, gotKeys, openedAt = true, nil, false, os.clock()
	if takeoverOn then
		-- The page is the phone's screen, and draws nothing over the game: take it back for as long as this is open.
		pcall(phone.takeover, false)
		pcall(phone.screen_page, nil)
		takeoverOn, setupTried = false, false -- (set up again once this closes)
		refill()
	end
	SetNuiFocus(true, true)
	pcall(SetNuiFocusKeepInput, false)
	hold(true)
	send("open", { inhand = false, key = KEY })
	ask("open")
end
local closeOverlay
function closeOverlay()
	if not overlay then return end
	overlay = false
	SetNuiFocus(false, false)
	hold(false)
	send("close")
end
-- One phone: the one in the hand. The page over the game is only its stand-in, where the game's phone can't come out.
local function askForPhone()
	if overlay then return closeOverlay() end
	if inHand then return end
	if not hasItem then
		pcall(ui.notify, T("You don't have a phone on you."), 2500)
	elseif takeoverOn and not upFailed then
		pcall(ui.notify, T("Take your phone out with the Up arrow (D-pad up on a controller)."), 3500)
	else
		openOverlay()
	end
end
on("tick", function()
	if overlay then
		-- FasterMP can take the mouse and keys back on its own (Esc held for a second), and doesn't tell us. The phone
		-- then has to count as closed, or the next press would "close" it instead of opening it.
		if input.overlay_busy() then
			lostAt, gotKeys = nil, true
		elseif gotKeys or os.clock() - openedAt > 6 then -- (a page still loading hasn't got them yet)
			lostAt = lostAt or os.clock()
			if os.clock() - lostAt > 0.4 then closeOverlay() end
		end
	end
	if overlay and CAN_TAKEOVER and phoneReady() then
		-- The real phone came out after all: it is the one.
		for _, e in ipairs(phone.events()) do
			if e.kind == "focus" or e.kind == "row" then
				upWorks, upFailed = true, false
				closeOverlay()
				break
			end
		end
	end
	if KEY and input.pressed(KEY) then askForPhone() end
end)
-- The phone button (Up arrow, D-pad up) when the game's phone can't come out: say why, or open the stand-in. A phone
-- that has come out before is only refused for the moment (in the water, falling): that is the game's own business.
local upAt, upSeen = nil, false
on("tick", function()
	if inHand or overlay or input.overlay_busy() then
		upAt = nil
		return
	end
	local tap = false
	if type(input.game_pressed) == "function" then
		local ok, down = pcall(input.game_pressed, PHONE_ACTION)
		tap = ok and down == true
	end
	if tap and not hasItem then
		pcall(ui.notify, T("You don't have a phone on you."), 2500)
	elseif hasItem and not upWorks then
		-- (a blocked button may not be seen as the game's; the key itself then only lets F1 open the stand-in)
		if not upAt and (tap or input.pressed("up")) then upAt, upSeen = os.clock(), tap end
		if upAt and tap then upSeen = true end
		if upAt and os.clock() - upAt > 3 then
			upAt, upFailed = nil, true
			if upSeen then openOverlay() end
		end
	end
end)
register_command("phonefix", function()
	closeOverlay()
	phoneAway()
	setTyping(false)
	PhonePad.stop()
	if takeoverOn then
		pcall(phone.takeover, false)
		set_timeout(1500, function()
			if not takeoverOn then return end
			pcall(phone.takeover, true)
			keepCamera()
		end)
	end
	net.emit("hkl:hello") -- the phone item, asked again
	pcall(ui.notify, T("Phone reset. Take it out again."), 4000)
end, { help = "Unstick the phone" })
register_command("phone", function()
	askForPhone()
end, { help = "Open or close your phone" })

local function pageUp()
	return inHand or overlay
end

---------------------------------------------------------------------------
-- Camera: the game's own camera opens under our screen (phone.native); Enter in it takes a photo of the
-- game's frame (phone.photo), which the page makes a JPEG and sends back to be kept in Photos.
---------------------------------------------------------------------------

local function canCamera()
	return takeoverOn and type(phone.native) == "function" and type(phone.native_go) == "function"
		and type(phone.native_open) == "function" and type(phone.photo) == "function" and type(phone.photo_poll) == "function"
end
-- The Camera screen is up: the next Enter opens the game's camera. Off when it goes, or after 20 s.
RegisterNUICallback("camera", function(d, cb)
	if type(d) == "table" and d.check then return cb({ ok = canCamera() }) end
	if not canCamera() then return cb({ ok = false }) end
	local on = not (type(d) == "table" and d.off)
	pcall(phone.native, "25584db6")
	pcall(phone.native_go, on)
	cam.armed, cam.armedAt = on, os.clock()
	cb({ ok = true })
end)
on("tick", function()
	if not cam.armed and not cam.open and not cam.waiting then return end
	if cam.armed and os.clock() - (cam.armedAt or 0) > 20 then
		cam.armed = false
		pcall(phone.native_go, false)
	end
	local ok, isOpen = pcall(phone.native_open)
	isOpen = ok and isOpen == true
	if isOpen and not cam.open then
		cam.open, cam.armed = true, false
		cam.enterHeld = true -- the press that opened it isn't a photo
		setTyping(false)
		pcall(ui.notify, T("Camera: {a} takes a photo. {b} goes back to your phone.", { a = PhonePad.word("Enter", "A"), b = PhonePad.word("Backspace", "B") }), 4500)
	elseif not isOpen and cam.open then
		cam.open = false
		-- the keys that closed it mustn't also press something on our screen
		for _, k in NAV do held[k[1]] = input.has_key(k[1]) and input.down(k[1]) or false end
		send("cameraClosed", {})
	end
	if cam.open then
		local down = input.has_key("enter") and input.down("enter") or PhonePad.shutter()
		if down and not cam.enterHeld and not cam.waiting then
			local pok, started = pcall(phone.photo, 960)
			if pok and started then cam.waiting = true end
		end
		cam.enterHeld = down
	end
	if cam.waiting then
		local png, err = phone.photo_poll()
		if png or err then
			cam.waiting = false
			if png then
				sendBig("shot", png)
			else
				pcall(ui.notify, T("The photo didn't take: {why}", { why = tostring(err) }), 4000)
			end
		end
	end
end)
-- The page's JPEG, in parts (a callback holds less than 96 KB), then up to the server in parts.
local up = nil
RegisterNUICallback("upload", function(d, cb)
	cb({ ok = true })
	if type(d) ~= "table" or type(d.s) ~= "string" or type(d.i) ~= "number" or type(d.n) ~= "number" then return end
	if d.n < 1 or d.n > 20 or d.i < 1 or d.i > d.n or #d.s > 60000 then return end
	local uid = tostring(d.id or "")
	if not up or up.id ~= uid or up.n ~= d.n then up = { id = uid, n = d.n, parts = {}, got = 0 } end
	if type(d.thumb) == "string" and #d.thumb <= 30000 then up.thumb = d.thumb end
	if not up.parts[d.i] then up.parts[d.i] = d.s; up.got += 1 end
	if up.got < up.n then return end
	local u = up
	up = nil
	local b64 = table.concat(u.parts)
	local id = tostring(math.random(100000, 999999)) .. tostring(os.time())
	local total = math.ceil(#b64 / 48000)
	net.emit("hkl:upthumb", id, u.thumb or "", total)
	for i = 1, total do
		net.emit("hkl:up", id, i, total, b64:sub((i - 1) * 48000 + 1, i * 48000))
	end
end)

---------------------------------------------------------------------------
-- From the server
---------------------------------------------------------------------------

for _, name in { "state", "thread", "text", "history", "paid", "note", "photos", "thumb", "saved" } do
	net.on("hkl:" .. name, function(d)
		send(name, d)
	end)
end
-- A picture from a link (lock screen, wallpaper): the server's parts, whole, then to the page in page-sized parts.
local picParts = {}
net.on("hkl:pic", function(d)
	if type(d) ~= "table" or type(d.u) ~= "string" then return end
	if d.fail then return send("picfail", { u = d.u }) end
	if type(d.i) ~= "number" or type(d.n) ~= "number" or d.n < 1 or d.n > 60 or type(d.d) ~= "string" then return end
	local cur = picParts[d.u]
	if not cur or cur.n ~= d.n then cur = { n = d.n, got = 0, list = {} }; picParts[d.u] = cur end
	if not cur.list[d.i] then cur.list[d.i] = d.d; cur.got += 1 end
	if cur.got < cur.n then return end
	picParts[d.u] = nil
	sendBig("pic:" .. d.u, "data:" .. tostring(d.m or "image/jpeg") .. ";base64," .. table.concat(cur.list))
end)
net.on("hkl:call", function(c)
	callNow = type(c) == "table" and c or false
	send("call", callNow)
	if callNow and callNow.state == "ringing" and not pageUp() then
		pcall(ui.notify, T(takeoverOn and not upFailed and "Incoming call: {number}. Take your phone out to answer." or "Incoming call: {number}. {key} to answer.",
			{ number = tostring(callNow.number), key = string.upper(OPEN_KEY) }), 6000)
		if not takeoverOn then openOverlay() end
	end
end)
net.on("hkl:locked", function()
	closeOverlay()
	send("reset")
end)
net.emit("hkl:hello")

---------------------------------------------------------------------------
-- From the page
---------------------------------------------------------------------------

RegisterNUICallback("do", function(d, cb)
	cb({ ok = true })
	if pageUp() and type(d) == "table" and type(d.op) == "string" then
		ask(d.op, type(d.a) == "table" and d.a or {})
	end
end)
RegisterNUICallback("lang", function(d, cb)
	cb({ ok = true })
	local to = type(d) == "table" and LiteLanguage(d.lang)
	if not to then return end
	LANG = to
	if hintsOn then
		hints(false)
		hints(true)
	end
	net.emit("hkl:lang", to)
end)
RegisterNUICallback("typing", function(d, cb)
	cb({ ok = true })
	if inHand and type(d) == "table" then setTyping(d.on == true) end
end)
RegisterNUICallback("padpage", function(d, cb) -- what the page is showing, for the controller
	cb({ ok = true })
	if type(d) == "table" then PhonePad.page(d) end
end)
RegisterNUICallback("close", function(_, cb)
	cb({ ok = true })
	closeOverlay()
end)
RegisterNUICallback("house", function(d, cb)
	cb({ ok = true })
	if not pageUp() or type(d) ~= "table" or type(d.what) ~= "string" then return end
	-- buying, selling and keys ask in the framework's own box: put the phone down first
	if d.close then closeOverlay() end
	local ok, accepted = pcall(call, "HEADKNOCKA-HOUSING", "phone", d.what, d.arg)
	if not ok or accepted == nil then pcall(ui.notify, T("Properties aren't available right now."), 3000) end
end)
RegisterNUICallback("time", function(_, cb)
	-- the game's own clock (world.get), for the status bar when the server says "game time"
	local ok, w = pcall(function() return world and world.get and world.get() end)
	cb({ ok = ok and type(w) == "table", h = ok and w and w.hour, m = ok and w and w.minute })
end)

---------------------------------------------------------------------------
-- For other resources: the same calls as HEADKNOCKA-PHONES, so apps made for it work here
---------------------------------------------------------------------------

-- Big text for the page goes in parts (a page message holds at most 32 KB).
local outbox, outSeq = {}, 0
function sendBig(kind, text)
	outSeq += 1
	local at, i, parts = 1, 0, {}
	while at <= #text do
		local size = 24000
		local piece
		while true do
			local stop = math.min(#text, at + size - 1)
			while stop < #text and stop > at do
				local b = string.byte(text, stop + 1)
				if b < 0x80 or b >= 0xC0 then break end
				stop -= 1
			end
			piece = text:sub(at, stop)
			local ok, enc = pcall(json.encode, piece)
			if (ok and #enc <= 30000) or size <= 2000 then break end
			size = math.floor(size * 0.7)
		end
		table.insert(parts, piece)
		at += #piece
	end
	if #parts == 0 then parts[1] = "" end
	for n, s in parts do
		i = n
		table.insert(outbox, { id = outSeq, k = kind, i = n, n = #parts, s = s })
	end
end
on("tick", function()
	for _ = 1, 6 do
		local m = table.remove(outbox, 1)
		if not m then break end
		send("part", m)
	end
end)

-- call(phone, "notify", title, text, app): a notification on this player's phone.
provide("notify", function(title, body, app)
	if type(title) ~= "string" or title == "" then return false end
	send("note", { title = title:sub(1, 60), text = type(body) == "string" and body:sub(1, 160) or "", app = type(app) == "string" and app or nil })
	return true
end)

-- Apps from other resources:
--   call(phone, "addApp", {id, label, resource, handler, colors = {a, b}, glyph, icon (data:image PNG), desc,
--        page (a whole HTML page: a web app), dark, background})
--   provide(handler, function(event, data) ... return screen end)   -- "open" / "action" / "closed"
--   web apps: their page's phone.send / phone.ask come to the handler as ("message", name, data, re)
local apps = {}
local function cleanColor(c, d)
	return type(c) == "string" and c:match("^#%x%x%x%x%x%x$") and c or d
end
function sendApps()
	local list = {}
	for _, a in pairs(apps) do
		table.insert(list, { id = a.id, label = a.label, a = a.a, b = a.b, g = a.g, icon = a.icon, desc = a.desc, web = a.page ~= nil, dark = a.dark, bg = a.bg })
	end
	send("apps", list)
end
provide("addApp", function(def)
	if type(def) ~= "table" then return false, "give a table" end
	local id = type(def.id) == "string" and def.id:match("^[%w_]+$") and #def.id <= 24 and def.id
	if not id then return false, "id: letters, numbers and _, up to 24" end
	if type(def.resource) ~= "string" or type(def.handler) ~= "string" then return false, "resource and handler: who answers" end
	local colors = type(def.colors) == "table" and def.colors or {}
	apps[id] = {
		id = id, resource = def.resource, handler = def.handler,
		label = type(def.label) == "string" and def.label:sub(1, 16) or id,
		desc = type(def.desc) == "string" and def.desc:sub(1, 160) or "",
		a = cleanColor(colors[1], "#5f6368"), b = cleanColor(colors[2], "#3c4043"),
		g = type(def.glyph) == "string" and def.glyph:match("^%a+$") or "star",
		icon = type(def.icon) == "string" and #def.icon <= 6000 and def.icon:match("^data:image/[%w+]+;base64,[%w%+/=]+$") and def.icon or nil,
		page = type(def.page) == "string" and #def.page > 0 and #def.page <= 1200000 and def.page or nil,
		dark = def.dark == true, bg = cleanColor(def.background, nil),
	}
	sendApps()
	return true
end)
provide("hasApp", function(id)
	return apps[id] ~= nil
end)
provide("removeApp", function(id)
	if not apps[id] then return false end
	apps[id] = nil
	sendApps()
	return true
end)
-- A web app: what its resource pushes to its page now (a table, or JSON text).
provide("sendApp", function(id, msg)
	if not apps[id] or not apps[id].page then return false end
	local ok, text = true, msg
	if type(msg) ~= "string" then ok, text = pcall(json.encode, msg) end
	if not ok or type(text) ~= "string" or #text > 4000000 or not text:match("^%s*[%[{]") then return false end
	sendBig("wm:" .. id, text)
	return true
end)
-- A screen app: shows a screen of the app now.
provide("showScreen", function(id, screen)
	if not apps[id] or type(screen) ~= "table" then return false end
	send("screen", { id = id, screen = screen })
	return true
end)
provide("close", function()
	closeOverlay()
	send("home")
	return true
end)
-- HEADKNOCKA-HOUSING hands over its places and cars for Properties and Garage.
provide("housing", function(state, cars)
	send("house", { state = type(state) == "table" and state or nil, cars = cars == nil and nil or (type(cars) == "table" and cars or false) })
	return true
end)

-- The page can load again while we run (a browser restart, its files changed): the new copy knows nothing, so it gets
-- everything back, and shows if the phone is out. Older FasterMP builds don't fire this.
on("nui_ready", function(again)
	if again ~= true then return end
	setTyping(false)
	sendApps()
	if callNow then send("call", callNow) end
	if inHand then
		send("open", { inhand = true, again = true })
	elseif overlay then
		SetNuiFocus(true, true)
		send("open", { inhand = false, key = KEY, again = true })
	end
	ask("open")
end)

RegisterNUICallback("webapp", function(d, cb)
	if type(d) ~= "table" or type(d.id) ~= "string" then return cb({ ok = false }) end
	local a = apps[d.id]
	if not a or not a.page then return cb({ ok = false }) end
	if d.name == "__page" then
		cb({ ok = true })
		if tonumber(d.have) ~= #a.page then sendBig("app:" .. d.id, a.page) end
		return
	end
	local name = type(d.name) == "string" and d.name:sub(1, 64) or ""
	local okc, reply = pcall(call, a.resource, a.handler, "message", name, d.data, tonumber(d.re) or 0)
	cb({ ok = true, reply = okc and type(reply) ~= "function" and reply or nil })
end)
RegisterNUICallback("extapp", function(d, cb)
	cb({ ok = true })
	if type(d) ~= "table" or type(d.id) ~= "string" then return end
	local a = apps[d.id]
	if not a then return end
	local ev = d.ev == "action" and "action" or d.ev == "closed" and "closed" or "open"
	local data = { action = type(d.action) == "string" and d.action:sub(1, 120) or nil, value = type(d.value) == "string" and d.value:sub(1, 500) or nil }
	local screen, why = call(a.resource, a.handler, ev, data)
	if type(screen) == "table" then
		send("screen", { id = d.id, screen = screen })
	elseif ev == "open" then
		send("screen", { id = d.id, screen = { title = a.label, text = T("This app isn't answering right now.") .. (why and (" (" .. tostring(why):sub(1, 80) .. ")") or "") } })
	end
end)

on("resource_stopping", function()
	if takeoverOn then
		pcall(phone.takeover, false)
		pcall(phone.screen_page, nil)
	end
	hints(false)
	setTyping(false)
	closeOverlay()
	pcall(input.block, PHONE_ACTION, false, "lite_noitem")
end)

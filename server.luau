-- HEADKNOCKA Phone Lite, server side: phone numbers, contacts, texts, calls and phone banking.
-- Kept in this resource's own database (data/db/headknocka-phone-lite.db, SQLite).
-- Other scripts reach it the same way as HEADKNOCKA-PHONES: call(<this resource>, "number" | "owner" | "textFrom", ...).

local TAG = "[HEADKNOCKA Lite] "
local RES = "headknocka-phone-lite"

---------------------------------------------------------------------------
-- Little helpers
---------------------------------------------------------------------------

-- Each player's language, as their phone says (html/locales.js and locale.luau).
local langOf = {}
local function tr(p, text, v)
	return LiteText(p and p.source and langOf[p.source] or LiteLanguage(Config.Language) or "en", text, v)
end
net.limit("hkl:lang", 10, 10000)
net.on("hkl:lang", function(source, lang) langOf[source] = LiteLanguage(lang) end)
on("player_left", function(left) langOf[left.id] = nil end)

-- Cut text to `n` characters, never through the middle of one (emoji are 4 bytes).
local function cut(text, n)
	if type(text) ~= "string" then return "" end
	local ok, at = pcall(utf8.offset, text, n + 1)
	if ok and at then return text:sub(1, at - 1) end
	if ok then return text end
	return (text:sub(1, n):gsub("[\192-\255][\128-\191]*$", ""))
end

local function clean(text, n)
	text = tostring(text or ""):gsub("%c", " "):gsub("^%s+", ""):gsub("%s+$", "")
	return cut(text, n)
end

local function fmt(digits)
	if type(digits) ~= "string" or #digits ~= 10 then return tostring(digits or "") end
	return "(" .. digits:sub(1, 3) .. ") " .. digits:sub(4, 6) .. "-" .. digits:sub(7)
end

-- What a player typed -> 10 digits, or nil.
local function digitsOf(text)
	if type(text) ~= "string" and type(text) ~= "number" then return nil end
	local d = tostring(text):gsub("%D", "")
	if #d == 11 and d:sub(1, 1) == "1" then d = d:sub(2) end
	if #d == 7 then d = Config.AreaCode .. d end
	return #d == 10 and d or nil
end

local function money(n)
	return XEL.money and XEL.money(n) or ("$" .. tostring(n))
end

-- The database, waited on inside XEL.thread.
local function q(kind, sql, args)
	return XEL.await(function(done)
		local ok, err = pcall(db[kind], sql, args or {}, function(r, e) done(r, e) end)
		if not ok then done(nil, err) end
	end)
end
local function run(sql, args)
	db.run(sql, args or {}, function(_, err)
		if err then print(TAG .. "database: " .. tostring(err)) end
	end)
end

---------------------------------------------------------------------------
-- Tables, and every number kept in memory (they're small and asked for all the time)
---------------------------------------------------------------------------

local numbers, owners = {}, {} -- citizenid -> digits, digits -> citizenid
local ready = false
local waitingReady = {}

db.run([[CREATE TABLE IF NOT EXISTS numbers(cid TEXT PRIMARY KEY, digits TEXT UNIQUE)]], function(_, e1)
	if e1 then print(TAG .. tostring(e1)) end
end)
db.run([[CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, cid TEXT, name TEXT, digits TEXT)]])
db.run([[CREATE INDEX IF NOT EXISTS contacts_cid ON contacts(cid)]])
db.run([[CREATE TABLE IF NOT EXISTS texts(id INTEGER PRIMARY KEY, pair TEXT, sender TEXT, body TEXT, at INTEGER)]])
db.run([[CREATE INDEX IF NOT EXISTS texts_pair ON texts(pair, id)]])
db.run([[CREATE TABLE IF NOT EXISTS chats(cid TEXT, other TEXT, at INTEGER, unread INTEGER, last TEXT, PRIMARY KEY(cid, other))]])
db.run([[CREATE TABLE IF NOT EXISTS recents(id INTEGER PRIMARY KEY, cid TEXT, digits TEXT, kind TEXT, at INTEGER, secs INTEGER)]])
db.run([[CREATE INDEX IF NOT EXISTS recents_cid ON recents(cid, id)]])
db.run([[CREATE TABLE IF NOT EXISTS prefs(cid TEXT PRIMARY KEY, data TEXT)]])
db.run([[CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY, cid TEXT, at INTEGER, thumb TEXT, full TEXT)]])
db.run([[CREATE INDEX IF NOT EXISTS photos_cid ON photos(cid, id)]])
db.all("SELECT cid, digits FROM numbers", function(rows, err)
	if err then print(TAG .. "could not read numbers: " .. tostring(err)) end
	for _, r in ipairs(rows or {}) do
		numbers[r.cid] = r.digits
		owners[r.digits] = r.cid
	end
	ready = true
	for _, fn in ipairs(waitingReady) do pcall(fn) end
	waitingReady = {}
	print(TAG .. "ready: " .. tostring(#(rows or {})) .. " numbers")
end)
local function whenReady(fn)
	if ready then fn() else table.insert(waitingReady, fn) end
end

local function numberOf(cid)
	if type(cid) ~= "string" or cid == "" then return nil end
	local d = numbers[cid]
	if d then return d end
	for _ = 1, 200 do
		local try = Config.AreaCode .. tostring(math.random(200, 999)) .. string.format("%04d", math.random(0, 9999))
		if not owners[try] then
			d = try
			break
		end
	end
	if not d then return nil end
	numbers[cid], owners[d] = d, cid
	run("INSERT INTO numbers(cid, digits) VALUES(?, ?) ON CONFLICT(cid) DO NOTHING", { cid, d })
	return d
end

local function pairOf(a, b)
	return a < b and (a .. "|" .. b) or (b .. "|" .. a)
end

---------------------------------------------------------------------------
-- The phone item
---------------------------------------------------------------------------

local function phoneItems()
	local list = {}
	for _, m in ipairs(Config.PhoneModels or {}) do
		if type(m) == "table" and type(m.item) == "string" then table.insert(list, m) end
	end
	if Config.PhoneItem then table.insert(list, { item = Config.PhoneItem }) end
	return list
end
local function owns(p, item)
	local ok, has = pcall(function() return p:hasItem(item) end)
	if not ok then return nil end -- couldn't look: not the same as not having one
	return has == true
end
local saidNoItem = false
local function phoneOf(p)
	if PhoneFramework == "none" or not Config.NeedPhoneItem then
		return true, Config.DefaultPhoneModel
	end
	-- A framework that has no such item at all: nobody could ever carry one, so everyone has a phone.
	local known = type(XEL.shared) == "table" and XEL.shared.items
	if type(known) == "table" and next(known) ~= nil then
		local any = false
		for _, m in ipairs(phoneItems()) do any = any or known[m.item] ~= nil end
		if not any then
			if not saidNoItem then
				saidNoItem = true
				print(TAG .. `the framework has no "{Config.PhoneItem}" item, so everyone has a phone. Add the item, or set NeedPhoneItem = false.`)
			end
			return true, Config.DefaultPhoneModel
		end
	end
	local unsure = false
	for _, m in ipairs(phoneItems()) do
		local has = owns(p, m.item)
		if has then return true, m.model or Config.DefaultPhoneModel end
		if has == nil then unsure = true end
	end
	return false, nil, unsure
end
local function hasPhone(p)
	return (phoneOf(p))
end

---------------------------------------------------------------------------
-- What the phone shows
---------------------------------------------------------------------------

local function contactsOf(cid)
	return q("all", "SELECT name, digits FROM contacts WHERE cid = ? ORDER BY name COLLATE NOCASE", { cid }) or {}
end

local function nameIn(list, digits)
	for _, c in ipairs(list) do
		if c.digits == digits then return c.name end
	end
	return nil
end

local function stateOf(p)
	local cid = p.citizenid
	local mine = numberOf(cid)
	local contacts = contactsOf(cid)
	local chats = q("all", "SELECT other, at, unread, last FROM chats WHERE cid = ? ORDER BY at DESC LIMIT 60", { cid }) or {}
	local recents = q("all", "SELECT digits, kind, at, secs FROM recents WHERE cid = ? ORDER BY id DESC LIMIT ?", { cid, Config.KeepRecents }) or {}
	local prefRow = q("one", "SELECT data FROM prefs WHERE cid = ?", { cid })
	local outC, outChats, outRec, unread = {}, {}, {}, 0
	for _, c in ipairs(contacts) do
		table.insert(outC, { name = c.name, digits = c.digits, number = fmt(c.digits) })
	end
	for _, c in ipairs(chats) do
		local d = numbers[c.other]
		if d then
			unread += tonumber(c.unread) or 0
			table.insert(outChats, { digits = d, number = fmt(d), name = nameIn(contacts, d), last = c.last, at = c.at, unread = c.unread })
		end
	end
	for _, r in ipairs(recents) do
		table.insert(outRec, { digits = r.digits, number = fmt(r.digits), name = nameIn(contacts, r.digits), kind = r.kind, at = r.at, secs = r.secs })
	end
	local bank, cash = nil, nil
	if PhoneFramework ~= "none" then
		local ok1, b = pcall(function() return p:getMoney("bank") end)
		local ok2, c = pcall(function() return p:getMoney("cash") end)
		bank = ok1 and tonumber(b) or nil
		cash = ok2 and tonumber(c) or nil
	end
	local prefs = nil
	if type(prefRow) == "table" and type(prefRow.data) == "string" then
		local ok, t = pcall(json.decode, prefRow.data)
		if ok and type(t) == "table" then prefs = t end
	end
	return {
		name = p.fullname or "",
		number = fmt(mine),
		digits = mine,
		contacts = outC,
		chats = outChats,
		recents = outRec,
		unread = unread,
		bank = bank,
		cash = cash,
		prefs = prefs or false,
		now = os.time(),
		os = {
			brand = Config.Brand,
			bankName = Config.BankName,
			accent = Config.Accent,
			off = Config.DisabledApps or {},
			money = PhoneFramework ~= "none",
			tz = Config.TimeZone,
			lang = Config.Language,
			h24 = Config.Clock24 == true,
			housing = HousingRunning(),
		},
	}
end

-- Whether HEADKNOCKA-HOUSING runs (Properties and Garage show only then), asked now and then.
local housingAt, housingWas = -100, false
function HousingRunning()
	if os.clock() - housingAt > 30 then
		housingAt = os.clock()
		local _, why = call("HEADKNOCKA-HOUSING", "__headknocka_lite_probe")
		housingWas = not (type(why) == "string" and why:find("is not running", 1, true))
	end
	return housingWas
end

local pushing = {} -- source -> a push is on its way (one at a time; a second one asked meanwhile runs after)
local function push(p)
	if not (p and p.source) or not hasPhone(p) then return end
	local src = p.source
	if pushing[src] then
		pushing[src] = "again"
		return
	end
	pushing[src] = true
	XEL.thread(function()
		repeat
			pushing[src] = true
			local ok, s = pcall(stateOf, p)
			if ok and p.source == src then
				net.emit(src, "hkl:state", s)
			elseif not ok then
				print(TAG .. "state: " .. tostring(s))
			end
		until pushing[src] ~= "again"
		pushing[src] = nil
	end)
end

local function pushCid(cid)
	local live = XEL.getPlayerByCitizenId(cid)
	if live then push(live) end
	return live
end

---------------------------------------------------------------------------
-- Texts
---------------------------------------------------------------------------

local function touch(cid, other, last, unread)
	run([[INSERT INTO chats(cid, other, at, unread, last) VALUES(?, ?, ?, ?, ?)
		ON CONFLICT(cid, other) DO UPDATE SET at = excluded.at, last = excluded.last,
		unread = CASE WHEN ? = 1 THEN chats.unread + 1 ELSE chats.unread END]],
		{ cid, other, os.time(), unread and 1 or 0, last, unread and 1 or 0 })
end

local function trimThread(pair)
	run("DELETE FROM texts WHERE pair = ? AND id NOT IN (SELECT id FROM texts WHERE pair = ? ORDER BY id DESC LIMIT ?)",
		{ pair, pair, Config.KeepMessages })
end

-- Puts a text in a conversation and tells both sides. `from` and `to` are citizenids.
local function deliver(from, to, text)
	local pair = pairOf(from, to)
	run("INSERT INTO texts(pair, sender, body, at) VALUES(?, ?, ?, ?)", { pair, from, text, os.time() })
	if math.random(1, 20) == 1 then trimThread(pair) end
	local preview = cut(text, 60)
	touch(from, to, "You: " .. preview, false)
	touch(to, from, preview, true)
	local fromDigits = numbers[from]
	local live = XEL.getPlayerByCitizenId(to)
	if live and live.source and hasPhone(live) then
		net.emit(live.source, "hkl:text", { digits = fromDigits, number = fmt(fromDigits), body = text, at = os.time(), mine = false })
		push(live)
	end
	local sender = XEL.getPlayerByCitizenId(from)
	if sender and sender.source then
		net.emit(sender.source, "hkl:text", { digits = numbers[to], number = fmt(numbers[to]), body = text, at = os.time(), mine = true })
		push(sender)
	end
end

---------------------------------------------------------------------------
-- Calls (voice through the `voice` resource, its "phone" sound)
---------------------------------------------------------------------------

local calls, onCall, lastCall = {}, {}, 0

local function tell(source, c)
	if c then
		local other = source == c.a and c.bDigits or c.aDigits
		net.emit(source, "hkl:call", {
			state = c.live and "live" or (source == c.a and "calling" or "ringing"),
			digits = other, number = fmt(other), since = c.since,
		})
	else
		net.emit(source, "hkl:call", false)
	end
end

local function logCall(cid, digits, kind, secs)
	if not cid or not digits then return end
	run("INSERT INTO recents(cid, digits, kind, at, secs) VALUES(?, ?, ?, ?, ?)", { cid, digits, kind, os.time(), secs or 0 })
	run("DELETE FROM recents WHERE cid = ? AND id NOT IN (SELECT id FROM recents WHERE cid = ? ORDER BY id DESC LIMIT ?)",
		{ cid, cid, Config.KeepRecents })
end

local function endCall(id, why)
	local c = calls[id]
	if not c then return end
	calls[id] = nil
	local secs = c.since and (os.time() - c.since) or 0
	logCall(c.aCid, c.bDigits, "out", secs)
	logCall(c.bCid, c.aDigits, c.live and "in" or "missed", secs)
	for _, side in ipairs({ c.a, c.b }) do
		if onCall[side] == id then onCall[side] = nil end
		if c.live then emit("voice:leave", side, c.ch) end
		tell(side, nil)
		local p = XEL.getPlayer(side)
		if p then
			if why then p:notify(tr(p, why), "info") end
			push(p)
		end
	end
end

local function connect(id)
	local c = calls[id]
	if not c or c.live then return end
	c.live, c.since = true, os.time()
	for _, side in ipairs({ c.a, c.b }) do
		emit("voice:join", side, c.ch, "phone")
		tell(side, c)
	end
end

local function startCall(p, digits)
	if onCall[p.source] then return false, "You're already on a call." end
	local other = owners[digits or ""]
	if not other then return false, "The number you dialed is not in service." end
	if other == p.citizenid then return false, "That's your own number." end
	local live = XEL.getPlayerByCitizenId(other)
	if not live or not live.source or not hasPhone(live) then
		logCall(p.citizenid, digits, "out", 0)
		logCall(other, numbers[p.citizenid], "missed", 0)
		push(p)
		return false, "No answer."
	end
	if onCall[live.source] then return false, "The line is busy." end
	lastCall += 1
	local id = lastCall
	local c = {
		a = p.source, b = live.source, aCid = p.citizenid, bCid = other,
		aDigits = numbers[p.citizenid], bDigits = digits, live = false, ch = 260000 + id,
	}
	calls[id] = c
	onCall[c.a], onCall[c.b] = id, id
	tell(c.a, c)
	tell(c.b, c)
	set_timeout(Config.RingSeconds * 1000, function()
		if calls[id] and not calls[id].live then endCall(id, nil) end
	end)
	return true
end

---------------------------------------------------------------------------
-- What the phone screen asks: net "hkl:do" (op, args). Never opens a pop-up box: typing is on the screen.
---------------------------------------------------------------------------

local ops = {}

function ops.open(p)
	push(p)
end

function ops.prefs(p, a)
	if type(a) ~= "table" then return end
	local ok, text = pcall(json.encode, a)
	if ok and #text <= 4000 then
		run("INSERT INTO prefs(cid, data) VALUES(?, ?) ON CONFLICT(cid) DO UPDATE SET data = excluded.data", { p.citizenid, text })
	end
end

function ops.thread(p, a)
	local digits = digitsOf(a and a.digits)
	local other = digits and owners[digits]
	if not other then
		return net.emit(p.source, "hkl:thread", { digits = digits, list = {} })
	end
	local rows = q("all", "SELECT sender, body, at FROM texts WHERE pair = ? ORDER BY id DESC LIMIT ?",
		{ pairOf(p.citizenid, other), Config.ShowMessages }) or {}
	local list = {}
	for i = #rows, 1, -1 do
		local r = rows[i]
		table.insert(list, { mine = r.sender == p.citizenid, body = r.body, at = r.at })
	end
	net.emit(p.source, "hkl:thread", { digits = digits, list = list })
	run("UPDATE chats SET unread = 0 WHERE cid = ? AND other = ? AND unread > 0", { p.citizenid, other })
	push(p)
end

function ops.send(p, a)
	local digits = digitsOf(a and a.digits)
	local other = digits and owners[digits]
	if not other then return p:notify(tr(p, "The number you texted is not in service."), "error") end
	if other == p.citizenid then return p:notify(tr(p, "That's your own number."), "error") end
	local text = clean(a.body, Config.MessageLength)
	if text == "" then return end
	if not XEL.cooldown(p.source, "hkl:send", 0.6) then return end
	deliver(p.citizenid, other, text)
end

function ops.contact(p, a)
	if type(a) ~= "table" then return end
	local digits = digitsOf(a.digits)
	local name = clean(a.name, 32)
	if a.remove then
		local d = digitsOf(a.remove)
		if d then run("DELETE FROM contacts WHERE cid = ? AND digits = ?", { p.citizenid, d }) end
		return push(p)
	end
	if not digits then return p:notify(tr(p, "That isn't a phone number."), "error") end
	if name == "" then name = fmt(digits) end
	local list = contactsOf(p.citizenid)
	local old = digitsOf(a.old)
	if old then
		run("UPDATE contacts SET name = ?, digits = ? WHERE cid = ? AND digits = ?", { name, digits, p.citizenid, old })
	elseif nameIn(list, digits) then
		run("UPDATE contacts SET name = ? WHERE cid = ? AND digits = ?", { name, p.citizenid, digits })
	else
		if #list >= Config.MaxContacts then return p:notify(tr(p, "Your contacts are full."), "error") end
		run("INSERT INTO contacts(cid, name, digits) VALUES(?, ?, ?)", { p.citizenid, name, digits })
	end
	push(p)
end

function ops.share(p)
	local here = player(p.source)
	local best, bestD = nil, math.huge
	for _, o in ipairs(XEL.nearbyPlayers(p.source, Config.ShareDistance) or {}) do
		local there = player(o.source)
		local d = here and there and XEL.distance(here.pos, there.pos) or math.huge
		if d < bestD then best, bestD = o, d end
	end
	if not best then return p:notify(tr(p, "Nobody is close enough to take your number."), "error") end
	local mine = numberOf(p.citizenid)
	local theirs = contactsOf(best.citizenid)
	if not nameIn(theirs, mine) then
		if #theirs >= Config.MaxContacts then return p:notify(tr(p, "Their contacts are full."), "error") end
		run("INSERT INTO contacts(cid, name, digits) VALUES(?, ?, ?)", { best.citizenid, clean(p.fullname, 32), mine })
	end
	p:notify(tr(p, "You shared your number."), "success")
	best:notify(tr(best, "{name} shared their number: {number}. Saved to Contacts.", { name = p.fullname or tr(best, "Someone"), number = fmt(mine) }), "info", 7000)
	push(best)
end

function ops.call(p, a)
	local ok, why = startCall(p, digitsOf(a and a.digits))
	if not ok then p:notify(tr(p, why), "info") end
end

function ops.answer(p)
	local id = onCall[p.source]
	local c = id and calls[id]
	if c and c.b == p.source and not c.live then connect(id) end
end

function ops.hangup(p)
	local id = onCall[p.source]
	if id then endCall(id, nil) end
end

function ops.pay(p, a)
	if PhoneFramework == "none" then return end
	local digits = digitsOf(a and a.digits)
	local other = digits and owners[digits]
	local amount = tonumber(a and a.amount)
	if not other or other == p.citizenid then return p:notify(tr(p, "That number can't take payments."), "error") end
	if not amount or amount < 1 or amount > Config.PayMax or amount % 1 ~= 0 then return p:notify(tr(p, "Invalid amount."), "error") end
	if not XEL.cooldown(p.source, "hkl:pay", 2) then return end
	local who = XEL.getCharacter(other)
	if not who then return p:notify(tr(p, "That number can't take payments."), "error") end
	if not p.source or XEL.getPlayer(p.source) ~= p or not hasPhone(p) then return end
	local ok, why = p:transferMoney(other, "bank", amount, "Phone payment: " .. tostring(p.fullname) .. " to " .. tostring(who.fullname))
	if not ok then
		net.emit(p.source, "hkl:paid", false)
		return p:notify(why == "not_enough_money" and tr(p, "Not enough in your bank.") or tr(p, "Payment failed ({why}).", { why = tostring(why) }), "error")
	end
	net.emit(p.source, "hkl:paid", true)
	p:notify(tr(p, "{amount} sent.", { amount = money(amount) }), "success")
	push(p)
	local live = XEL.getPlayerByCitizenId(other)
	if live and live.source then
		if hasPhone(live) then
			net.emit(live.source, "hkl:note", { app = "wallet", title = tr(live, Config.BankName), text = tr(live, "You received {amount} from {number}.", { amount = money(amount), number = fmt(numbers[p.citizenid]) }) })
		end
		push(live)
	end
end

function ops.history(p)
	if PhoneFramework == "none" then return net.emit(p.source, "hkl:history", {}) end
	local ok, list = pcall(function() return p:getTransactions("bank", 20) end)
	local out = {}
	if ok and type(list) == "table" then
		for _, m in ipairs(list) do
			table.insert(out, { delta = tonumber(m.delta) or 0, reason = tostring(m.reason or ""), at = tonumber(m.at) or 0 })
		end
	end
	net.emit(p.source, "hkl:history", out)
end

-- A picture from a link (custom lock screen and wallpaper): fetched by the server, which hands it to the page
-- (pages are offline). Through Config.PictureProxy it is sized to the screen and any site works; the proxy's host
-- (or each picture host, without one) must be in server.toml [network.resources] for this resource.
local B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
local B64T = {}
for i = 1, 64 do B64T[i - 1] = B64:sub(i, i) end
local function toBase64(str)
	local out, n = {}, 0
	for i = 1, #str - 2, 3 do
		local a, b, c = str:byte(i, i + 2)
		local v = a * 65536 + b * 256 + c
		n += 1
		out[n] = B64T[v // 262144] .. B64T[(v // 4096) % 64] .. B64T[(v // 64) % 64] .. B64T[v % 64]
	end
	local rest = #str % 3
	if rest == 1 then
		local a = str:byte(#str)
		out[n + 1] = B64T[a // 4] .. B64T[(a % 4) * 16] .. "=="
	elseif rest == 2 then
		local a, b = str:byte(#str - 1, #str)
		local v = a * 256 + b
		out[n + 1] = B64T[v // 1024] .. B64T[(v // 16) % 64] .. B64T[(v % 16) * 4] .. "="
	end
	return table.concat(out)
end
local function mimeOf(body)
	if body:sub(1, 3) == "\255\216\255" then return "image/jpeg" end
	if body:sub(1, 8) == "\137PNG\r\n\26\n" then return "image/png" end
	if body:sub(1, 4) == "RIFF" and body:sub(9, 12) == "WEBP" then return "image/webp" end
	if body:sub(1, 4) == "GIF8" then return "image/gif" end
	return nil
end
local picCache, picOrder, picWaiting = {}, {}, {}
local function picSend(source, url, item)
	if not item then return net.emit(source, "hkl:pic", { u = url, fail = true }) end
	local PART = 48000
	local total = math.max(1, math.ceil(#item.b64 / PART))
	for i = 1, total do
		net.emit(source, "hkl:pic", { u = url, i = i, n = total, m = item.mime, d = item.b64:sub((i - 1) * PART + 1, i * PART) })
	end
end
local function urlEnc(t)
	return (tostring(t):gsub("[^%w%-_%.~]", function(c) return string.format("%%%02X", c:byte()) end))
end
function ops.pic(p, a)
	local url = type(a.url) == "string" and a.url or ""
	-- one of your own photos (Photos > Set as wallpaper)
	local photoId = url:match("^photo:(%d+)$")
	if photoId then
		local row = q("one", "SELECT full FROM photos WHERE id = ? AND cid = ?", { tonumber(photoId), p.citizenid })
		if type(row) == "table" and type(row.full) == "string" then
			return picSend(p.source, url, { mime = "image/jpeg", b64 = row.full })
		end
		return net.emit(p.source, "hkl:pic", { u = url, fail = true })
	end
	if #url > 500 or not url:match("^https://[%w%.%-]+[:/]?[^%s\"'<>]*$") then
		return net.emit(p.source, "hkl:pic", { u = url, fail = true })
	end
	if picCache[url] then return picSend(p.source, url, picCache[url]) end
	if picWaiting[url] then return table.insert(picWaiting[url], p.source) end
	if not XEL.cooldown(p.source, "hkl:pic", 2) then return end
	picWaiting[url] = { p.source }
	local fetch = Config.PictureProxy and (Config.PictureProxy .. urlEnc(url) .. (Config.PictureSize or "")) or url
	local ok = pcall(http.request, { url = fetch, redirect = "follow" }, function(status, body)
		local who = picWaiting[url] or {}
		picWaiting[url] = nil
		local item = nil
		if status == 200 and type(body) == "string" and #body > 0 and #body <= 1500000 then
			local mime = mimeOf(body)
			if mime then
				item = { mime = mime, b64 = toBase64(body) }
				picCache[url] = item
				table.insert(picOrder, url)
				if #picOrder > 40 then picCache[table.remove(picOrder, 1)] = nil end
			end
		end
		for _, src in ipairs(who) do picSend(src, url, item) end
	end)
	if not ok then
		picWaiting[url] = nil
		net.emit(p.source, "hkl:pic", { u = url, fail = true })
	end
end

-- Photos (the Camera app): the page makes each one a JPEG and a small thumbnail; both are kept here.
local function photoList(p)
	local rows = q("all", "SELECT id, at FROM photos WHERE cid = ? ORDER BY id DESC LIMIT ?", { p.citizenid, Config.MaxPhotos }) or {}
	local list = {}
	for _, r in ipairs(rows) do table.insert(list, { id = r.id, at = r.at }) end
	net.emit(p.source, "hkl:photos", list)
end
function ops.photos(p)
	photoList(p)
end
function ops.thumbs(p, a)
	local ids = type(a.ids) == "table" and a.ids or {}
	for i = 1, math.min(#ids, 12) do
		local id = tonumber(ids[i])
		local row = id and q("one", "SELECT thumb FROM photos WHERE id = ? AND cid = ?", { id, p.citizenid })
		if type(row) == "table" and type(row.thumb) == "string" then
			net.emit(p.source, "hkl:thumb", { id = id, d = row.thumb })
		end
	end
end
function ops.photodel(p, a)
	local id = tonumber(a.id)
	if id then run("DELETE FROM photos WHERE id = ? AND cid = ?", { id, p.citizenid }) end
	photoList(p)
end
local uploads = {} -- source -> {id, n, got, parts, thumb}
net.limit("hkl:upthumb", 6, 30000)
net.on("hkl:upthumb", function(source, id, thumb, n)
	if type(id) ~= "string" or #id > 32 or type(thumb) ~= "string" or #thumb > 30000 or type(n) ~= "number" or n < 1 or n > 12 then return end
	if thumb ~= "" and thumb:sub(1, 23) ~= "data:image/jpeg;base64," then return end
	uploads[source] = { id = id, n = n, got = 0, parts = {}, thumb = thumb }
end)
net.limit("hkl:up", 60, 30000)
net.on("hkl:up", function(source, id, i, n, chunk)
	local u = uploads[source]
	if not u or u.id ~= id or u.n ~= n or type(i) ~= "number" or i < 1 or i > n or type(chunk) ~= "string" or #chunk > 48000 then return end
	if u.parts[i] then return end
	u.parts[i] = chunk
	u.got += 1
	if u.got < u.n then return end
	uploads[source] = nil
	local full = table.concat(u.parts)
	-- a JPEG in base64 and nothing else
	if not full:match("^/9j/[%w%+/=]+$") then return end
	XEL.thread(function()
		local p = XEL.getPlayer(source)
		if not p or not hasPhone(p) then return end
		run("INSERT INTO photos(cid, at, thumb, full) VALUES(?, ?, ?, ?)", { p.citizenid, os.time(), u.thumb, full })
		run("DELETE FROM photos WHERE cid = ? AND id NOT IN (SELECT id FROM photos WHERE cid = ? ORDER BY id DESC LIMIT ?)",
			{ p.citizenid, p.citizenid, Config.MaxPhotos })
		net.emit(source, "hkl:saved", { ok = true })
		photoList(p)
	end)
end)
on("player_left", function(left) uploads[left.id] = nil end)

net.limit("hkl:do", 30, 10000)
net.on("hkl:do", function(source, op, a)
	local fn = type(op) == "string" and ops[op]
	if not fn then return end
	XEL.thread(function()
		if not ready then return end
		local p = XEL.getPlayer(source)
		if not p then return end
		if not hasPhone(p) then
			return p:notify(tr(p, "You don't have a phone on you."), "error")
		end
		local ok, err = pcall(fn, p, type(a) == "table" and a or {})
		if not ok then print(TAG .. op .. ": " .. tostring(err)) end
	end)
end)

---------------------------------------------------------------------------
-- The phone item, and coming and going
---------------------------------------------------------------------------

local itemTold = {}
local function tellItem(p)
	if not (p and p.source) then return end
	local has, model, unsure = phoneOf(p)
	if unsure then return end -- the pockets couldn't be read just now: the phone stays as it was
	local told = tostring(has) .. ":" .. tostring(model)
	if itemTold[p.source] == told then return end
	itemTold[p.source] = told
	net.emit(p.source, "hkl:item", has, model)
	pcall(player_data.set, p.source, "phone_model", has and model or nil)
end

local function revoke(source)
	if not source then return end
	net.emit(source, "hkl:locked")
	local id = onCall[source]
	if id then endCall(id, "The line went dead.") end
end

-- An empty world (server.toml's empty_world) blocks the game's phone unless its owner turns that part off: the Up
-- arrow would do nothing.
if Config.UpArrow ~= false and type(world) == "table" and type(world.set_part) == "function" then
	local ok, done, why = pcall(world.set_part, "block_phone", false)
	if ok and done == true then
		print(TAG .. "the Up arrow takes the phone out (block_phone is off while this runs)")
	elseif not ok or not tostring(why):find("not an empty world", 1, true) then
		print(TAG .. "couldn't turn block_phone off: " .. tostring(ok and why or done))
	end
end

XEL.on("playerLoaded", function(p)
	whenReady(function()
		numberOf(p.citizenid)
		itemTold[p.source] = nil
		tellItem(p)
		push(p)
	end)
end)
XEL.on("playerUpdated", function(p, key)
	if key == "items" then
		tellItem(p)
		if hasPhone(p) then push(p) else revoke(p.source) end
	elseif type(key) == "string" and key:find("money") then
		push(p)
	end
end)
XEL.on("playerUnloaded", function(p, _, source)
	revoke(source or p.source)
end)
on("player_left", function(left)
	itemTold[left.id] = nil
	pushing[left.id] = nil
	local id = onCall[left.id]
	if id then endCall(id, "The line went dead.") end
end)

-- Its game asks after a restart of this resource.
net.limit("hkl:hello", 5, 10000)
net.on("hkl:hello", function(source)
	XEL.thread(function()
		whenReady(function()
			local p = XEL.getPlayer(source)
			if p then
				numberOf(p.citizenid)
				itemTold[source] = nil
				tellItem(p)
				push(p)
			end
		end)
	end)
end)

register_command("answer", function(src)
	local id = onCall[src]
	local c = id and calls[id]
	if c and c.b == src and not c.live then connect(id) end
end, { help = "answer the phone" })
register_command("hangup", function(src)
	local id = onCall[src]
	if id then endCall(id, nil) end
end, { help = "end your phone call" })

on("resource_stopping", function()
	for id in pairs(calls) do endCall(id) end
end)

---------------------------------------------------------------------------
-- For other scripts (the same names as HEADKNOCKA-PHONES)
---------------------------------------------------------------------------

provide("number", function(cid)
	return type(cid) == "string" and fmt(numberOf(cid)) or nil
end)
provide("owner", function(text)
	return owners[digitsOf(text) or ""]
end)

-- Someone who isn't a player texts a player, from a number of their own (kept for good under `key`):
-- call(phone, "textFrom", citizenid, key, name, text). Saved in their contacts as `name`. Returns the number.
provide("textFrom", function(cid, key, name, text)
	if type(cid) ~= "string" or type(key) ~= "string" or #key > 64 or type(text) ~= "string" then
		return nil, "textFrom(citizenid, key, name, text)"
	end
	text = clean(text, Config.MessageLength)
	if text == "" then return nil, "nothing to say" end
	local from = "npc:" .. key
	local digits = numberOf(from)
	if not digits then return nil, "no number free" end
	name = clean(name, 32)
	run("INSERT INTO contacts(cid, name, digits) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM contacts WHERE cid = ? AND digits = ?)",
		{ cid, name ~= "" and name or fmt(digits), digits, cid, digits })
	deliver(from, cid, text)
	return fmt(digits)
end)

print(TAG .. "server up (framework: " .. tostring(PhoneFramework) .. ")")

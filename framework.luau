-- The framework HEADKNOCKA Phone Lite runs on: XEL when it is there, or none (a plain player for each
-- connection). Everything the phone needs from a framework goes through the global `XEL`
-- table: with XEL it is XEL's own (xel.luau); without, this file gives the same calls with
-- plain answers, so the phone runs on any FasterMP server.
--
-- Config.Framework: "auto" (XEL if xel_core runs, else none), "xel" or "none".
-- Without a framework: no money (Wallet and Pay are hidden), no phone item (everyone has a
-- phone), and a character is the player's account (their key), named by their player name.
-- To use another framework, give these calls its answers here: getPlayer, getPlayers,
-- getPlayerByCitizenId, getCharacter, on, and the player's notify/hasItem/getMoney/
-- transferMoney/getTransactions.

local mode = string.lower(tostring(Config.Framework or "auto"))
local function xelRunning()
	if type(XEL) ~= "table" then
		return false
	end
	local _, why = call("xel_core", "__headknocka_phone_probe")
	return not (type(why) == "string" and why:find("is not running", 1, true))
end

PhoneFramework = "none"
if mode == "xel" or (mode == "auto" and xelRunning()) then
	PhoneFramework = "xel"
	print("[HEADKNOCKA Lite] framework: XEL")
	return
end
print("[HEADKNOCKA Lite] framework: none (standalone)")

local trim = function(text)
	return (tostring(text or ""):gsub("^%s+", ""):gsub("%s+$", ""))
end

-- A player's character: one per account.
local Player = {}
Player.__index = Player
local function cidOf(rec)
	local key = tostring(rec.key or rec.id or "")
	local cid = ("P" .. key:gsub("[^%w]", "")):sub(1, 32)
	return cid
end
local wrapped = {} -- source -> player
local function wrap(rec)
	if not rec then
		return nil
	end
	local p = wrapped[rec.id]
	if not p then
		p = setmetatable({}, Player)
		wrapped[rec.id] = p
	end
	p.source = rec.id
	p.citizenid = cidOf(rec)
	p.fullname = tostring(rec.name or ("Player " .. rec.id))
	p.firstname, p.lastname = p.fullname:match("^(%S+)%s*(.-)$")
	p.pos = rec.pos
	return p
end
function Player:notify(text)
	if self.source then
		notice(self.source, tostring(text))
	end
end
function Player:hasItem()
	return true
end
function Player:getMoney()
	return nil
end
function Player:transferMoney()
	return false, "no money without a framework"
end
function Player:getTransactions()
	return {}
end
function Player:input()
	return nil
end
function Player:confirm()
	return false
end
function Player:can()
	return self.source ~= nil and is_admin(self.source)
end
function Player:isAtLeast()
	return self.source ~= nil and is_admin(self.source)
end

local handlers = {}
local function fire(name, ...)
	for _, fn in ipairs(handlers[name] or {}) do
		local ok, err = pcall(fn, ...)
		if not ok then
			print("[HEADKNOCKA Lite] " .. name .. ": " .. tostring(err))
		end
	end
end
on("player_joined", function(rec)
	local p = wrap(player(rec.id) or rec)
	fire("playerLoaded", p)
end)
on("player_left", function(rec)
	local p = wrapped[rec.id]
	wrapped[rec.id] = nil
	if p then
		p.source = nil
		fire("playerUnloaded", p, "left", rec.id)
	end
end)

local cooldowns = {}

XEL = {
	version = "standalone",
	isReady = true,
	shared = { jobs = {}, gangs = {}, items = {}, groups = {}, config = {} },
	trim = trim,
	money = function(n)
		n = math.floor(tonumber(n) or 0)
		local s = tostring(math.abs(n)):reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", "")
		return (n < 0 and "-$" or "$") .. s
	end,
	thread = function(fn, ...)
		local co = coroutine.create(fn)
		local ok, err = coroutine.resume(co, ...)
		if not ok then
			print("[HEADKNOCKA Lite] " .. tostring(err))
		end
	end,
	on = function(name, fn)
		handlers[name] = handlers[name] or {}
		table.insert(handlers[name], fn)
	end,
	getPlayer = function(source)
		return wrap(player(source))
	end,
	getPlayers = function()
		local out = {}
		for _, rec in ipairs(players()) do
			table.insert(out, wrap(rec))
		end
		return out
	end,
	getPlayerByCitizenId = function(cid)
		for _, rec in ipairs(players()) do
			if cidOf(rec) == cid then
				return wrap(rec)
			end
		end
		return nil
	end,
	cooldown = function(source, key, seconds)
		local k = tostring(source) .. ":" .. key
		local now = os.clock()
		if cooldowns[k] and now - cooldowns[k] < seconds then
			return false
		end
		cooldowns[k] = now
		return true
	end,
	distance = function(a, b)
		if not (a and b) then
			return math.huge
		end
		local dx, dy, dz = a.x - b.x, a.y - b.y, (a.z or 0) - (b.z or 0)
		return math.sqrt(dx * dx + dy * dy + dz * dz)
	end,
	registerCommand = function(name, def, fn)
		local admin = def.permission ~= nil or def.group ~= nil
		register_command(name, function(source, args, raw)
			local function reply(text)
				if source == 0 then print(text) else notice(source, tostring(text)) end
			end
			if admin and source ~= 0 and not is_admin(source) then
				return reply("You are not allowed to use /" .. name .. ".")
			end
			local parsed, words = {}, {}
			if type(args) == "table" then
				for _, w in ipairs(args) do table.insert(words, tostring(w)) end
			else
				for w in tostring(raw or ""):gmatch("%S+") do table.insert(words, w) end
			end
			for i, a in ipairs(def.args or {}) do
				if a.type == "text" then
					parsed[a.name] = table.concat(words, " ", i)
					if parsed[a.name] == "" then parsed[a.name] = nil end
					break
				end
				if a.type == "int" or a.type == "number" then
					parsed[a.name] = tonumber(words[i])
				else
					parsed[a.name] = words[i]
				end
			end
			fn({ reply = reply, player = source ~= 0 and XEL.getPlayer(source) or nil, source = source }, parsed)
		end, { help = def.help or "", restricted = admin })
	end,
}
-- Waits inside XEL.thread for a callback API (as XEL's own XEL.await).
XEL.await = function(start)
	local co = coroutine.running()
	local early, sleeping, settled = nil, false, false
	start(function(...)
		if settled then return end
		settled = true
		if not sleeping then
			early = table.pack(...)
			return
		end
		local ok, err = coroutine.resume(co, ...)
		if not ok then print("[HEADKNOCKA Lite] " .. tostring(err)) end
	end)
	if early then return table.unpack(early, 1, early.n) end
	sleeping = true
	return coroutine.yield()
end
XEL.getCharacter = function(cid)
	return XEL.getPlayerByCitizenId(cid)
end
XEL.nearbyPlayers = function(source, dist)
	local me = player(source)
	local out = {}
	if not (me and me.pos) then
		return out
	end
	for _, rec in ipairs(players()) do
		if rec.id ~= source and rec.pos and XEL.distance(me.pos, rec.pos) <= dist then
			table.insert(out, wrap(rec))
		end
	end
	return out
end

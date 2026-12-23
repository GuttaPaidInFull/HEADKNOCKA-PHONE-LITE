-- HEADKNOCKA Phone Lite: settings. Shared by the server and the client.
Config = {
	-- "auto": XEL when xel_core runs, else standalone (no money, everyone has a phone).
	-- "xel" or "none" to choose. See framework.luau to plug in another framework.
	Framework = "auto",
	-- The phone is the one in your hand (Up arrow, D-pad up). OpenKey opens it over the game only where that one can't come out.
	OpenKey = "f1",
	UpArrow = true, -- turns the empty world's block_phone off while this runs; false: leave it as server.toml says
	Brand = "HEADKNOCKA Lite", -- shown on the lock screen and in Settings > About
	-- The phone's language: "auto" (each player's own PC) or "en", "es", "pt", "fr", "de", "it" for everyone. Players can
	-- pick another in Settings > Language. More languages: html/locales.js and locale.luau.
	Language = "auto",
	BankName = "Bank", -- the Wallet app's bank name
	Accent = "#3d7bfd", -- the default highlight colour (players can pick another in Settings)
	-- Apps to leave out, by id: phone, messages, contacts, camera, photos, wallet, props, garage
	DisabledApps = {},

	AreaCode = "305", -- every number is (305) xxx-xxxx; a 7-digit number typed in gets this in front
	NeedPhoneItem = true, -- (with a framework) the phone only comes out with a phone item in the pockets
	PhoneItem = "phone",
	-- Optional: one item per phone look (FasterMP's phone.model). While it's in the pockets, the
	-- phone that comes out is that model. Leave empty to let the game pick.
	PhoneModels = {
		-- { item = "phone_edge", model = "e9ff829ea8026027" }, -- all screen, punch-hole camera
	},
	DefaultPhoneModel = "e9ff829ea8026027", -- the plain phone item: the Android-looking one (nil: the game picks)
	ShareDistance = 3.0, -- metres: "Share my number" goes to the closest player this near

	MaxContacts = 100,
	MessageLength = 300,
	KeepMessages = 200, -- texts kept per conversation
	ShowMessages = 60, -- texts loaded when a chat opens
	KeepRecents = 30, -- calls kept in the Phone app's Recents
	MaxPhotos = 30, -- photos kept per character (the oldest go first)
	RingSeconds = 25,
	PayMax = 250000, -- most per phone payment (bank to bank)

	-- Custom lock screen and wallpaper pictures from a link: the server fetches them through this proxy, which
	-- sizes them to the screen and reaches any site. Put its host in server.toml (see README). nil: fetch the
	-- link itself (then every picture host must be listed there).
	PictureProxy = "https://wsrv.nl/?url=",
	PictureSize = "&w=512&h=1024&fit=cover&output=jpg&q=80",

	-- Times on the phone: the server's clock is UTC.
	TimeZone = "America/New_York", -- the clock on the phone (an IANA time zone name)
	Clock24 = false,
}

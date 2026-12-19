--!nocheck
-- Rooms: private and public rooms with 5-letter codes, a room browser, quick join, host controls and the sandbox.
-- Every room is its own reserved server. Codes and the public list live in MemoryStore. In Studio, teleports
-- can't run, so making a room turns the test server itself into that room instead.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")
local MemoryStoreService = game:GetService("MemoryStoreService")
local HttpService = game:GetService("HttpService")

local Rooms = {}

local STUDIO = RunService:IsStudio()
local CODE_TTL = 12 * 3600
local LIST_TTL = 40
local LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"
local MODES = { versus = "VERSUS", ranked = "RANKED", cage = "CAGE FIGHT", tag = "TAG", boss = "BOSS FIGHT", sandbox = "SANDBOX" }
Rooms.MODES = MODES

local codeMap, listMap, serverMap
pcall(function()
	codeMap = MemoryStoreService:GetSortedMap("RR_RoomCodes_v1")
	listMap = MemoryStoreService:GetSortedMap("RR_RoomList_v1")
	serverMap = MemoryStoreService:GetSortedMap("RR_Servers_v1")
end)

-- this server's room (nil on a public server)
Rooms.room = nil
Rooms.online = 0
Rooms.reserved = game.PrivateServerId ~= "" and game.PrivateServerOwnerId == 0

-- filled in by the main script
Rooms.G = nil
Rooms.Game = nil
Rooms.World = nil
Rooms.onChange = function() end
Rooms.toast = function(_pl, _text) end
Rooms.play = function(_pl) end
Rooms.leaveFight = function(_pl) end
Rooms.restart = function() end

local function newCode()
	for _ = 1, 8 do
		local c = ""
		for _ = 1, 5 do
			local i = math.random(1, #LETTERS)
			c ..= string.sub(LETTERS, i, i)
		end
		local taken = false
		if codeMap then
			local ok, v = pcall(function()
				return codeMap:GetAsync(c)
			end)
			taken = ok and v ~= nil
		end
		if not taken then
			return c
		end
	end
	return nil
end

local function humans()
	return #Players:GetPlayers()
end

-- what every screen is told about this server
function Rooms.state()
	local G = Rooms.G
	local R = Rooms.room
	local wOff, mOff = {}, {}
	for id in G.settings.wOff or {} do
		table.insert(wOff, id)
	end
	for id in G.settings.mapOff or {} do
		table.insert(mOff, id)
	end
	return {
		room = R ~= nil,
		code = R and R.code or "",
		pub = R and R.pub or false,
		host = R and R.host or 0,
		hostName = R and R.hostName or "",
		mode = G.settings.mode or "versus",
		bots = G.settings.bots or G.settings.minFighters or 4,
		hp = G.settings.hp or 100,
		win = G.settings.winTarget or 0,
		cpu = G.settings.cpu or 0,
		crate = G.settings.crate or 1,
		ts = G.settings.ts or 1,
		grav = G.settings.grav or 1,
		wOff = wOff,
		mOff = mOff,
		online = math.max(Rooms.online, humans()),
		studio = STUDIO,
	}
end

local function applyMode(mode)
	local G = Rooms.G
	G.settings.mode = mode
	if mode == "sandbox" then
		G.settings.winTarget = 0
	end
end

-- turn this server into a room (a fresh reserved server, or Studio's test server)
local function becomeRoom(info, hostPl)
	local G = Rooms.G
	Rooms.room = {
		code = info.code or "TEST",
		pub = info.pub == true,
		host = info.host or (hostPl and hostPl.UserId) or 0,
		hostName = info.hostName or (hostPl and hostPl.DisplayName) or "",
	}
	applyMode(MODES[info.mode] and info.mode or "versus")
	G.settings.bots = info.bots or (info.mode == "sandbox" and 3 or info.solo and 3 or 3)
	G.settings.winTarget = info.mode == "sandbox" and 0 or (info.win or 5)
	G.settings.minFighters = nil
	if info.mode == "ranked" then
		-- fixed rules for everyone: one bot fills in until a second player arrives
		G.settings.bots, G.settings.winTarget, G.settings.hp, G.settings.cpu = 1, 5, 100, 1
		G.settings.ts, G.settings.grav, G.settings.wOff, G.settings.mapOff = 1, 1, {}, {}
	end
end

-- the first arrival in a reserved server says what room it is
function Rooms.onJoin(pl)
	local data = nil
	pcall(function()
		local jd = pl:GetJoinData()
		data = jd and jd.TeleportData
	end)
	if Rooms.reserved and not Rooms.room and type(data) == "table" and type(data.room) == "table" then
		becomeRoom(data.room, nil)
		Rooms.restart()
	end
	if Rooms.room and Rooms.room.host == 0 then
		Rooms.room.host = pl.UserId
		Rooms.room.hostName = pl.DisplayName
	end
	return type(data) == "table" and data.play == true
end

function Rooms.onLeave(pl)
	local R = Rooms.room
	if R and R.host == pl.UserId then
		for _, q in Players:GetPlayers() do
			if q ~= pl then
				R.host = q.UserId
				R.hostName = q.DisplayName
				Rooms.toast(q, "You're the host now")
				break
			end
		end
	end
	Rooms.onChange()
end

local function teleport(pl, ac, data)
	local opts = Instance.new("TeleportOptions")
	if ac then
		opts.ReservedServerAccessCode = ac
	end
	opts:SetTeleportData(data)
	local ok, err = pcall(function()
		TeleportService:TeleportAsync(game.PlaceId, { pl }, opts)
	end)
	return ok, err
end

-- make a room and send its maker there
function Rooms.create(pl, mode, pub, solo)
	if not MODES[mode] then
		mode = "versus"
	end
	pub = pub == true and not solo
	local info = { mode = mode, pub = pub, host = pl.UserId, hostName = pl.DisplayName, solo = solo }
	local function local_()
		info.code = solo and "SOLO" or (newCode() or "TEST")
		becomeRoom(info, pl)
		Rooms.restart()
		Rooms.play(pl)
		Rooms.onChange()
		return true, STUDIO and "Studio test: this server became the room (rooms get their own server in the live game)" or nil
	end
	if STUDIO then
		return local_()
	end
	local code = newCode()
	if not code then
		return false, "Couldn't make a room code. Try again."
	end
	info.code = code
	local okR, ac = pcall(function()
		return TeleportService:ReserveServer(game.PlaceId)
	end)
	if not okR or not ac then
		return false, "Rooms are busy. Try again in a moment."
	end
	if codeMap then
		pcall(function()
			codeMap:SetAsync(code, { ac = ac, mode = mode, pub = pub, host = pl.UserId, hostName = pl.DisplayName, solo = solo }, CODE_TTL)
		end)
	end
	Rooms.toast(pl, (solo and "Starting your match" or ("Room " .. code .. " ready")) .. " · teleporting...")
	local ok = teleport(pl, ac, { room = info, play = true })
	if not ok then
		return false, "Teleport failed. Try again."
	end
	return true
end

function Rooms.joinCode(pl, code)
	code = string.upper(tostring(code or "")):gsub("[^A-Z]", "")
	if #code ~= 5 then
		return false, "Room codes are 5 letters"
	end
	if Rooms.room and Rooms.room.code == code then
		Rooms.play(pl)
		return true
	end
	if not codeMap then
		return false, "Rooms aren't available right now"
	end
	local ok, v = pcall(function()
		return codeMap:GetAsync(code)
	end)
	if not ok then
		return false, "Rooms are busy. Try again."
	end
	if not v then
		return false, "No room with code " .. code
	end
	Rooms.toast(pl, "Joining room " .. code .. "...")
	local okT = teleport(pl, v.ac, { room = { code = code, mode = v.mode, pub = v.pub, host = v.host, hostName = v.hostName, solo = v.solo }, play = true })
	if not okT then
		return false, "Teleport failed. Try again."
	end
	return true
end

-- RANKED: join a public ranked room with space, or open a new one
function Rooms.ranked(pl)
	if Rooms.room and Rooms.G.settings.mode == "ranked" then
		Rooms.play(pl)
		return true
	end
	for _, r in Rooms.list() do
		if r.mode == "RANKED" and (r.n or 0) < 8 and not r.here then
			return Rooms.joinCode(pl, r.code)
		end
	end
	return Rooms.create(pl, "ranked", true, false)
end

function Rooms.list()
	local out = {}
	if Rooms.room and Rooms.room.pub then
		table.insert(
			out,
			{ code = Rooms.room.code, name = Rooms.room.hostName .. "'s room", mode = MODES[Rooms.G.settings.mode] or "MIXED", n = humans(), here = true }
		)
	end
	if listMap then
		local ok, items = pcall(function()
			return listMap:GetRangeAsync(Enum.SortDirection.Descending, 40)
		end)
		if ok and items then
			for _, it in items do
				local v = it.value
				if type(v) == "table" and not (Rooms.room and v.code == Rooms.room.code) then
					table.insert(out, { code = v.code, name = v.name, mode = v.mode, n = v.n })
				end
			end
		end
	end
	return out
end

-- back to a public server
function Rooms.leaveRoom(pl)
	if STUDIO or not Rooms.reserved then
		local G = Rooms.G
		Rooms.room = nil
		G.settings.mode = "versus"
		G.settings.bots = nil
		G.settings.minFighters = 4
		G.settings.winTarget = 7
		G.settings.ts, G.settings.grav = 1, 1
		G.settings.wOff, G.settings.mapOff = nil, nil
		Rooms.leaveFight(pl)
		Rooms.restart()
		Rooms.onChange()
		return true
	end
	Rooms.toast(pl, "Back to the lobby...")
	local ok = teleport(pl, nil, { play = false })
	if not ok then
		return false, "Teleport failed. Try again."
	end
	return true
end

---------------------------------------------------------------- host controls
local HP_STEPS = { 50, 100, 150, 200, 300 }
local WIN_STEPS = { 0, 3, 5, 7, 10, 15 }
local CRATE_STEPS = { 0.5, 1, 2, 3 }
local TS_STEPS = { 1, 0.5, 0.25, 0.1, 2 }
local GRAV_STEPS = { 1, 0.5, 0.25, 1.5, 2 }
local function nextIn(list, v)
	for i, x in list do
		if math.abs(x - v) < 1e-3 then
			return list[i % #list + 1]
		end
	end
	return list[1]
end

function Rooms.isHost(pl)
	return Rooms.room ~= nil and Rooms.room.host == pl.UserId
end

function Rooms.host(pl, key, val)
	local G, Game = Rooms.G, Rooms.Game
	if not Rooms.room then
		return false, "Host controls are for rooms. Make a room from the main menu."
	end
	if not Rooms.isHost(pl) then
		return false, "Only the host (" .. Rooms.room.hostName .. ") can change that"
	end
	local S = G.settings
	if S.mode == "ranked" and key ~= "pub" then
		return false, "Ranked rules can't be changed"
	end
	if key == "mode" and val == "ranked" then
		return false, "Ranked rooms come from the RANKED button"
	end
	if key == "mode" and MODES[val] then
		applyMode(val)
		if val == "sandbox" then
			S.bots = math.min(S.bots or 3, 7)
		elseif S.winTarget == 0 then
			S.winTarget = 5
		end
		Rooms.restart()
	elseif key == "pub" then
		Rooms.room.pub = val == true
		if not Rooms.room.pub and listMap then
			pcall(function()
				listMap:RemoveAsync(Rooms.room.code)
			end)
		end
	elseif key == "bots" then
		S.bots = math.clamp(math.floor(tonumber(val) or 3), 0, 7)
	elseif key == "hp" then
		S.hp = nextIn(HP_STEPS, S.hp or 100)
	elseif key == "win" then
		S.winTarget = nextIn(WIN_STEPS, S.winTarget or 5)
	elseif key == "cpu" then
		S.cpu = ((S.cpu or 0) + 1) % 4
	elseif key == "crate" then
		S.crate = nextIn(CRATE_STEPS, S.crate or 1)
	elseif key == "weapon" and type(val) == "string" then
		S.wOff = S.wOff or {}
		S.wOff[val] = not S.wOff[val] or nil
		if next(S.wOff) == nil then
			S.wOff = nil
		end
	elseif key == "map" and type(val) == "string" then
		S.mapOff = S.mapOff or {}
		S.mapOff[val] = not S.mapOff[val] or nil
		if next(S.mapOff) == nil then
			S.mapOff = nil
		end
		G.mapQueue = {}
	elseif key == "allWeapons" then
		S.wOff = nil
	elseif key == "allMaps" then
		S.mapOff = nil
		G.mapQueue = {}
	elseif key == "skip" then
		Rooms.restart()
	elseif key == "kick" and type(val) == "number" then
		local target = Players:GetPlayerByUserId(val)
		if target and target ~= pl then
			Rooms.leaveRoom(target)
		end
	else
		return false, "Unknown setting"
	end
	Rooms.onChange()
	return true
end

---------------------------------------------------------------- sandbox controls (anyone in a sandbox)
function Rooms.sandbox(pl, what, val, fighter)
	local G, Game, World = Rooms.G, Rooms.Game, Rooms.World
	if G.mode ~= "sandbox" then
		return false, "That's a sandbox button"
	end
	local S = G.settings
	if what == "respawn" then
		Game.sandboxRespawn(true)
	elseif what == "time" then
		S.ts = nextIn(TS_STEPS, S.ts or 1)
	elseif what == "grav" then
		S.grav = nextIn(GRAV_STEPS, S.grav or 1)
	elseif what == "add" then
		S.bots = math.min(7, (S.bots or 3) + 1)
		Rooms.balance()
		Game.sandboxRespawn(true)
	elseif what == "remove" then
		S.bots = math.max(0, (S.bots or 3) - 1)
		Rooms.balance()
	elseif (what == "give" or what == "crate") and type(val) == "string" then
		local def = nil
		for _, w in World.WEAPONS do
			if w.id == val then
				def = w
			end
		end
		if not def or not fighter or not fighter.alive then
			return false, "Jump in first"
		end
		if what == "give" then
			local x = math.clamp(fighter.x + fighter.face * 70, 40, G.map.W - 40)
			table.insert(G.items, World.makeItem("gun", x, fighter.y - 120, def, def.ammo, { vy = -200 }))
		else
			local x = math.clamp(fighter.x + fighter.face * 70, 40, G.map.W - 40)
			table.insert(G.items, World.makeItem("gun", x, math.max(40, fighter.y - 420), def, def.ammo, { vr = 5 }))
		end
	elseif what == "stage" then
		Rooms.restart()
	else
		return false, "Unknown sandbox button"
	end
	Rooms.onChange()
	return true
end
Rooms.balance = function() end

---------------------------------------------------------------- heartbeat: room list, online count
task.spawn(function()
	while true do
		local n = humans()
		if serverMap and n > 0 then
			pcall(function()
				serverMap:SetAsync(game.JobId ~= "" and game.JobId or "studio", n, 45)
			end)
			local ok, items = pcall(function()
				return serverMap:GetRangeAsync(Enum.SortDirection.Ascending, 200)
			end)
			if ok and items then
				local sum = 0
				for _, it in items do
					sum += tonumber(it.value) or 0
				end
				Rooms.online = sum
			end
		end
		local R = Rooms.room
		if R and R.pub and listMap and n > 0 and not STUDIO then
			pcall(function()
				listMap:SetAsync(R.code, { code = R.code, name = R.hostName .. "'s room", mode = MODES[Rooms.G.settings.mode] or "MIXED", n = n }, LIST_TTL)
			end)
		end
		Rooms.onChange()
		task.wait(12)
	end
end)

game:BindToClose(function()
	local R = Rooms.room
	if R and listMap then
		pcall(function()
			listMap:RemoveAsync(R.code)
		end)
	end
	if serverMap then
		pcall(function()
			serverMap:RemoveAsync(game.JobId)
		end)
	end
end)

local _ = HttpService
return Rooms

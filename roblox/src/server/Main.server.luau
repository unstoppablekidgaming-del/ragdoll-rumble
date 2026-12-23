--!nocheck
-- The server runs the real fight at 120 Hz and tells every screen what happened.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = RS:WaitForChild("Shared")
local Sim = Shared.Sim
local Core = require(Sim.Core)
local World = require(Sim.World)
local Game = require(Sim.Game)
local Player = require(Sim.Player)
local Net = require(Shared.Net)
local Cos = require(Shared.Data.Cosmetics)
local Profiles = require(script.Parent.Profiles)
local Rooms = require(script.Parent.Rooms)

local G, F = Core.G, Core.F
G.settings = { hp = 100, cpu = 0, crate = 1, mode = "versus", minFighters = 4, winTarget = 7 }

---------------------------------------------------------------- remotes
local folder = Instance.new("Folder")
folder.Name = "Net"
local function remote(cls, name)
	local r = Instance.new(cls)
	r.Name = name
	r.Parent = folder
	return r
end
local Snap = remote("RemoteEvent", "Snap")
local Ev = remote("RemoteEvent", "Ev")
local In = remote("UnreliableRemoteEvent", "In")
local Req = remote("RemoteFunction", "Req")
local Prof = remote("RemoteEvent", "Prof")
local Roster = remote("RemoteEvent", "Roster")
local Toast = remote("RemoteEvent", "Toast")
local Ping = remote("RemoteFunction", "Ping")
local RoomR = remote("RemoteEvent", "Room")
folder.Parent = RS

local wIndex = {}
for i, w in World.WEAPONS do
	wIndex[w.id] = i
end

local fighterOf = {} -- [player] = sim fighter
local inputs = {} -- [fighter] = latest input

---------------------------------------------------------------- roster (who is who, and what they wear)
local function look(pl)
	local d = Profiles.data[pl]
	local eq = d and d.eq or {}
	local pi, pit = Cos.find("paint", eq.paint or "")
	if not pi then
		pi, pit = 1, Cos.PAINTS[1]
	end
	return {
		paint = pi,
		colorHex = pit.c,
		hat = Cos.find("hat", eq.hat or "") or 0,
		top = Cos.find("top", eq.top or "") or 1,
		shoe = Cos.find("shoe", eq.shoe or "") or 1,
		trail = Cos.find("trail", eq.trail or "") or 1,
		fin = Cos.find("fin", eq.fin or "") or 1,
	}
end

local BOT_NAMES =
	{ "Sticky", "Noodle", "Twig", "Bonk", "Wobbles", "Scrap", "Flail", "Ziggy", "Pogo", "Biscuit", "Rumble", "Doodle", "Kebab", "Pixel", "Nugget", "Spud" }

local function sendRoster()
	local list = {}
	for _, p in G.players do
		table.insert(list, {
			idx = p.idx,
			name = p.name,
			userId = p.userId or 0,
			cpu = p.cpu,
			colorHex = p.colorHex,
			paint = p.look.paint,
			hat = p.look.hat,
			top = p.look.top,
			shoe = p.look.shoe,
			trail = p.look.trail,
			fin = p.look.fin,
			vip = p.vip or false,
			level = p.level or 0,
			rp = p.owner and Profiles.data[p.owner] and Profiles.data[p.owner].rp or nil,
			score = p.score,
			waiting = p.waiting,
		})
	end
	Roster:FireAllClients(list)
end

local function profileView(pl)
	local d = Profiles.data[pl]
	if not d then
		return nil
	end
	Profiles.ensureCh(d)
	local lv, into, need = Profiles.level(d.xp)
	local owned = {}
	for _, kind in Cos.KINDS do
		owned[kind] = {}
		for i, it in Cos.LIST[kind] do
			if Profiles.owns(pl, kind, it.n) then
				owned[kind][tostring(i)] = true
			end
		end
	end
	return {
		coins = d.coins,
		level = lv,
		xpInto = into,
		xpNeed = need,
		owned = owned,
		eq = d.eq,
		stats = d.stats,
		streak = d.streak,
		claimedToday = d.claimedDay == math.floor(os.time() / 86400),
		ch = d.ch,
		passes = d.passes,
		settings = d.settings,
		sxp = d.sxp or 0,
		tier = Profiles.tier(d.sxp or 0),
		sclaim = d.sclaim,
		shop = Cos.shopToday(math.floor(os.time() / 86400)),
		shopEnds = 86400 - os.time() % 86400,
		rp = d.rp or 0,
		rpBest = d.rpBest or 0,
		ranked = d.ranked,
	}
end

local function pushProfile(pl)
	local v = profileView(pl)
	if v then
		Prof:FireClient(pl, v)
	end
	local p = fighterOf[pl]
	local d = Profiles.data[pl]
	if p and d then
		local lk = look(pl)
		p.look = lk
		p.colorHex = lk.colorHex
		p.color = Core.hex(lk.colorHex)
		p.vip = d.passes.VIP == true
		p.level = Profiles.level(d.xp)
		sendRoster()
	end
	local ls = pl:FindFirstChild("leaderstats")
	if ls and d then
		ls.Wins.Value = d.stats.wins
		ls.Kills.Value = d.stats.kills
	end
end
Profiles.onChange = pushProfile
Profiles.toast = function(pl, text)
	Toast:FireClient(pl, text)
end

---------------------------------------------------------------- bots fill empty seats
local function humans()
	local n = 0
	for _, p in G.players do
		if not p.cpu then
			n += 1
		end
	end
	return n
end

local botN = 0
local function addBot()
	botN += 1
	local paint = math.random(1, #Cos.PAINTS - 2)
	local slot = { cpu = true, name = BOT_NAMES[(botN - 1) % #BOT_NAMES + 1], colorHex = Cos.PAINTS[paint].c }
	local p = Game.addPlayer(slot)
	p.look = {
		paint = paint,
		colorHex = slot.colorHex,
		hat = math.random() < 0.8 and math.random(1, 35) or 0,
		top = math.random(1, 40),
		shoe = math.random(1, 21),
		trail = 1,
		fin = math.random() < 0.3 and math.random(2, #Cos.FINISHERS) or 1,
	}
	return p
end

local function balanceBots()
	local h = humans()
	local want
	if #Players:GetPlayers() == 0 then
		want = 0
	elseif G.settings.mode == "ranked" then
		want = h >= 2 and 0 or 1
	elseif G.settings.bots then
		want = math.min(G.settings.bots, 8 - h)
	else
		want = math.max(0, (G.settings.minFighters or 4) - h)
	end
	local bots = {}
	for _, p in G.players do
		if p.cpu then
			table.insert(bots, p)
		end
	end
	while #bots > want do
		Game.removePlayer(table.remove(bots))
	end
	while #bots < want and #G.players < 8 do
		table.insert(bots, addBot())
	end
	local sbx = G.settings.mode == "sandbox"
	for i, b in bots do
		b.dummy = sbx or nil
		if sbx then
			b.name = "DUMMY " .. i
		elseif string.sub(b.name, 1, 6) == "DUMMY " then
			b.name = BOT_NAMES[math.random(1, #BOT_NAMES)]
		end
	end
end

local baseStart = Game.startRound
Game.startRound = function()
	balanceBots()
	baseStart()
	sendRoster()
end

---------------------------------------------------------------- rewards
local winStreak = {}
local Ranks = require(RS.Shared.Data.Ranks)
local function isRanked()
	return G.settings.mode == "ranked" and G.mode == "versus"
end
-- real players in the fight: against only bots, ranked gains are halved
local function rankedScale(pl, n)
	local humansIn = 0
	for _, p in G.players do
		if p.owner and not p.waiting then
			humansIn += 1
		end
	end
	if n > 0 and humansIn < 2 then
		return math.max(1, math.floor(n / 2))
	end
	local _ = pl
	return n
end
F.onKill = function(victim, killer, how, o)
	if G.mode == "sandbox" then
		return -- practice: no coins, no stats
	end
	local kp = killer and killer.owner
	local vp = victim.owner
	if vp then
		local d = Profiles.data[vp]
		if d then
			d.stats.deaths += 1
			if isRanked() then
				Profiles.addRp(vp, Ranks.PTS.death, nil)
			end
		end
	end
	if isRanked() and kp and killer ~= victim and Profiles.data[kp] then
		local pts = vp and Ranks.PTS.killHuman or Ranks.PTS.kill
		Profiles.addRp(kp, rankedScale(kp, pts), nil)
	end
	if kp and killer ~= victim then
		local d = Profiles.data[kp]
		if d then
			d.stats.kills += 1
			Profiles.addCoins(kp, 10, nil)
			Profiles.addXp(kp, 15)
			Profiles.bump(kp, "kills")
			if o.melee then
				Profiles.bump(kp, "melee")
			end
			if o.bullet then
				Profiles.bump(kp, "gun")
			end
			if o.explosion then
				Profiles.bump(kp, "boom")
			end
			if o.fell then
				Profiles.bump(kp, "knock")
			end
			pushProfile(kp)
		end
	end
end

F.onCombo = function(p)
	if p.owner then
		Profiles.bump(p.owner, "combo")
	end
end

F.onBossKill = function(src)
	for _, p in G.players do
		local pl = p.owner
		if pl and not p.waiting then
			Profiles.addCoins(pl, p == src and 60 or 40, p == src and "WARDEN DOWN · FINAL BLOW" or "WARDEN DOWN")
			Profiles.addXp(pl, 40)
			pushProfile(pl)
		end
	end
end

F.onMatchEnd = function(w)
	if isRanked() then
		for _, p in G.players do
			local q = p.owner
			local d = q and Profiles.data[q]
			if d and not p.waiting then
				d.ranked = d.ranked or { played = 0, won = 0 }
				d.ranked.played += 1
				if p == w then
					d.ranked.won += 1
					Profiles.addRp(q, rankedScale(q, Ranks.PTS.matchWin), "RANKED MATCH WIN")
				else
					Profiles.addRp(q, Ranks.PTS.matchLoss, "RANKED MATCH")
				end
				pushProfile(q)
			end
		end
	end
	local pl = w and w.owner
	if pl then
		Profiles.addCoins(pl, 100, "MATCH WIN")
		Profiles.addXp(pl, 80)
		pushProfile(pl)
	end
end

F.onRoundEnd = function(w, info)
	if G.mode == "sandbox" then
		return
	end
	if info and info.boss ~= nil then
		for _, p in G.players do
			local pl = p.owner
			if pl and not p.waiting then
				local d = Profiles.data[pl]
				if d then
					d.stats.rounds += 1
					Profiles.bump(pl, "played")
					Profiles.addXp(pl, 10)
					if info.boss then
						d.stats.wins += 1
						Profiles.bump(pl, "rounds")
						Profiles.addCoins(pl, 25 + 10 * (info.level or 1), "LEVEL " .. tostring(info.level or 1) .. " CLEARED")
					end
					pushProfile(pl)
				end
			end
		end
		return
	end
	for _, p in G.players do
		local pl = p.owner
		if pl and not p.waiting then
			local d = Profiles.data[pl]
			if d then
				d.stats.rounds += 1
				Profiles.bump(pl, "played")
				Profiles.addXp(pl, 10)
				if isRanked() then
					Profiles.addRp(pl, p == w and rankedScale(pl, Ranks.PTS.roundWin) or Ranks.PTS.roundLoss, p == w and "ROUND WIN" or nil)
				end
				if p == w then
					d.stats.wins += 1
					Profiles.addCoins(pl, 25, "ROUND WIN")
					Profiles.addXp(pl, 30)
					Profiles.bump(pl, "rounds")
					winStreak[pl] = (winStreak[pl] or 0) + 1
					if winStreak[pl] % 3 == 0 then
						Profiles.bump(pl, "streak")
						Profiles.addCoins(pl, 30, "3 IN A ROW")
					end
					d.stats.best = math.max(d.stats.best or 0, winStreak[pl])
				elseif G.mode == "tag" and p.alive then
					Profiles.addCoins(pl, 15, "SURVIVED")
				else
					winStreak[pl] = 0
					Profiles.addCoins(pl, 5, nil)
				end
				pushProfile(pl)
			end
		end
	end
end

---------------------------------------------------------------- room state, joining and leaving the fight
local function sendRoom(pl)
	local st = Rooms.state()
	if pl then
		RoomR:FireClient(pl, st)
	else
		RoomR:FireAllClients(st)
	end
end

-- QUICK JOIN / PLAY: take a seat in this server's fight
local function playFight(pl)
	if fighterOf[pl] then
		return true
	end
	local d = Profiles.data[pl]
	if not d then
		return false, "Still loading your profile..."
	end
	if #G.players >= 8 then
		for _, q in G.players do
			if q.cpu then
				Game.removePlayer(q)
				break
			end
		end
	end
	if #G.players >= 8 then
		return false, "This arena is full (8 fighters). Try ONLINE ROOMS."
	end
	local lk = look(pl)
	local p = Game.addPlayer({ cpu = false, name = pl.DisplayName, userId = pl.UserId, colorHex = lk.colorHex })
	p.owner = pl
	p.look = lk
	p.vip = d.passes.VIP == true
	p.level = Profiles.level(d.xp)
	fighterOf[pl] = p
	pushProfile(pl)
	sendRoster()
	if not G.map then
		Game.startRound()
	elseif G.mode == "sandbox" then
		local s = Game.sandboxSpot(math.random(1, 9), {})
		p.waiting = false
		p:spawn(s[1], s[2])
	elseif G.state == "play" or G.state == "countdown" then
		local fighting = 0
		for _, q in G.players do
			if q.alive and not q.cpu then
				fighting += 1
			end
		end
		if fighting == 0 then
			Game.startRound() -- only bots were playing: restart so the newcomer gets in now
		end
	end
	return true
end

local function leaveFight(pl)
	local p = fighterOf[pl]
	if p then
		if p.alive then
			Core.ev("left", p.idx)
		end
		inputs[p] = nil
		Game.removePlayer(p)
		fighterOf[pl] = nil
		balanceBots()
		sendRoster()
	end
	return true
end

Rooms.G, Rooms.Game, Rooms.World = G, Game, World
Rooms.onChange = function()
	sendRoom()
end
Rooms.toast = function(pl, text)
	Toast:FireClient(pl, text)
end
Rooms.play = function(pl)
	playFight(pl)
end
Rooms.leaveFight = leaveFight
Rooms.balance = function()
	balanceBots()
	sendRoster()
end
Rooms.restart = function()
	if #Players:GetPlayers() > 0 then
		Game.startRound()
	end
end

---------------------------------------------------------------- players
local function onJoin(pl)
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	local wv = Instance.new("IntValue")
	wv.Name = "Wins"
	wv.Parent = ls
	local kv = Instance.new("IntValue")
	kv.Name = "Kills"
	kv.Parent = ls
	ls.Parent = pl
	local d = Profiles.load(pl)
	if not pl.Parent then
		Profiles.release(pl)
		return
	end
	local autoPlay = Rooms.onJoin(pl)
	pushProfile(pl)
	sendRoster()
	sendRoom()
	-- the first person in an empty server starts the background fight (bots) behind the main menu
	if not G.map then
		Game.startRound()
	end
	if autoPlay then
		playFight(pl)
	end
end

Players.PlayerAdded:Connect(onJoin)
Players.PlayerAdded:Connect(function()
	task.spawn(Profiles.updateFriends)
end)
for _, pl in Players:GetPlayers() do
	task.spawn(onJoin, pl)
end

Players.PlayerRemoving:Connect(function(pl)
	task.defer(Rooms.onLeave, pl)
	task.defer(Profiles.updateFriends)
	local p = fighterOf[pl]
	if p then
		if p.alive then
			Core.ev("left", p.idx)
		end
		inputs[p] = nil
		Game.removePlayer(p)
		fighterOf[pl] = nil
		sendRoster()
	end
	winStreak[pl] = nil
	Profiles.release(pl)
end)

game:BindToClose(function()
	for _, pl in Players:GetPlayers() do
		Profiles.save(pl)
	end
end)

task.spawn(function()
	while true do
		task.wait(90)
		for _, pl in Players:GetPlayers() do
			Profiles.save(pl)
		end
	end
end)

---------------------------------------------------------------- input and requests
local inBudget = {} -- [player] = { tokens, last time }: more than 300 input packets a second are dropped
Players.PlayerRemoving:Connect(function(pl)
	inBudget[pl] = nil
end)
In.OnServerEvent:Connect(function(pl, b)
	local p = fighterOf[pl]
	if not p then
		return
	end
	local now = os.clock()
	local q = inBudget[pl]
	if not q then
		q = { 300, now }
		inBudget[pl] = q
	end
	q[1] = math.min(300, q[1] + (now - q[2]) * 300)
	q[2] = now
	if q[1] < 1 then
		return
	end
	q[1] -= 1
	local msg = Net.decodeInput(b)
	if not msg then
		return
	end
	inputs[p] = msg.inp
	p.netPos = msg.pos
end)

Req.OnServerInvoke = function(pl, what, a, b)
	if what == "play" then
		return playFight(pl)
	elseif what == "leave" then
		return leaveFight(pl)
	elseif what == "create" then
		return Rooms.create(pl, a, b == "pub", b == "solo")
	elseif what == "join" then
		return Rooms.joinCode(pl, a)
	elseif what == "rooms" then
		return true, Rooms.list()
	elseif what == "leaveRoom" then
		return Rooms.leaveRoom(pl)
	elseif what == "host" then
		return Rooms.host(pl, a, b)
	elseif what == "sbx" then
		return Rooms.sandbox(pl, a, b, fighterOf[pl])
	elseif what == "room" then
		sendRoom(pl)
		return true
	elseif what == "ranked" then
		return Rooms.ranked(pl)
	end
	local ok, err = Profiles.request(pl, what, a, b)
	pushProfile(pl)
	return ok, err
end

Ping.OnServerInvoke = function()
	return true
end

---------------------------------------------------------------- the loop
local snapT = 0
local rosterT = 0
local lagT = 0
RunService.Heartbeat:Connect(function(dt)
	if not G.map then
		return
	end
	dt = math.min(dt, 0.1)
	-- how far in the past each player sees the others: their connection (measured here, by the server)
	-- plus the 75 ms the client smooths over
	lagT -= dt
	if lagT <= 0 then
		lagT = 0.5
		for pl, p in fighterOf do
			p.lag = math.clamp(pl:GetNetworkPing() + 0.075, 0, Game.MAX_LAG)
		end
	end
	local ok, err = pcall(Game.frame, dt, function(p)
		return inputs[p]
	end)
	if not ok then
		warn("Ragdoll Rumble sim error: " .. tostring(err))
	end
	if #G.events > 0 then
		Ev:FireAllClients(G.events)
		G.events = {}
	end
	snapT += dt
	if snapT >= 0.03 then -- 30 per second
		snapT = 0
		local okE, buf = pcall(Net.encode, G, wIndex)
		if okE then
			Snap:FireAllClients(buf)
		else
			warn("snapshot error: " .. tostring(buf))
		end
	end
	rosterT += dt
	if rosterT > 2 then
		rosterT = 0
		sendRoster()
	end
	-- nobody left: stop until someone joins
	if humans() == 0 and #Players:GetPlayers() == 0 then
		G.map = nil
		for i = #G.players, 1, -1 do
			Game.removePlayer(G.players[i])
		end
	end
end)

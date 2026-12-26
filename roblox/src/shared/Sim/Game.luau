--!nocheck
-- Match flow: map rotation, spawning, rounds, tag mode, crates and the fixed-step loop. Runs on the server
-- (and headless in tests). Clients only mirror what it sends.
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)
local Player = require(script.Parent.Player)
local Combat = require(script.Parent.Combat)
local AI = require(script.Parent.AI)
local Boss = require(script.Parent.Boss)
local CineMoves = require(script.Parent.CineMoves)

local G, F, ev = Core.G, Core.F, Core.ev
local STEP = Core.STEP
local rand, clamp, lerp, hypot, pick = Core.rand, Core.clamp, Core.lerp, Core.hypot, Core.pick

local Game = {}

Game.WIN_LINES = {
	"STILL STANDING",
	"NOT EVEN CLOSE",
	"CALCULATED",
	"TOO CLEAN",
	"LAST STICK STANDING",
	"UNTOUCHABLE",
	"SKILL DIFFERENCE",
	"ABSOLUTELY NO NOTES",
	"THE FLOOR WAS LAVA",
	"HOW?!",
	"POETRY IN MOTION",
	"BOW DOWN",
	"SIT DOWN",
	"TOO EASY",
	"THAT WAS RUDE",
	"NOBODY TOUCH ME",
	"WARMING UP",
	"BUILT DIFFERENT",
	"TEXTBOOK",
	"FLAWLESS-ISH",
	"WHO TAUGHT YOU TO FIGHT?",
	"UNSTOPPABLE",
	"STICK SUPREMACY",
	"BEND THE KNEE",
	"PURE INSTINCT",
	"DID ANYONE SEE THAT?",
	"CLIP IT",
	"SEND THE REPLAY",
	"MAIN CHARACTER",
	"NOT TODAY",
	"THE CROWD GOES WILD",
	"SPOTLESS",
	"TOO FAST",
	"ONE STICK ARMY",
	"ALL ACCORDING TO PLAN",
	"COLD BLOODED",
	"TAKE NOTES",
	"SCHOOLED",
	"CERTIFIED MENACE",
	"SWEATING? NEVER",
	"BIG BRAIN PLAYS",
	"STAY HUMBLE",
	"LIGHTS OUT",
	"GOOD LUCK NEXT TIME",
	"RAGDOLLED",
	"THE LAST ONE UP",
}
local TAG_TIME = 60

local function shuffle(t)
	for i = #t, 2, -1 do
		local j = math.random(1, i)
		t[i], t[j] = t[j], t[i]
	end
	return t
end
Game.shuffle = shuffle

---------------------------------------------------------------- players
function Game.addPlayer(slot)
	local used = {}
	for _, p in G.players do
		used[p.idx] = true
	end
	local idx = 1
	while used[idx] do
		idx += 1
	end
	local p = Player.new(idx, slot)
	p.noBody = not G.isClient and not slot.body
	p.waiting = true
	table.insert(G.players, p)
	return p
end

function Game.removePlayer(p)
	for i, q in G.players do
		if q == p then
			table.remove(G.players, i)
			break
		end
	end
	if G.tag and G.tag.it == p then
		local alive = {}
		for _, q in G.players do
			if q.alive then
				table.insert(alive, q)
			end
		end
		G.tag.it = #alive > 0 and pick(alive) or nil
	end
	-- forget references held by others
	for _, q in G.players do
		if q.lastHit == p then
			q.lastHit = nil
		end
	end
end

---------------------------------------------------------------- maps
local function mapOk(m, mode)
	if mode == "boss" then
		return m.boss == true
	end
	if m.boss then
		return false
	end
	local off = G.settings.mapOff
	if off and off[m.id] then
		return false
	end
	if mode == "sandbox" then
		return not m.tagOnly and not m.liminal and not m.cage
	end
	if mode == "tag" then
		return m.tagOnly == true
	end
	if m.tagOnly or m.liminal then
		return false
	end
	return (m.cage and true or false) == (mode == "cage")
end

function Game.nextMapDef()
	G.roundN = (G.roundN or 0) + 1
	local mode = G.mode
	if G.forceMap then
		local d = World.mapById(G.forceMap)
		G.forceMap = nil
		if d then
			return d
		end
	end
	if G.roundN % 10 == 0 and mode == "versus" and not G.settings.mapOff then
		local lim = {}
		for _, m in World.MAPS do
			if m.liminal then
				table.insert(lim, m)
			end
		end
		if #lim > 0 then
			G.limIdx = (G.limIdx or 0) + 1
			return lim[(G.limIdx - 1) % #lim + 1]
		end
	end
	G.mapQueue = G.mapQueue or {}
	if #G.mapQueue == 0 or G.queueMode ~= mode then
		G.queueMode = mode
		local list = {}
		for _, m in World.MAPS do
			if mapOk(m, mode) then
				table.insert(list, m)
			end
		end
		if #list == 0 then
			local off = G.settings.mapOff
			G.settings.mapOff = nil
			for _, m in World.MAPS do
				if mapOk(m, mode) then
					table.insert(list, m)
				end
			end
			G.settings.mapOff = off
		end
		G.mapQueue = shuffle(list)
		if G.lastMap and #G.mapQueue > 1 and G.mapQueue[#G.mapQueue] == G.lastMap then
			table.insert(G.mapQueue, 1, table.remove(G.mapQueue))
		end
	end
	local d = table.remove(G.mapQueue)
	G.lastMap = d
	return d
end

local function okPlat(s)
	return s
		and s.alive
		and not s.move
		and not s.swing
		and not s.loose
		and not s.bouncy
		and not s.conv
		and not s.crumble
		and not (s.hp and s.hp > 0)
		and not s.heat
		and not s.spiky
end

local function lasered(c)
	for _, L in G.map.lasers do
		local a = math.atan2(c[2] - 40 - L.y, c[1] - L.x) / math.pi
		if a >= math.min(L.a0, L.a1) - 0.06 and a <= math.max(L.a0, L.a1) + 0.06 then
			return true
		end
	end
	return false
end

function Game.spawnPoints(n)
	local def = G.map.def
	local raw = {}
	for _, s in def.spawns do
		table.insert(raw, { s[1], s[2] })
	end
	shuffle(raw)
	local sp = {}
	for _, s in raw do
		local q = World.safeSpawn(s[1], s[2], sp)
		if q then
			table.insert(sp, q)
		end
	end
	if #sp == 0 then
		for _, s in raw do
			table.insert(sp, { s[1], s[2] })
		end
	end
	if #sp < n then
		local near, extra = {}, {}
		for _, off in { 80, -80, 160, -160 } do
			for _, bb in raw do
				local c = { bb[1] + off, bb[2] }
				local gb = World.groundBelow(c[1], c[2] - 6, 30)
				if gb and math.abs(gb.y - bb[2]) < 6 and okPlat(gb) then
					table.insert(near, c)
				end
			end
		end
		for _, s in G.map.plats do
			if okPlat(s) and s.w >= 90 then
				for x = s.x + 45, s.x + s.w - 45, 60 do
					table.insert(extra, { x, s.y })
				end
			end
		end
		shuffle(extra)
		for _, pass in { { near, 100 }, { near, 70 }, { extra, 110 }, { extra, 70 } } do
			for _, c in pass[1] do
				if #sp >= n then
					break
				end
				if World.spawnBad(c[1], c[2]) or lasered(c) then
					continue
				end
				local ok = true
				for _, t in sp do
					if not (math.abs(t[1] - c[1]) > pass[2] or math.abs(t[2] - c[2]) > 90) then
						ok = false
						break
					end
				end
				if ok then
					table.insert(sp, c)
				end
			end
		end
	end
	local base, k = #sp, 0
	while #sp < n do
		local bb = sp[k % base + 1]
		local off = (k // base + 1) * 70 * (k % 2 == 1 and -1 or 1)
		k += 1
		table.insert(
			sp,
			World.safeSpawn(bb[1] + off, bb[2], sp) or World.safeSpawn(bb[1] - off, bb[2], sp) or World.safeSpawn(bb[1], bb[2], {}) or { bb[1], bb[2] }
		)
	end
	return sp
end

function Game.resetWorld(def)
	G.map = World.loadMap(def)
	G.projs, G.items, G.rags, G.feed = {}, {}, {}, {}
	G.props = {}
	for _, pr in def.props or {} do
		local p = World.makeProp(pr[1], pr[2], pr[3])
		if pr[4] then
			for k, v in pr[4] do
				p[k] = v
			end
		end
		p.hp0 = p.hp
		table.insert(G.props, p)
	end
	G.slow, G.timeScale, G.hitstop, G.roundOver = 0, 1, 0, 0
	G.kc, G.cine = nil, nil
	G.crateT = 1.2
	G.tag = nil
	G.boss = nil
	G.mapSerial = (G.mapSerial or 0) + 1
	local sp = Game.spawnPoints(#G.players)
	for i, p in G.players do
		local s = sp[(i - 1) % #sp + 1]
		p.waiting = false
		p:spawn(s[1], s[2])
		-- spawns high above the floor drop in limp instead of floating
		local h = 0
		while h < 380 and not World.solidAt(p.x, p.y - p.h - h - 12, true) do
			h += 10
		end
		if h > 60 then
			p.y -= h - 20
			p.lastBY = p.y
			p.vy = 150
			p.limp = 0.45
			p.muscle = 0.1
			p:computePose(0)
		end
	end
	ev("map", def.id, G.mapSerial)
end

---------------------------------------------------------------- rounds
function Game.pickMode()
	local n = #G.players
	local fixed = G.settings.mode
	-- every mode keeps its own maps and rules: nothing is mixed in (an old "mix" setting means versus)
	if fixed and fixed ~= "mix" then
		if fixed == "tag" and n < 2 then
			return "versus"
		end
		if fixed == "versus" or fixed == "ranked" then
			return "versus" -- ranked plays versus rules on versus maps
		end
		return fixed
	end
	return "versus"
end

function Game.startRound()
	local was = G.mode
	G.mode = Game.pickMode()
	if G.mode == "boss" and was ~= "boss" then
		G.bossLevel = 1
	end
	G.bossLevel = G.bossLevel or 1
	local def = Game.nextMapDef()
	Game.resetWorld(def)
	G.round = (G.round or 0) + 1
	G.state = "countdown"
	G.cd = 2.4
	G.winLine = nil
	local sub
	if G.mode == "boss" then
		G.boss = Boss.make(G.bossLevel)
		for _, p in G.players do
			p.score = G.bossLevel - 1
		end
		sub = "LEVEL " .. G.bossLevel .. " · THE WARDEN"
	elseif G.mode == "sandbox" then
		sub = "SANDBOX · TRAINING DUMMIES · NO ROUNDS"
	elseif G.mode == "tag" then
		sub = "TAG · ROUND " .. G.round .. " · DON'T BE IT WHEN THE FUSE RUNS OUT"
	elseif G.mode == "cage" then
		sub = "CAGE FIGHT · ROUND " .. G.round .. " · " .. string.upper(def.gim or "")
	else
		sub = "ROUND " .. G.round .. " · " .. string.upper(def.gim or "")
	end
	ev("card", string.upper(def.name), sub)
end

function Game.endRound()
	if G.mode == "boss" then
		local won = G.boss ~= nil and G.boss.gone == true
		G.state = "roundEnd"
		G.endT = 3
		G.roundWinner = nil
		if won then
			for _, p in G.players do
				p.stats.wins += 1
			end
			G.winLine = { text = "LEVEL " .. G.bossLevel .. " CLEARED", sub = "THE WARDEN RETURNS STRONGER", col = "#7dff6a" }
			G.bossLevel += 1
		else
			G.winLine = { text = "DEFEATED", sub = "THE WARDEN HELD AT LEVEL " .. G.bossLevel .. " · BACK TO LEVEL 1", col = "#ff3d6a" }
			G.bossLevel = 1
		end
		ev("win", G.winLine.text, G.winLine.sub, G.winLine.col, 0)
		if F.onRoundEnd then
			F.onRoundEnd(nil, { boss = won, level = won and G.bossLevel - 1 or nil })
		end
		return
	end
	local alive = {}
	for _, p in G.players do
		if p.alive then
			table.insert(alive, p)
		end
	end
	local w = #alive == 1 and alive[1] or nil
	G.state = "roundEnd"
	G.endT = 3.2
	if w then
		w.score += 1
		w.stats.wins += 1
		G.winLine = { text = pick(Game.WIN_LINES), sub = string.upper(w.name) .. " TAKES THE ROUND", col = w.colorHex }
	else
		G.winLine = { text = pick({ "NOBODY WINS", "MUTUAL DESTRUCTION", "DRAW!" }), sub = "EVERYONE WENT DOWN", col = "#ffffff" }
	end
	G.roundWinner = w
	ev("win", G.winLine.text, G.winLine.sub, G.winLine.col, w and w.idx or 0)
	if F.onRoundEnd then
		F.onRoundEnd(w)
	end
	-- first to the win target takes the match
	local tgt = G.settings.winTarget or 0
	if w and tgt > 0 and w.score >= tgt then
		G.state = "matchEnd"
		G.endT = 7
		G.matchWinner = w
		ev("match", w.idx, string.upper(w.name), w.colorHex)
		if F.onMatchEnd then
			F.onMatchEnd(w)
		end
	end
end

---------------------------------------------------------------- tag mode
function Game.tagStart()
	local alive = {}
	for _, p in G.players do
		if p.alive then
			table.insert(alive, p)
		end
	end
	if #alive == 0 then
		return
	end
	G.tag = { it = pick(alive), t = TAG_TIME, immune = {}, tick = 99 }
	G.tag.it.tagFreeze = 1.2
	ev("banner", string.upper(G.tag.it.name) .. " IS IT!", G.tag.it.colorHex)
end

function Game.tagPass(from, to)
	local T = G.tag
	if not T or T.it ~= from or to == from or not to.alive or G.state ~= "play" then
		return false
	end
	if (T.immune[to] or 0) > G.t then
		return false
	end
	T.it = to
	T.immune[from] = G.t + 1.6
	to.tagFreeze = 0.7
	local x, y = (from.x + to.x) / 2, (from.y + to.y) / 2 - 45
	ev("ring", x, y, 70, "#ffffff")
	ev("spark", x, y, -math.pi / 2, math.pi, 18, to.colorHex)
	ev("pop", to.x, to.y - 110, "TAGGED!", to.colorHex)
	ev("snd", "punch", x, y)
	ev("banner", string.upper(to.name) .. " IS IT!", to.colorHex)
	return true
end
F.tagPass = Game.tagPass

local function tagRespawn(p)
	local it = G.tag and G.tag.it
	local sp = {}
	for _, s in G.map.def.spawns do
		table.insert(sp, s)
	end
	if it then
		table.sort(sp, function(a, c)
			return hypot(a[1] - it.x, a[2] - it.y) > hypot(c[1] - it.x, c[2] - it.y)
		end)
	end
	local s = World.safeSpawn(sp[1][1], sp[1][2], {}) or sp[1]
	p:spawn(s[1], s[2])
	p.spawnInv = 1.2
	ev("ring", p.x, p.y - 40, 60, p.colorHex)
end

local function tagBoom()
	local T = G.tag
	local it = T.it
	T.t = 0
	if it and it.alive then
		ev("impact", it.idx, 2)
		ev("boom", it.x, it.y - 40, 120)
		it:die(rand(-600, 600), -1100, nil, "Tag Fuse", { explosion = true })
	end
	for _, p in G.players do
		if p ~= it then
			p.score += 1
			p.stats.wins += 1
		end
	end
	G.state = "roundEnd"
	G.endT = 3.4
	G.roundWinner = nil
	G.winLine = { text = "KABOOM!", sub = (it and string.upper(it.name) or "IT") .. " WAS IT · EVERYONE ELSE SCORES", col = it and it.colorHex or "#ffffff" }
	ev("win", G.winLine.text, G.winLine.sub, G.winLine.col, 0)
	if F.onRoundEnd then
		F.onRoundEnd(nil)
	end
end

local function updateTag(dt)
	local T = G.tag
	if G.mode ~= "tag" then
		return
	end
	for _, p in G.players do
		if not p.alive and not p.waiting and G.state == "play" and G.t - (p.deathT or 0) > 1.8 then
			tagRespawn(p)
		end
	end
	if not T or G.state ~= "play" then
		return
	end
	if not T.it then
		Game.tagStart()
		return
	end
	T.t -= dt
	local it = T.it
	if it.alive and not ((it.tagFreeze or 0) > 0) then
		for _, q in G.players do
			if
				q ~= it
				and q.alive
				and math.abs(q.x - it.x) < (q.w + it.w) / 2 + 10
				and math.abs((q.y - q.h / 2) - (it.y - it.h / 2)) < (q.h + it.h) / 2 + 4
				and Game.tagPass(it, q)
			then
				break
			end
		end
	end
	if T.t <= 0 then
		tagBoom()
	end
end

function AI.tagAI(p, A, dt)
	local T, m = G.tag, G.map
	local it = T.it
	if it == p then
		local best, bd = nil, 1e9
		for _, q in G.players do
			if q ~= p and q.alive and not ((T.immune[q] or 0) > G.t) then
				local d = hypot(q.x - p.x, (q.y - p.y) * 1.5)
				if d < bd then
					bd, best = d, q
				end
			end
		end
		return { tgt = best, goal = best and { x = best.x, y = best.y } or { x = m.W / 2, y = m.H / 2 }, flee = false }
	end
	A.fleeT = (A.fleeT or 0) - dt
	if
		it
		and (not A.flee or A.fleeT <= 0 or hypot(A.flee.x - it.x, A.flee.y - it.y) < 450 or (math.abs(A.flee.x - p.x) < 40 and math.abs(A.flee.y - p.y) < 60))
	then
		local best, bs = nil, -1e9
		local pts = {}
		for _, s in m.def.spawns do
			table.insert(pts, s)
		end
		for _, s in m.plats do
			if s.alive and s.w >= 140 and not s.swing then
				table.insert(pts, { s.x + s.w / 2, s.y })
			end
		end
		for _, q in pts do
			local sc = hypot(q[1] - it.x, (q[2] - it.y) * 1.2) - hypot(q[1] - p.x, q[2] - p.y) * 0.35 + rand(0, 200)
			if sc > bs then
				bs, best = sc, { x = q[1], y = q[2] }
			end
		end
		A.flee = best
		A.fleeT = rand(1.8, 3)
	end
	local close = it and it.alive and hypot(it.x - p.x, it.y - p.y) < 85
	return { tgt = close and it or nil, goal = A.flee or { x = m.W / 2, y = m.H / 2 }, flee = not close }
end

---------------------------------------------------------------- the loop
function Game.step(dt)
	G.t += dt
	if G.state == "countdown" then
		local prev = math.ceil(G.cd - 0.4)
		G.cd -= dt
		local now = math.ceil(G.cd - 0.4)
		if now ~= prev and now >= 1 and now <= 3 then
			ev("snd", "tick", 0, 0)
		end
		if G.cd <= 0 then
			G.state = "play"
			ev("fight")
			if G.mode == "tag" then
				Game.tagStart()
			end
		end
	end
	World.updateMap(dt)
	for _, p in G.players do
		if p.netPos and p.alive then
			Game.applyNetPos(p)
		end
		p:update(dt)
		Game.trail(p, dt)
	end
	if G.mode == "tag" then
		updateTag(dt)
	elseif G.mode == "boss" then
		Boss.update(dt)
	elseif G.mode == "sandbox" then
		Game.sandboxStep(dt)
	end
	World.updateProps(dt)
	World.updateItems(dt)
	Combat.updateProjs(dt)
	if G.state == "play" and G.mode ~= "tag" then
		G.crateT -= dt
		if G.crateT <= 0 then
			G.crateT = rand(3.2, 6.2) / (G.settings.crate or 1)
			local n = 0
			for _, it in G.items do
				if it.kind == "crate" then
					n += 1
				end
			end
			if n < ((G.settings.crate or 1) > 2 and 6 or 3) then
				World.spawnCrate()
			end
		end
	end
end

-- the last quarter second of each fighter's path, so hits can be checked against what the attacker saw
Game.MAX_LAG = 0.2
function Game.trail(p, dt)
	if not p.alive then
		p.trail = nil
		return
	end
	p.trailT = (p.trailT or 0) + dt
	local tr = p.trail
	if not tr then
		tr = {}
		p.trail = tr
	elseif p.trailT < 0.016 then
		return
	end
	p.trailT = 0
	table.insert(tr, { p.x, p.y, G.t })
	if #tr > 16 then
		table.remove(tr, 1)
	end
end

-- Is this position somewhere the player could really have got to? Each player has a travel budget that
-- refills a bit faster than anyone can move (running is 440 px/s, flying kicks 680, falling 1150) and is
-- topped up by every knock, so honest players never notice it and teleport / speed cheats get pulled back.
local BUD = {
	side = { rate = 1000, cap = 800 },
	up = { rate = 1000, cap = 700 },
	down = { rate = 1900, cap = 900 },
}
function Game.moveOk(p, n)
	if n.x ~= n.x or n.y ~= n.y or math.abs(n.x) > 1e5 or math.abs(n.y) > 1e5 then
		return false
	end
	local now = G.rt or 0
	local M = p.moveB
	if not M or M.kb ~= p.kb then
		-- spawned or knocked: start again from wherever the server and the player agreed
		M = { kb = p.kb, x = n.x, y = n.y, t = now, side = BUD.side.cap, up = BUD.up.cap, down = BUD.down.cap }
		p.moveB = M
		return true
	end
	local dt = math.max(0, now - M.t)
	M.t = now
	for k, b in BUD do
		M[k] = math.min(b.cap, M[k] + b.rate * dt)
	end
	local dx, dy = math.abs(n.x - M.x), n.y - M.y
	local v = dy < 0 and "up" or "down"
	if dx > M.side or math.abs(dy) > M[v] then
		return false
	end
	M.side -= dx
	M[v] -= math.abs(dy)
	M.x, M.y = n.x, n.y
	return true
end

-- a real player's own machine runs their movement; follow it unless the server knocked them since
function Game.applyNetPos(p)
	local n = p.netPos
	if n.kb ~= p.kb or p.ledge or p.cineLock then
		return
	end
	-- after a spawn or a knock, wait until the player's screen has caught up with where the server put them
	if p.syncKb ~= p.kb then
		if hypot(n.x - p.x, n.y - p.y) < 170 then
			p.syncKb = p.kb
		else
			return
		end
	end
	if n ~= p.seenNet then
		p.seenNet = n
		n.vx, n.vy = clamp(n.vx, -1800, 1800), clamp(n.vy, -1800, 1800)
		n.ok = Game.moveOk(p, n)
		if not n.ok then
			p.badMoves = (p.badMoves or 0) + 1
			p.kb += 1 -- the player's screen takes the server's position again
			-- the budget carries over, so being pulled back never earns more travel
			local M = p.moveB
			if M then
				M.kb, M.x, M.y = p.kb, p.x, p.y
			end
		end
	end
	if not n.ok then
		return
	end
	local lead = math.min(0.15, (n.ping or 0) / 2)
	local tx, ty = n.x + n.vx * lead, n.y + n.vy * lead
	-- never lead into a floor or wall (that used to sink players into the ground and the collision
	-- then threw them to the platform's edge)
	if World.solidAt(tx, ty - 2) or World.solidAt(tx, ty - p.h * 0.5) then
		tx, ty = n.x, n.y
		if World.solidAt(tx, ty - 2) then
			return
		end
	end
	-- the player's own screen leads: follow it, however far (only a position inside a wall is refused)
	local d = hypot(tx - p.x, ty - p.y)
	if d > 900 then
		return
	end
	local k = d > 160 and 1 or d > 60 and 0.5 or 0.25
	p.x = lerp(p.x, tx, k)
	p.y = lerp(p.y, ty, k)
	p.vx = lerp(p.vx, n.vx, 0.5)
	p.vy = lerp(p.vy, n.vy, 0.5)
	if n.face ~= 0 then
		p.face = n.face
	end
end

local acc = 0
-- one real-time frame: bots think, inputs are read, then the fixed 120 Hz steps run
function Game.frame(rdt, inputFor)
	if not G.map then
		return
	end
	G.rt = (G.rt or 0) + rdt
	for _, p in G.players do
		if p.cpu then
			p:poll(AI.think(p, rdt))
		else
			p:poll(inputFor and inputFor(p) or nil)
		end
	end
	if G.kc then
		-- kill cam: the world holds still while every screen rides the shot in, then the hit lands
		local k = G.kc
		k.t += rdt
		if k.t >= k.dur or not k.victim.alive then
			G.kc = nil
			if k.victim.alive then
				k.apply()
			end
		end
	elseif G.hitstop > 0 then
		G.hitstop -= rdt
	else
		if G.slow > 0 then
			G.slow -= rdt
			local k = clamp(G.slow / 0.35, 0, 1)
			G.timeScale = lerp(1, G.slowAmt or 1, k)
		else
			G.timeScale = 1
		end
		acc += rdt * G.timeScale * (G.mode == "sandbox" and (G.settings.ts or 1) or 1)
		local n = 0
		while acc >= STEP and n < 13 do
			Game.step(STEP)
			acc -= STEP
			n += 1
		end
		if n >= 13 then
			acc = 0
		end
	end
	Game.cineStep(rdt)
	-- round flow (real time)
	local alive = 0
	for _, p in G.players do
		if p.alive then
			alive += 1
		end
	end
	local fighters = 0
	for _, p in G.players do
		if not p.waiting then
			fighters += 1
		end
	end
	if G.state == "play" and G.mode == "boss" then
		if fighters > 0 and (alive == 0 or (G.boss and G.boss.gone)) then
			G.roundOver += rdt
			if G.roundOver > 1.9 then
				Game.endRound()
			end
		end
	elseif G.state == "play" and G.mode == "sandbox" then
		-- no rounds in the sandbox
	elseif G.state == "play" and G.mode ~= "tag" and alive <= (fighters >= 2 and 1 or 0) then
		G.roundOver += rdt
		if G.cine or G.kc then
			G.roundOver = math.min(G.roundOver, 0.7) -- let the finisher play out
		end
		if G.roundOver > 1.9 then
			Game.endRound()
		end
	elseif G.state == "matchEnd" then
		G.endT -= rdt
		if G.endT <= 0 then
			for _, p in G.players do
				p.score = 0
			end
			G.matchWinner = nil
			G.round = 0
			Game.startRound()
		end
	elseif G.state == "roundEnd" then
		G.endT -= rdt
		if G.endT <= 0 then
			Game.startRound()
		end
	end
end

function Game.hitStop(s)
	G.hitstop = math.max(G.hitstop, math.min(s, 0.06))
end

function Game.slowmo(amt, dur)
	if not G.settings.slowmo then
		return -- online, everyone's own fighter runs on their machine, so the server never slows time
	end
	if G.slow <= 0 or amt <= (G.slowAmt or 1) then
		G.slowAmt = amt
		G.slow = math.max(G.slow, dur)
	end
end

-- deaths slow the action briefly; the last one of a round more so
F.slowmo = Game.slowmo

-- put someone back on solid ground (used when a fresh spawn falls straight out of the map)
F.safeRespawn = function(p)
	local taken = {}
	for _, q in G.players do
		if q ~= p and q.alive then
			table.insert(taken, { q.x, q.y })
		end
	end
	local s = Game.sandboxSpot(math.random(1, 9), taken)
	local hp = p.hp
	local spawnT = p.spawnT
	p:spawn(s[1], s[2])
	p.hp = hp
	p.spawnT = spawnT
	p.safeUsed = true
	p.spawnInv = 1
	ev("ring", p.x, p.y - 40, 60, p.colorHex)
end

---------------------------------------------------------------- sandbox: dummies stand still, everyone respawns, gravity dial
function Game.sandboxSpot(k, taken)
	local sp = G.map.def.spawns
	for j = 0, #sp - 1 do
		local s = sp[(k + j) % #sp + 1]
		local q = World.safeSpawn(s[1], s[2], taken)
		if q then
			return q
		end
	end
	local s = sp[k % #sp + 1]
	return { s[1], s[2] }
end

function Game.sandboxRespawn(dummiesOnly)
	if G.mode ~= "sandbox" or not G.map then
		return
	end
	local taken, k = {}, 1
	for _, p in G.players do
		if p.alive and not p.dummy then
			table.insert(taken, { p.x, p.y })
		end
	end
	for _, p in G.players do
		if p.dummy or (not dummiesOnly and not p.alive) then
			local s = Game.sandboxSpot(k, taken)
			k += 1
			table.insert(taken, s)
			p.waiting = false
			p:spawn(s[1], s[2])
		end
	end
end

function Game.sandboxStep(dt)
	local m = G.map
	if m._g0 == nil then
		m._g0 = m.grav
	end
	m.grav = m._g0 * (G.settings.grav or 1)
	for _, p in G.players do
		if not p.alive and not p.dummy and not p.waiting then
			p.sbxT = (p.sbxT or 0) + dt
			if p.sbxT > 1.4 then
				p.sbxT = 0
				local s = Game.sandboxSpot(math.random(1, 9), {})
				p:spawn(s[1], s[2])
			end
		end
	end
end

---------------------------------------------------------------- kill cam
local function thinPath(pts, max)
	if #pts <= max then
		return pts
	end
	local out = {}
	for i = 0, max - 1 do
		table.insert(out, pts[math.floor(i * (#pts - 1) / (max - 1) + 0.5) + 1])
	end
	return out
end

F.kcWants = function(v, src, dmg, o)
	if G.settings.killcam == false or G.kc or o.kc or o.explosion or (o.burn and not o.path) then
		return false
	end
	if not src or not src.isPlayer or src == v or not src.alive or v.blocking then
		return false
	end
	if not (o.path or o.melee) then
		return false
	end
	if (G.mode ~= "versus" and G.mode ~= "cage") or G.state ~= "play" then
		return false
	end
	if v.hp - dmg * (v.frozen > 0 and 1.5 or 1) > 0 then
		return false
	end
	local alive = 0
	for _, q in G.players do
		if q.alive then
			alive += 1
		end
	end
	return alive == 2 -- the round-deciding kill
end

F.kcStart = function(v, src, o, apply)
	local path
	if o.melee then -- from behind the attacker's shoulder, through the strike, into the victim
		local sh, f, vx, vy = src.joints[2], src.face or 1, v.x, v.y - 50
		path = { { sh.x - f * 70, sh.y - 30 }, { sh.x, sh.y }, { lerp(sh.x, vx, 0.6), lerp(sh.y, vy, 0.6) - 10 }, { vx, vy } }
	else
		path = thinPath(o.path, 24)
	end
	local P = { path[1] }
	for _, q in path do
		local l = P[#P]
		if hypot(q[1] - l[1], q[2] - l[2]) > 2 then
			table.insert(P, q)
		end
	end
	if #P < 2 then
		local e = P[1]
		local a = math.atan2(v.y - 50 - e[2], v.x - e[1])
		table.insert(P, 1, { e[1] - math.cos(a) * 140, e[2] - math.sin(a) * 140 })
	end
	local total = 0
	for i = 2, #P do
		total += hypot(P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])
	end
	local dur = o.melee and 0.9 or clamp(0.6 + total / 1400, 0.8, 1.6)
	G.kc = { t = 0, dur = dur, apply = apply, victim = v }
	local flat = {}
	for _, q in P do
		table.insert(flat, math.floor(q[1] + 0.5) .. "," .. math.floor(q[2] + 0.5))
	end
	ev("kc", v.idx, src.idx, o.melee and true or false, o.melee and "#ffffff" or (o.tracer or "#ffe9a0"), dur, table.concat(flat, ";"))
end

---------------------------------------------------------------- finisher cutscenes
-- the killer is pinned in place (and can't be hurt) while every screen plays the move
-- can this kill turn into a finisher cutscene? (asked before the death is announced, so the body isn't
-- blown apart first). Returns the plan, or nil.
F.cinePlan = function(v, killer, o)
	if not killer or killer == v or not killer.isPlayer or not killer.alive or o.fell then
		return nil
	end
	if G.cine or G.kc or not G.map or G.mode == "tag" or G.mode == "boss" or G.mode == "sandbox" or G.state ~= "play" then
		return nil
	end
	for _, q in G.players do
		if q.alive and q ~= killer then
			return nil -- only the round's last kill
		end
	end
	local fin = killer.look and killer.look.fin or 1
	local mi = CineMoves.choose(killer, fin)
	local mv = CineMoves.LIST[mi]
	local gb = World.groundBelow(v.x, v.y - 4, 500)
	if not gb then
		return nil
	end
	local y = gb.y
	local function okAt(x)
		local s = World.groundBelow(x, y - 4, 14)
		return s and math.abs(s.y - y) < 6
	end
	local f = Core.sgn(v.x - killer.x)
	if f == 0 then
		f = killer.face or 1
	end
	local function fits(ff)
		return okAt(v.x - ff * mv.off) and okAt(v.x) and (mv.id ~= "stomp" or okAt(v.x + ff * 36))
	end
	if not fits(f) then
		f = -f
		if not fits(f) then
			return nil
		end
	end
	return {
		t = 0,
		dur = mv.dur,
		k = killer,
		v = v,
		mi = mi,
		x = v.x,
		y = y,
		f = f,
		kx = v.x - f * mv.off,
		kx0 = killer.x,
		ky0 = killer.grounded and killer.y or math.min(killer.y, y),
	}
end

-- the killer is pinned in place (and can't be hurt) while every screen plays the move
F.cineBegin = function(c)
	local killer, v = c.k, c.v
	G.cine = c
	G.slow = 0
	killer.cineLock = true
	killer.spawnInv = math.max(killer.spawnInv, 0.5)
	local wi = killer.weapon and killer.weapon.id or ""
	ev("cine", v.idx, killer.idx, c.mi, math.floor(c.x), math.floor(c.y), c.f, math.floor(c.kx0), math.floor(c.ky0), c.mi, wi)
end

function Game.cineStep(rdt)
	local c = G.cine
	if not c then
		return
	end
	c.t += rdt
	local k = c.k
	if not k.alive or not G.players[k.idx] or G.state ~= "play" then
		k.cineLock = nil
		G.cine = nil
		return
	end
	local x, y = CineMoves.kPos(c, math.min(c.t, c.dur))
	k.x, k.y, k.vx, k.vy = x, y, 0, 0
	k.face = c.f
	k.spawnInv = math.max(k.spawnInv, 0.3)
	if c.t >= c.dur then
		k.cineLock = nil
		k.kb = (k.kb or 0) + 1 -- the killer's own screen snaps back to where the server has them
		G.cine = nil
	end
end

F.onDeath = function(p, killer, how, o)
	local alive = 0
	for _, q in G.players do
		if q.alive then
			alive += 1
		end
	end
	if G.mode ~= "tag" and G.mode ~= "sandbox" and G.mode ~= "boss" and alive <= 1 then
		Game.slowmo(0.2, 1.05)
		ev("killcam", p.x, math.min(p.y, G.map.killY - 200) - 40)
	else
		Game.slowmo(0.45, 0.38)
	end
	if killer and G.state == "play" then
		ev("quip", killer.idx)
	end
	if F.onKill then
		F.onKill(p, killer, how, o)
	end
end

return Game

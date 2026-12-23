--!nocheck
-- Ragdoll Rumble client: draws the fight the server runs, predicts your own fighter so it answers instantly,
-- and turns the server's effect events into blood, sparks, sounds and finishers.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")

local LP = Players.LocalPlayer
local Shared = RS:WaitForChild("Shared")
local Core = require(Shared.Sim.Core)
local G, F = Core.G, Core.F
G.isClient = true
G.settings = { hp = 100 }
local World = require(Shared.Sim.World)
local Player = require(Shared.Sim.Player)
local Combat = require(Shared.Sim.Combat)
local Ragdoll = require(Shared.Sim.Ragdoll)
local Net = require(Shared.Net)
local Cos = require(Shared.Data.Cosmetics)
local MOVES = require(Shared.Data.Moves)
local Misc = require(Shared.Data.Misc)

local Gfx = require(script.Parent.Gfx)
local Fighters = require(script.Parent.Fighters)
local View = require(script.Parent.View)
local Items = require(script.Parent.Items)
local Fx = require(script.Parent.Fx)
local Input = require(script.Parent.Input)
local Hud = require(script.Parent.Hud)
local Menu = require(script.Parent.Menu)
local MainMenu = require(script.Parent.MainMenu)
local BossView = require(script.Parent.BossView)
local KillCam = require(script.Parent.KillCam)
local Cine = require(script.Parent.Cine)
local Gore = require(script.Parent.Gore)
local Impact = require(script.Parent.Impact)
require(script.Parent.CoinIcon).watch(LP:WaitForChild("PlayerGui"))
local drawCorpseGore
local WEAPONS = require(Shared.Data.Weapons)

local rand, pick, lerp, hypot, angDiff, STEP = Core.rand, Core.pick, Core.lerp, Core.hypot, Core.angDiff, Core.STEP

pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Health, false)
end)

-- the client never creates shots itself: the server's copy is the real one
F.spawnProj = function()
	return { vx = 0, vy = 0 }
end
F.hitscan = function() end
F.fireTesla = function() end
F.fireFlame = function() end
F.fireBeam = function() end
F.reflectProj = function() end
F.explode = function() end
F.tagPass = nil
F.onDeath = nil
F.onCombo = nil

local NetF = RS:WaitForChild("Net")
local SnapR, EvR, InR, ReqR, ProfR, RosterR, ToastR, PingR =
	NetF:WaitForChild("Snap"),
	NetF:WaitForChild("Ev"),
	NetF:WaitForChild("In"),
	NetF:WaitForChild("Req"),
	NetF:WaitForChild("Prof"),
	NetF:WaitForChild("Roster"),
	NetF:WaitForChild("Toast"),
	NetF:WaitForChild("Ping")

local RoomR = NetF:WaitForChild("Room")
local DELAY = 0.075 -- how far behind the server the other fighters are shown (smooth even with jitter)
local corpseFolder = Gfx.folder("Corpses")
local fighterFolder = Gfx.folder("Fighters")

---------------------------------------------------------------- state
local roster = {} -- list from the server
local rosterBy = {} -- [idx] = entry
local myIdx = 0
local snaps = {}
local clockOff = nil
local latest = nil
local live = {} -- [idx] = interpolated snapshot fighter (for the HUD)
local sims = {} -- [idx] = local Player object used for posing (remote) or prediction (me)
local views = {} -- [idx] = Fighters view
local lookSig = {}
local corpses = {}
local showTags, killCamOn = true, true -- settings: health bars & name tags, kill cam
-- impact frames re-ink every outlined fighter and corpse
Impact.highlights = function()
	local out = {}
	for _, v in views do
		if v.visible ~= false and v.hl then
			table.insert(out, v.hl)
		end
	end
	for _, c in corpses do
		if c.view and c.view.hl then
			table.insert(out, c.view.hl)
		end
	end
	return out
end
local evQueue = {}
local me = nil
local meState = { kb = -1, alive = false, snapWep = -1, acc = 0 }
local ping = 0.1
local seq = 0
local lastCount = nil
local lastState = nil
local pendingCine = nil
local curProjs = nil -- projectiles of the frame being drawn (vortexes pull our own fighter)
local startCine
local addHold
local predicted = {} -- [idx] = when my own screen already showed my hit on them (the server's copy is then skipped)

---------------------------------------------------------------- helpers
local function lookOf(r)
	return { paint = r.paint, colorHex = r.colorHex, hat = r.hat, top = r.top, shoe = r.shoe, trail = r.trail, fin = r.fin }
end

local function viewFor(idx)
	local r = rosterBy[idx]
	local v = views[idx]
	if not r then
		return v
	end
	local sig = table.concat({ r.paint, r.colorHex, r.hat, r.top, r.shoe }, ",")
	if not v then
		v = Fighters.new(fighterFolder, lookOf(r))
		v:setOutline(true)
		views[idx] = v
		lookSig[idx] = sig
	elseif lookSig[idx] ~= sig then
		v:setLook(lookOf(r))
		lookSig[idx] = sig
	end
	return v
end

local function simFor(idx)
	local s = sims[idx]
	if not s then
		local r = rosterBy[idx]
		s = Player.new(idx, { colorHex = r and r.colorHex or "#ffffff", name = r and r.name or "?" })
		sims[idx] = s
		s:reset(0, 0, 1)
		s.alive = false
	end
	local r = rosterBy[idx]
	if r then
		s.colorHex = r.colorHex
		s.color = Core.hex(r.colorHex)
		s.name = r.name
	end
	return s
end

local function playerInfo(idx)
	local r = rosterBy[idx]
	if not r then
		return nil
	end
	return { name = r.name, colorHex = r.colorHex }
end

local function nearestBone(J, x, y)
	local best, bi, bt = 1e9, 2, 0.5
	for i, bn in Core.BONES do
		local A, B = J[bn[1] + 1], J[bn[2] + 1]
		local dx, dy = B.x - A.x, B.y - A.y
		local l2 = math.max(1, dx * dx + dy * dy)
		local t = math.clamp(((x - A.x) * dx + (y - A.y) * dy) / l2, 0, 1)
		local d = hypot(A.x + dx * t - x, A.y + dy * t - y)
		if d < best then
			best, bi, bt = d, i, t
		end
	end
	return bi, bt
end

---------------------------------------------------------------- map
local function loadMap(id, serial)
	local def = World.mapById(id)
	if not def then
		return
	end
	local cc = Cine.active()
	if cc then
		Cine.stop()
		if cc.view and not cc.ragged then
			cc.view:destroy()
		end
	end
	Cine.clearRemains()
	G.map = World.loadMap(def)
	G.props = {}
	for _, pr in def.props or {} do
		local p = World.makeProp(pr[1], pr[2], pr[3])
		if pr[4] then
			for k, v in pr[4] do
				p[k] = v
			end
		end
		table.insert(G.props, p)
	end
	G.projs, G.items = {}, {}
	G.mapSerial = serial
	Fx.clear()
	Items.clear()
	Items.clearProjs()
	Items.loadProps(G.props)
	View.loadMap(def)
	for _, c in corpses do
		c.view:destroy()
	end
	corpses = {}
	for _, v in views do
		v:clearWounds()
	end
	meState.kb = -1
end

---------------------------------------------------------------- snapshots
SnapR.OnClientEvent:Connect(function(b)
	local ok, s = pcall(Net.decode, b)
	if not ok then
		return
	end
	local now = os.clock()
	local off = s.rt - now
	if not clockOff or math.abs(off - clockOff) > 0.4 then
		clockOff = off
	else
		clockOff += (off - clockOff) * 0.06
	end
	if latest and s.serial ~= latest.serial then
		snaps = {} -- a new map: never blend across it
	end
	table.insert(snaps, s)
	latest = s
	if #snaps > 40 then
		table.remove(snaps, 1)
	end
	if s.serial ~= G.mapSerial then
		loadMap(s.mapId, s.serial)
	end
end)

local function byId(list, key)
	local t = {}
	for _, o in list do
		t[o[key]] = o
	end
	return t
end

local function lerpAng(a, b, k)
	return a + angDiff(a, b) * k
end

-- the world as it was DELAY seconds ago, blended between the two snapshots around that moment
local function sampleWorld()
	if not latest or not clockOff then
		return nil
	end
	local rt = os.clock() + clockOff - DELAY
	local a, b = nil, nil
	for i = #snaps, 1, -1 do
		if snaps[i].rt <= rt then
			a = snaps[i]
			b = snaps[i + 1]
			break
		end
	end
	if not a then
		a = snaps[1]
	end
	if not b then
		b = a
	end
	local k = (b.rt > a.rt) and math.clamp((rt - a.rt) / (b.rt - a.rt), 0, 1) or 0
	local W = {
		t = lerp(a.t, b.t, k),
		mt = lerp(a.mt, b.mt, k),
		ht = lerp(a.ht, b.ht, k),
		state = a.state,
		cd = lerp(a.cd, b.cd, k),
		tagIt = a.tagIt,
		tagT = lerp(a.tagT, b.tagT, k),
		windF = a.windF,
	}
	W.mode, W.ts, W.grav, W.bossLevel, W.winTarget = a.mode, a.ts, a.grav, a.bossLevel, a.winTarget
	if a.boss then
		local B = table.clone(a.boss)
		local q = b.boss
		if q then
			B.x, B.y = lerp(a.boss.x, q.x, k), lerp(a.boss.y, q.y, k)
			B.rot = lerpAng(a.boss.rot, q.rot, k)
			B.hp = lerp(a.boss.hp, q.hp, k)
		end
		W.boss = B
	end
	local bp = byId(b.players, "idx")
	W.players = {}
	for _, p in a.players do
		local q = bp[p.idx]
		local o = table.clone(p)
		if q and q.alive == p.alive and q.kb == p.kb or (q and hypot(q.x - p.x, q.y - p.y) < 300) then
			o.x, o.y = lerp(p.x, q.x, k), lerp(p.y, q.y, k)
			o.vx, o.vy = lerp(p.vx, q.vx, k), lerp(p.vy, q.vy, k)
			o.aim = lerpAng(p.aim, q.aim, k)
			o.hp = lerp(p.hp, q.hp, k)
		end
		W.players[p.idx] = o
	end
	-- fighters only in the newer snapshot (just joined)
	for idx, q in bp do
		if not W.players[idx] then
			W.players[idx] = table.clone(q)
		end
	end
	local function blendList(la, lb, key)
		local m = byId(lb, key)
		local out = {}
		for _, o in la do
			local n = table.clone(o)
			local q = m[o[key]]
			if q then
				n.x, n.y = lerp(o.x, q.x, k), lerp(o.y, q.y, k)
				if o.rot then
					n.rot = lerpAng(o.rot, q.rot, k)
				end
			end
			table.insert(out, n)
		end
		return out
	end
	W.projs = blendList(a.projs, b.projs, "id")
	W.items = blendList(a.items, b.items, "id")
	W.plats = blendList(a.plats, b.plats, "i")
	W.props = {}
	for i, p in a.props do
		local n = table.clone(p)
		local q = b.props[i]
		if q then
			n.x, n.y, n.rot = lerp(p.x, q.x, k), lerp(p.y, q.y, k), lerpAng(p.rot, q.rot, k)
		end
		W.props[i] = n
	end
	return W
end

---------------------------------------------------------------- remote fighters: rebuild the pose from the snapshot
local function applyRemote(s, p, dt)
	local wasAlive = s.alive
	s.x, s.y, s.vx, s.vy = p.x, p.y, p.vx, p.vy
	s.face = p.face ~= 0 and p.face or s.face
	s.aim = p.aim
	s.alive = p.alive
	s.grounded = p.grounded
	s.blocking = p.blocking
	s.hp, s.maxhp = p.hp, p.maxhp
	s.weapon = World.WEAPONS[p.weapon]
	s.ammo = p.ammo
	if p.mv > 0 then
		local k = Net.MV[p.mv]
		if not s.mv or s.mv.k ~= k then
			s.mv = { k = k, d = MOVES[k], t = 0, hit = {}, dx = p.mvDx, dy = p.mvDy, mult = 1 }
		end
		s.mv.t, s.mv.dx, s.mv.dy = p.mvT, p.mvDx, p.mvDy
	else
		s.mv = nil
	end
	s.punchHand = p.punchHand
	if p.swing > 0 then
		s.swingDur = 1
		s.swingT = 1 - (p.swing - 1) / 254
	else
		s.swingT = 0
	end
	s.chg, s.kick, s.throwT = p.chg, p.kick, p.throwT
	s.limp, s.frozen, s.muscle, s.spawnInv, s.guard = p.limp, p.frozen, p.muscle, p.spawnInv, p.guard
	s.burn = p.burning and 1 or 0
	local ledge = nil
	if p.ledgeI > 0 and G.map and G.map.plats[p.ledgeI] then
		ledge = { s = G.map.plats[p.ledgeI], d = p.ledgeD, t = 1 }
	end
	s.ledge = ledge
	s.cling = p.cling
	s.flipT, s.flipDir = p.flipT, p.flipDir
	s.landSquash, s.spin, s.charge, s.stun = p.landSquash, p.spin, p.charge, p.stun
	s.inp = { down = p.down and 1 or 0 }
	s.score = p.score
	s.kb = p.kb
	if s.alive and not wasAlive then
		s.pts = nil
		s:computePose(0)
		for i = 1, 11 do
			s.joints[i].x, s.joints[i].y = s.T[i].x, s.T[i].y
		end
	elseif s.alive then
		s:computePose(dt)
	end
end

---------------------------------------------------------------- your own fighter: predicted locally at 120 Hz
local localMuzzle = nil
local function predictMe(p, dt, inp)
	if not me then
		me = Player.new(p.idx, { colorHex = rosterBy[p.idx] and rosterBy[p.idx].colorHex or "#ffffff" })
		me.alive = false
	end
	G.players = G.players or {}
	-- respawn / knockback / death come from the server
	local latestP = nil
	if latest then
		for _, q in latest.players do
			if q.idx == myIdx then
				latestP = q
			end
		end
	end
	local src = latestP or p
	if not src.alive then
		me.alive = false
		meState.alive = false
		return
	end
	if meState.serial ~= G.mapSerial then
		-- new stage: never carry an old position onto it
		meState.serial = G.mapSerial
		meState.alive = false
	end
	if not me.alive or not meState.alive then
		me:reset(src.x, src.y, src.face)
		me.kb = src.kb
		me.vx, me.vy = src.vx, src.vy
		me.limp, me.muscle = src.limp, src.muscle
		me.pts = nil
		me:computePose(0)
		for i = 1, 11 do
			me.joints[i].x, me.joints[i].y = me.T[i].x, me.T[i].y
		end
		meState.alive = true
		meState.vox, meState.voy = 0, 0
		meState.kb = src.kb
		meState.snapWep = -1
	end
	if src.kb ~= meState.kb then
		-- the server hit us: take its position and momentum
		meState.kb = src.kb
		me.kb = src.kb
		-- lead a little for ping, but never far: big knocks used to throw us into walls
		local lead = math.min(0.15, ping / 2)
		local lx, ly = src.vx * lead, src.vy * lead
		local ll = math.sqrt(lx * lx + ly * ly)
		if ll > 48 then
			lx, ly = lx / ll * 48, ly / ll * 48
		end
		if World.solidAt(src.x + lx, src.y + ly - 30) then
			lx, ly = 0, 0
		end
		-- glide into the server's spot over a few frames instead of jumping there (small corrections only)
		local cx, cy = src.x + lx - me.x, src.y + ly - me.y
		local cd = math.abs(cx) + math.abs(cy)
		if cd < 160 then
			-- the knock landed about where we are: keep our spot and just take the knock's speed
			me.vx, me.vy = src.vx, src.vy
		else
			if cd < 600 then
				meState.vox = (meState.vox or 0) - cx
				meState.voy = (meState.voy or 0) - cy
			end
			me.x, me.y = src.x + lx, src.y + ly
			me.vx, me.vy = src.vx, src.vy
		end
		me.limp, me.muscle, me.stun = src.limp, src.muscle, src.stun
		me.ledge, me.cling = nil, 0
	end
	me.frozen = src.frozen
	me.hp, me.maxhp = src.hp, src.maxhp
	me.spawnInv = src.spawnInv
	me.burn = src.burning and 1 or 0
	me.score = src.score
	if src.weapon ~= meState.snapWep then
		meState.snapWep = src.weapon
		me.weapon = World.WEAPONS[src.weapon]
		me.ammo = src.ammo
	end
	if math.abs(src.x - me.x) + math.abs(src.y - me.y) > 700 then
		-- badly out of step (a respawn we missed): go where the server has us, gliding if not too far
		local cx, cy = src.x - me.x, src.y - me.y
		if math.abs(cx) + math.abs(cy) < 1200 then
			meState.vox = (meState.vox or 0) - cx
			meState.voy = (meState.voy or 0) - cy
		end
		me.x, me.y, me.vx, me.vy = src.x, src.y, src.vx, src.vy
	end
	me.colorHex = rosterBy[myIdx] and rosterBy[myIdx].colorHex or me.colorHex
	me.color = Core.hex(me.colorHex)
	me:poll(inp)
	meState.acc += dt
	local n = 0
	local ammo0 = me.ammo
	-- active vortexes pull us here too, the same way the server does
	local holes = nil
	local HC = Combat.PCODE.hole
	if HC and curProjs then
		for _, b in curProjs do
			if b.code == HC and b.active then
				holes = holes or {}
				table.insert(holes, b)
			end
		end
	end
	while meState.acc >= STEP and n < 12 do
		meState.px, meState.py = me.x, me.y
		if holes then
			for _, b in holes do
				Combat.holeForce(me, b.x, b.y, 1, STEP)
			end
		end
		me:update(STEP)
		meState.acc -= STEP
		n += 1
	end
	if n >= 12 then
		meState.acc = 0
	end
	if me.weapon and me.ammo < ammo0 then
		localMuzzle = me.weapon
	end
	me:computePose(dt)
	-- draw between the last two fixed steps, so high refresh-rate screens don't stutter
	local a = math.clamp(meState.acc / STEP, 0, 1)
	local dx, dy = me.x - (meState.px or me.x), me.y - (meState.py or me.y)
	if math.abs(dx) + math.abs(dy) > 60 then
		dx, dy = 0, 0
	end
	local fade = math.exp(-dt * 13)
	meState.vox, meState.voy = (meState.vox or 0) * fade, (meState.voy or 0) * fade
	if math.abs(meState.vox) + math.abs(meState.voy) < 0.5 then
		meState.vox, meState.voy = 0, 0
	end
	me.rdx, me.rdy = dx * (a - 1) + meState.vox, dy * (a - 1) + meState.voy
end

---------------------------------------------------------------- effects from server events
local function flashMuzzle(x, y, a, w)
	Fx.part(x, y, 0, 0, 0.06, 18, "#fff3b0", { kind = "nball", grow = -100 })
	Fx.light(x, y, 14, "#ffd27a", 0.07, 4)
	Fx.sparks(x, y, a, 0.4, 4, "#ffd27a", 200, 600, 0.12)
	local big = w and (w.snd or 1) >= 1.4
	Fx.snd(big and "shotBig" or "shot", rand(0.9, 1.1))
end

local function corpseFrom(idx, kx, ky, flags)
	local s = (idx == myIdx and me) or sims[idx]
	if not s then
		return
	end
	local r = rosterBy[idx]
	local rag = Ragdoll.new(s, kx, ky, flags)
	local v = Fighters.new(corpseFolder, r and lookOf(r) or {})
	v:setOutline(true)
	local old = views[idx]
	if old then
		for _, w in old.wounds do
			v:addWound(w.bone, w.t, 4)
		end
		old:clearWounds()
	end
	local c = {
		rag = rag,
		view = v,
		idx = idx,
		col = s.color,
		t = 0,
		pooled = false,
		face = s.face,
		burnt = bit32.band(flags, 2) ~= 0,
		frozen = bit32.band(flags, 4) ~= 0,
	}
	rag.onImpact = function(fx, fy, speed)
		if c.cine then
			return
		end
		local k = math.clamp(speed / 900, 0.2, 1)
		Fx.dust(fx, fy, math.floor(3 + 6 * k))
		Fx.snd("crush", rand(1.3, 1.6), 0.25 + 0.4 * k)
		if Fx.gore >= 1 and not c.burnt and not c.frozen and speed > 420 then
			Fx.blood(fx, fy - 4, rand(-0.4, 0.4), -1, c.col, 4 * k, 220)
		end
	end
	table.insert(corpses, c)
	if #corpses > 14 then
		local o = table.remove(corpses, 1)
		o.view:destroy()
	end
	-- keep within Roblox's outline budget: only the newest corpses get one
	for i = 1, #corpses - 10 do
		corpses[i].view:setOutline(false)
	end
	return c
end

local function colorOf(idx)
	local r = rosterBy[idx]
	return r and Core.hex(r.colorHex) or Color3.fromRGB(200, 30, 30)
end

-- a stain on whatever floor is under a point
local function groundSplat(x, y, r, col)
	local g = World.groundBelow(x, y, 400)
	if g then
		Fx.splat(x, g.y, r, col)
	end
end

local HOW = { [1] = "fell", [2] = "burned", [4] = "shattered", [8] = "blown up", [16] = "sliced" }

---------------------------------------------------------------- hit-stop
-- When a hit lands, both fighters freeze for a few hundredths of a second (the victim rattles), then
-- whip into the knockback. It is only how they are drawn: the fight and your controls never pause.
local HOLD_OUT = 0.07 -- how long the picture takes to catch up afterwards
local holds = {} -- [idx] = { t, dur, J, shake }
addHold = function(idx, dur, shake)
	local s = (idx == myIdx and me) or sims[idx]
	if not s or not s.alive or not s.joints then
		return
	end
	local h = holds[idx]
	if h and h.t < h.dur + 0.05 and dur <= h.dur + 0.02 then
		return -- rapid fire must not turn into a stutter
	end
	local J = {}
	local ox, oy = 0, 0
	if idx == myIdx then
		ox, oy = s.rdx or 0, s.rdy or 0
	end
	for i, q in s.joints do
		J[i] = { x = q.x + ox, y = q.y + oy }
	end
	holds[idx] = { t = 0, dur = dur, J = J, shake = shake or 0 }
end
-- the joints to draw for a fighter right now, given where the fight has them
local function holdJoints(idx, J, dt)
	local h = holds[idx]
	if not h then
		return J
	end
	h.t += dt
	local k = (h.t - h.dur) / HOLD_OUT
	-- a respawn or a long teleport: never drag the old pose across the stage
	if k >= 1 or math.abs(h.J[3].x - J[3].x) + math.abs(h.J[3].y - J[3].y) > 420 then
		holds[idx] = nil
		return J
	end
	local out = {}
	if k <= 0 then
		local r = h.shake * (1 - h.t / h.dur) * math.min(1, View.shakeMul or 1)
		local jx = r > 0 and (math.floor(h.t * 60) % 2 == 0 and r or -r) or 0
		for i, q in h.J do
			out[i] = { x = q.x + jx, y = q.y }
		end
		return out
	end
	k = 1 - (1 - k) * (1 - k)
	for i, q in h.J do
		out[i] = { x = lerp(q.x, J[i].x, k), y = lerp(q.y, J[i].y, k) }
	end
	return out
end

local E = {}
E.hold = function(att, vic, dur)
	if att == myIdx and predicted[vic] and os.clock() - predicted[vic] < 0.7 then
		return
	end
	if att > 0 then
		addHold(att, dur * 0.8, 0)
	end
	addHold(vic, dur, 5)
end
E.slam = function(idx, x, y, dir, speed)
	local k = math.clamp(speed / 1200, 0.4, 1)
	Fx.dust(x, y, math.floor(6 + 8 * k))
	Fx.sparks(x, y, dir > 0 and math.pi or 0, 0.9, math.floor(5 + 6 * k), "#ffe9a0", 200, 700, 0.18)
	Fx.ring(x, y, 40 + 30 * k, "#ffffff", 0.2, 5)
	Fx.debris(x, y, math.floor(3 * k + 1), "#8a8a92", 4, 320)
	Fx.snd("crush", rand(1, 1.2), 0.5 + 0.4 * k)
	View.kick(dir * 14 * k, 0)
	View.addShake(4 + 5 * k)
end
E.snd = function(name, x, y)
	Fx.snd(name)
end
E.ring = function(x, y, r, col)
	Fx.ring(x, y, r, col)
end
E.pop = function(x, y, text, col)
	Fx.pop(x, y, text, col)
end
E.spark = function(x, y, a, spread, n, col)
	Fx.sparks(x, y, a, spread, n, col)
end
E.debris = function(x, y, n, col)
	Fx.debris(x, y, n, col)
end
E.dust = function(x, y, n)
	Fx.dust(x, y, n)
end
E.fire = function(x, y)
	Fx.fire(x, y, 4)
end
E.shake = function(px)
	View.addShake(px)
end
E.parry = function(x, y, face)
	Fx.sparks(x, y, face > 0 and 0 or math.pi, 1.2, 14, "#ffffff", 300, 900)
	Fx.ring(x, y, 50, "#ffffff", 0.25, 6)
	Fx.snd("parry")
end
E.tracer = function(x, y, ex, ey, col, w, energy)
	Fx.line(x, y, ex, ey, col, w * 0.7, energy == 1 and 0.16 or 0.07)
	if energy == 1 then
		Fx.line(x, y, ex, ey, "#ffffff", w * 0.25, 0.1)
	end
end
E.impactWall = function(x, y, a, prop)
	Fx.sparks(x, y, a, 0.9, 6, "#ffe9a0", 150, 500, 0.2)
	Fx.dust(x, y, 2)
	if prop == 0 then
		local q = Fx.part(x, y, 0, 0, 4, 4, "#1a1a1a", { kind = "ball", z = 0.15, fade = true })
		q.p.Transparency = 0.2
	end
end
E.zap = function(...)
	local pts = { ... }
	for i = 1, #pts - 3, 2 do
		Fx.jagged(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], 6, 14, "#9fe8ff", 4, 0.15)
	end
	Fx.snd("zap")
end
E.boom = function(x, y, R)
	Fx.boom(x, y, R)
	View.zoomPunch(0.035)
	for _, c in corpses do
		c.rag:impulse(x, y, R, 14)
	end
end
E.muzzle = function(idx, mx, my, a, snd, bullet)
	if idx == myIdx then
		return -- already shown the moment you pulled the trigger
	end
	local s = sims[idx]
	flashMuzzle(mx, my, a, s and s.weapon)
end
E.punch = function(hx, hy, a, heavy, att, vic)
	if att and att == myIdx and predicted[vic] then
		local seen = os.clock() - predicted[vic] < 0.7
		predicted[vic] = nil
		if seen then
			return -- my screen showed this one the moment it connected
		end
	end
	if heavy == 1 then
		Fx.light(hx, hy, 10, "#ffffff", 0.08, 3)
	end
	Fx.ring(hx, hy, heavy == 1 and 46 or 28, "#ffffff", 0.18, heavy == 1 and 6 or 4)
	Fx.sparks(hx, hy, a, 0.7, heavy == 1 and 10 or 5, "#ffffff", 200, 700, 0.15)
	Fx.snd(heavy == 1 and "punchHeavy" or "punch", heavy == 1 and 1 or 1.1)
	View.zoomPunch(heavy == 1 and 0.025 or 0.01)
	if heavy == 1 then
		View.kick(math.cos(a) * 12, math.sin(a) * 12)
	end
end
E.swipe = function(idx, k, dx, dy)
	local s = (idx == myIdx and me) or sims[idx]
	if s and s.alive then
		local x, y = s.x + dx * 30, s.y - 50 + dy * 30
		Fx.ring(x, y, 22, "#ffffff", 0.12, 2)
	end
end
E.hit = function(idx, dmg, kx, ky, hx, hy, kind, ang)
	local col = colorOf(idx)
	local l = math.max(1, hypot(kx, ky))
	local n = math.clamp(dmg * 0.7, 4, 30)
	if kind == 3 then
		Fx.fire(hx, hy, 3)
	elseif kind ~= 4 or dmg > 10 then
		Fx.blood(hx, hy, kx / l, ky / l, col, n, 300 + dmg * 12)
		if kind == 2 then
			Fx.blood(hx, hy, -kx / l, ky / l, col, n * 0.5, 400)
		end
		-- heavier hits leave a splat behind and on High a little mist
		if Fx.gore >= 2 and dmg >= 14 then
			groundSplat(hx + kx / l * 30, hy, 8 + dmg * 0.2, col)
		end
		if Fx.gore >= 3 and dmg >= 20 then
			Fx.smoke(hx, hy, 2, Gfx.darken(col, 0.3), 8, 0.5)
		end
	end
	local s = (idx == myIdx and me) or sims[idx]
	local v = views[idx]
	if s and v and Fx.gore > 0 and kind ~= 3 then
		local bi, bt = nearestBone(s.joints, hx, hy)
		v:addWound(bi, bt, 3 + dmg / 12)
	end
	if idx == myIdx then
		View.addShake(math.min(10, dmg / 6))
	end
	Fx.snd(kind == 2 and "slash" or "hurt", rand(0.9, 1.15), 0.7)
	if v then
		v.flash = 0.08
	end
	-- big shots and blasts freeze the victim too (punches and blades send their own "hold")
	if (kind == 0 or kind == 4) and dmg >= 25 then
		addHold(idx, dmg >= 45 and 0.08 or 0.05, 5)
	end
end
E.impact = function(idx, kind)
	local s = (idx == myIdx and me) or sims[idx]
	if kind == 3 then
		local C = View.cam
		Impact.fire(C.x, C.y, Color3.fromRGB(255, 80, 60), "boss")
	elseif s then
		Impact.fire(s.x, s.y - 46, s.color, kind == 2 and "final" or "hit")
	end
	local calm = Impact.level <= 0 and 0.3 or 1 -- flashing turned down when impact frames are off
	if kind == 3 then
		Hud.flash(Color3.new(1, 1, 1), 0.6 * calm)
	elseif kind == 2 then
		Hud.flash(Color3.fromRGB(255, 230, 200), 0.3 * calm)
	end
end
E.flash = function(col, a)
	Hud.flash(Gfx.col(col), a)
end
E.match = function(idx, name, col)
	if MainMenu.inFight then
		MainMenu.matchOver(name, col, idx == myIdx and myIdx > 0)
		Fx.snd("win", 0.8)
	end
end
E.die = function(idx, kx, ky, flags, killerIdx, how, vx, vy, cut)
	local s = (idx == myIdx and me) or sims[idx]
	if s then
		s.vx, s.vy = vx, vy
	end
	if s and bit32.band(flags, 1) == 0 then
		Impact.fire(s.x, s.y - 46, s.color, cut == -1 and "final" or "kill")
	end
	local c = corpseFrom(idx, kx, ky, flags)
	if c and killerIdx > 0 and bit32.band(flags, 1 + 8) == 0 and cut ~= -1 then
		c.wait = 0.07
		if killerIdx ~= myIdx or not predicted[idx] then
			addHold(killerIdx, 0.06, 0)
		end
	end
	predicted[idx] = nil
	local clean = bit32.band(flags, 2) == 0 and bit32.band(flags, 4) == 0
	if c and clean and cut ~= -1 then
		local hip = c.rag.pts[3]
		Fx.blood(hip.x, hip.y - 20, kx * 0.001, -1, c.col, 34, 760)
	end
	-- the hit blows that part clean off (gore Off keeps bodies whole)
	if c and clean and type(cut) == "number" and cut > 0 and Fx.gore > 0 and Fx.chunks ~= 0 then
		local P = c.rag.pts
		local ok = pcall(function()
			c.rag:sever(cut, kx, ky)
		end)
		if ok then
			c.pump = 3.4
			local seg = Ragdoll.CUTS[cut] and Ragdoll.CUTS[cut][1]
			local at = seg and P[seg[2]] or P[2]
			local gk = Fx.gore
			if cut == 11 then
				-- blown apart
				local cx, cy = P[2].x, P[2].y + 10
				for i = 0, 5 do
					local a = i / 6 * math.pi * 2
					Fx.blood(cx, cy, math.cos(a), math.sin(a) - 0.6, c.col, 18, 900)
				end
				Fx.debris(cx, cy, 6 + gk * 4, c.col, 4.5, 700)
				Fx.debris(cx, cy, 3 + gk * 3, Gfx.col("#e8a4ac"), 3.5, 600)
				Fx.debris(cx, cy, 2 + gk, Gfx.col("#eadfcf"), 2.5, 650)
				Fx.smoke(cx, cy, 4 + gk * 2, Gfx.darken(c.col, 0.3), 12, 0.8)
				groundSplat(cx, cy, 30, c.col)
				View.addShake(10)
				Fx.snd("crush", 0.7, 1)
			else
				local kl = math.max(1, math.sqrt(kx * kx + ky * ky))
				Fx.blood(at.x, at.y, kx / kl, ky / kl - 0.4, c.col, 30, 820)
				Fx.blood(at.x, at.y, -kx / kl * 0.4, -1, c.col, 12, 500)
				Fx.debris(at.x, at.y, 2 + gk * 2, c.col, 3.2, 520)
				Fx.debris(at.x, at.y, gk, Gfx.col("#e8a4ac"), 2.6, 480)
				Fx.smoke(at.x, at.y, 2 + gk, Gfx.darken(c.col, 0.3), 9, 0.6)
				groundSplat(at.x, at.y, 18, c.col)
				View.addShake(6)
				Fx.snd("crush", 1.1, 0.8)
			end
		end
	end
	if bit32.band(flags, 4) ~= 0 then
		Fx.debris(s and s.x or 0, (s and s.y or 0) - 40, 16, "#bff4ff")
	end
	if views[idx] then
		views[idx]:hide()
	end
	Fx.snd("die", rand(0.9, 1.1))
	local word = nil
	for bitv, w in HOW do
		if bit32.band(flags, bitv) ~= 0 then
			word = w
		end
	end
	if not word and type(how) == "string" and how ~= "" then
		word = how
	end
	Hud.feed(playerInfo(killerIdx), playerInfo(idx), word)
	if idx == myIdx then
		me.alive = false
		meState.alive = false
	end
end
E.finisher = function() end -- old effect-only finishers are gone
local function parsePath(str)
	local P = {}
	for a, b in string.gmatch(str, "(-?%d+),(-?%d+)") do
		table.insert(P, { tonumber(a), tonumber(b) })
	end
	return P
end
E.kc = function(vIdx, kIdx, melee, col, dur, pathStr)
	if not killCamOn then
		return
	end
	local P = parsePath(pathStr or "")
	if #P < 2 then
		return
	end
	local kr, vr = rosterBy[kIdx], rosterBy[vIdx]
	KillCam.start({
		path = P,
		dur = dur,
		col = col,
		melee = melee,
		killerName = kr and kr.name or "",
		victimName = vr and vr.name or "",
		killerCol = kr and Gfx.col(kr.colorHex) or nil,
	})
end
startCine = function(a)
	local vIdx, kIdx, _fin, x, y, f, kx0, ky0, mi, wid = table.unpack(a)
	-- the victim's ragdoll is taken over by the cutscene and handed back at the end
	local view, col = nil, colorOf(vIdx)
	for i = #corpses, 1, -1 do
		local c = corpses[i]
		if c.idx == vIdx then
			view, col = c.view, c.col
			table.remove(corpses, i)
			break
		end
	end
	if not view then
		local r = rosterBy[vIdx]
		view = Fighters.new(corpseFolder, r and lookOf(r) or {})
	end
	-- the killer holds the right kind of weapon for the move
	local kind = Cine.weaponKind(mi)
	local wdef = nil
	for _, w in WEAPONS do
		if w.id == wid then
			wdef = w
		end
	end
	local function byId(id)
		for _, w in WEAPONS do
			if w.id == id then
				return w
			end
		end
		return nil
	end
	if kind == "blade" and not (wdef and wdef.kind == "melee") then
		wdef = byId("katana") or wdef
	elseif kind == "gun" and not (wdef and wdef.kind ~= "melee" and wdef.kind ~= "throw") then
		wdef = byId("pistol") or wdef
	elseif not kind then
		wdef = nil
	end
	local kr = rosterBy[kIdx]
	Cine.start({
		v = vIdx,
		k = kIdx,
		mi = mi,
		x = x,
		y = y,
		f = f,
		kx0 = kx0,
		ky0 = ky0,
		view = view,
		vCol = col,
		vBody = view.baseColor or col,
		kBody = views[kIdx] and views[kIdx].baseColor or (kr and Gfx.col(kr.colorHex)) or Color3.new(1, 1, 1),
		kHex = kr and kr.colorHex or "#ffffff",
		wdef = wdef,
		hooks = {
			flash = function(c, a2)
				Hud.flash(Gfx.col(c), a2)
			end,
			banner = function(text)
				Hud.banner(text, "#ff3b3b")
				Fx.snd("win", 0.7, 0.6)
			end,
			rag = function(J, opt)
				-- the victim becomes a ragdoll again, in whatever state the move left it
				local cc = Cine.active()
				if cc then
					cc.ragged = true
				end
				local s = (vIdx == myIdx and me) or sims[vIdx]
				if not s then
					return
				end
				s.joints = {}
				for i = 1, 11 do
					s.joints[i] = { x = J[i].x, y = J[i].y }
				end
				s.vx, s.vy = 0, 0
				local cp = corpseFrom(vIdx, 0, 0, 0)
				if not cp then
					return
				end
				for i = 1, 11 do
					cp.rag.pts[i] = { x = J[i].x, y = J[i].y, px = J[i].x, py = J[i].y }
				end
				cp.face = -f
				cp.view:destroy()
				cp.view = view
				cp.cineView = true
				if opt.cut and Fx.gore > 0 then
					pcall(function()
						cp.rag:sever(opt.cut, 0, 0)
						if opt.tweak then
							opt.tweak(cp.rag)
						end
					end)
					cp.pump = 3.4
				end
				if opt.head then
					local h = cp.rag.pts[1]
					h.x, h.y = opt.head[1], opt.head[2]
					local fl = opt.fling or { 0, 0 }
					h.px, h.py = h.x - fl[1] * Core.STEP, h.y - fl[2] * Core.STEP
					-- the neck copy follows the head
					local sg = cp.rag.segs and cp.rag.segs[1]
					if sg then
						local n = cp.rag.pts[sg[2]]
						n.x, n.y, n.px, n.py = h.x, h.y + 10, h.px, h.py + 10
					end
				end
				if opt.vel then
					-- thrown: every point starts with the same velocity
					for _, q in cp.rag.pts do
						q.px, q.py = q.x - opt.vel[1] * Core.STEP, q.y - opt.vel[2] * Core.STEP
					end
				end
				cp.spine = opt.spine and Fx.gore > 0
				cp.guts = opt.guts and Fx.gore > 0
				cp.noHead = opt.noHead
				cp.neckStump = opt.neckStump
				cp.hole = opt.hole
			end,
			done = function(c)
				if not c.ragged then
					c.view:destroy()
				end
			end,
		},
	})
end
E.cine = function(...)
	local a = { ... }
	if KillCam.active() then
		pendingCine = a
	else
		startCine(a)
	end
end
E.drop = function(x, gy, wid)
	-- a light beam marks where a weapon is about to land
	if not G.map then
		return
	end
	Fx.line(x, -200, x, gy, "#fff3c4", 26, 1.1, -0.3)
	Fx.line(x, -200, x, gy, "#ffffff", 6, 1.1, -0.25)
	Fx.ring(x, gy - 2, 60, "#ffe9a0", 0.9, 4)
	Fx.light(x, gy - 30, 18, "#ffe9a0", 1, 3)
	Fx.snd("drop", 1, 0.7)
end
E.killcam = function(x, y)
	if not killCamOn then
		return
	end
	Hud.flash(Color3.new(1, 1, 1), 0.22)
	View.cam.focus = { x = x, y = y }
	View.cam.focusT = 1.2
end
E.quip = function(idx)
	local s = (idx == myIdx and me) or sims[idx]
	if s and s.alive and math.random() < 0.6 then
		Fx.pop(s.x, s.y - 120, pick(Misc.QUIPS), rosterBy[idx] and rosterBy[idx].colorHex or "#ffffff", 22)
	end
end
E.warn = function(x)
	if G.map then
		Fx.line(x, 0, x, G.map.H + 200, "#ff4040", 26, 0.9, -0.5)
	end
end
E.bolt = function(x, gy)
	Fx.jagged(x + rand(-40, 40), -200, x, gy, 12, 34, "#e8f6ff", 7, 0.35)
	Fx.ring(x, gy, 90, "#bff4ff", 0.3, 6)
	Fx.snd("boom", 1.4, 0.8)
	View.addShake(10)
end
E.card = function(name, sub)
	Hud.big(name, sub, nil, 2.2)
end
E.fight = function()
	Hud.big("FIGHT!", "", "#ffd23a", 0.9)
	Fx.snd("go")
end
E.win = function(text, sub, col, idx)
	Hud.big(text, sub, col, 3)
	Fx.snd("win")
end
E.banner = function(text, col)
	Hud.banner(text, col)
end
E.map = function() end
E.left = function(idx)
	local s = sims[idx]
	if s and s.alive then
		Fx.smoke(s.x, s.y - 40, 10, "#cccccc", 18, 0.8)
	end
end

EvR.OnClientEvent:Connect(function(list)
	local now = os.clock()
	for _, e in list do
		-- being hit is felt at once: my own fighter is not drawn in the past like everyone else
		local k = e[1]
		local mine = myIdx > 0 and ((k == "hit" and e[2] == myIdx) or (k == "hold" and e[3] == myIdx) or (k == "punch" and e[7] == myIdx))
		table.insert(evQueue, { at = mine and now or now + DELAY, e = e })
	end
end)

local function runEvents()
	local now = os.clock()
	local i = 1
	while i <= #evQueue do
		local q = evQueue[i]
		if q.at <= now then
			table.remove(evQueue, i)
			local f = E[q.e[1]]
			if f then
				local ok, err = pcall(f, table.unpack(q.e, 2))
				if not ok then
					warn("fx " .. tostring(q.e[1]) .. ": " .. tostring(err))
				end
			end
		else
			i += 1
		end
	end
end

---------------------------------------------------------------- roster, profile, toasts
RosterR.OnClientEvent:Connect(function(list)
	roster = list
	rosterBy = {}
	myIdx = 0
	for _, r in list do
		rosterBy[r.idx] = r
		if not r.cpu and r.userId == LP.UserId then
			myIdx = r.idx
		end
	end
	for idx, v in views do
		if not rosterBy[idx] then
			v:destroy()
			views[idx] = nil
			sims[idx] = nil
		end
	end
	local inFight = myIdx > 0
	MainMenu.setInFight(inFight)
	Hud.setMenuMode(not inFight)
	View.menuMode = not inFight
	if not inFight and me then
		me.alive = false
		meState.alive = false
	end
end)
RoomR.OnClientEvent:Connect(function(st)
	MainMenu.setRoom(st)
end)

local function applySettings(st)
	if not st then
		return
	end
	Fx.gore = st.gore or 1
	View.shakeMul = st.shake or 1
	Fx.volume = st.sound or 1
	Impact.level = st.impact or 2
	Fx.chunks = st.chunks or 1
	Fx.setDetail(st.fx or 2)
	Hud.setFps((st.fps or 0) == 1)
	showTags = (st.tags or 1) == 1
	killCamOn = (st.killcam or 1) == 1
	View.props = (st.props or 1) == 1
	-- stage look and props apply from the next stage
	View.look = st.look or 1
	-- performance mode: no shadows, glow, sun rays or depth blur, fewer particles
	local perf = st.perf == 1
	local real = (st.real or 1) == 1
	if View.perf ~= perf then
		View.perf = perf
		Fx.setPerf(perf)
	end
	View.real = real
	-- REALISTIC lighting: shadows, bloom, sun rays and depth of field. FLAT (or performance mode): none
	local rich = real and not perf
	local L = game:GetService("Lighting")
	L.GlobalShadows = rich
	for _, n in { "RRBloom", "RRSun" } do
		local e = L:FindFirstChild(n)
		if e then
			e.Enabled = rich
		end
	end
end
-- choices made on the loading screen are saved to the profile (now, or once it arrives)
local function sendLoadChoices(v)
	if not (v and v.settings) then
		return
	end
	local lp = Players.LocalPlayer
	for key, attr in { impact = "RRImpact", perf = "RRPerf" } do
		local val = lp:GetAttribute(attr)
		if type(val) == "number" and v.settings[key] ~= val then
			v.settings[key] = val
			task.spawn(function()
				pcall(function()
					ReqR:InvokeServer("setting", key, val)
				end)
			end)
		end
		lp:SetAttribute(attr, nil)
	end
end
for _, attr in { "RRImpact", "RRPerf" } do
	Players.LocalPlayer:GetAttributeChangedSignal(attr):Connect(function()
		if Menu.profile and Players.LocalPlayer:GetAttribute(attr) ~= nil then
			sendLoadChoices(Menu.profile)
			applySettings(Menu.profile.settings)
		end
	end)
end

ProfR.OnClientEvent:Connect(function(v)
	sendLoadChoices(v)
	Menu.setProfile(v)
	Hud.profile(v)
	applySettings(v.settings)
end)
ToastR.OnClientEvent:Connect(function(text)
	Hud.toast(text)
	Fx.snd("coin")
end)

Menu.request = function(what, a, b)
	task.spawn(function()
		local ok, res, err = pcall(function()
			return ReqR:InvokeServer(what, a, b)
		end)
		if not ok then
			Hud.toast("Try again in a moment", Color3.fromRGB(255, 120, 120))
		elseif not res and err then
			Hud.toast(err, Color3.fromRGB(255, 160, 120))
		else
			Fx.snd("button")
		end
	end)
end
Menu.ask = function(what, a, b)
	local ok, res, extra = pcall(function()
		return ReqR:InvokeServer(what, a, b)
	end)
	if ok then
		return res, extra
	end
	return false
end
Menu.onSetting = function(key, val)
	local st = Menu.profile and Menu.profile.settings or {}
	st[key] = val
	applySettings(st)
end
Hud.onButton = function(name)
	Menu.toggle(name)
end
MainMenu.invoke = function(what, a, b)
	local ok, res, err = pcall(function()
		return ReqR:InvokeServer(what, a, b)
	end)
	if not ok then
		return false, "Try again in a moment"
	end
	if res then
		return true, err
	end
	return false, err
end
MainMenu.toast = function(text)
	Hud.toast(text, Color3.fromRGB(255, 200, 140))
end
MainMenu.openTab = function(tab)
	Menu.show(tab)
end
MainMenu.sfx = function(name)
	Fx.snd(name)
end
Hud.setMenuMode(true)
View.menuMode = true
task.defer(function()
	pcall(function()
		ReqR:InvokeServer("room")
	end)
end)

task.spawn(function()
	while true do
		local t0 = os.clock()
		local ok = pcall(function()
			PingR:InvokeServer()
		end)
		if ok then
			ping = lerp(ping, os.clock() - t0, 0.5)
		end
		task.wait(2)
	end
end)

Input.init()
Input.buildTouch(Hud.gui)

---------------------------------------------------------------- trails
local TRAIL = {}
TRAIL["Dust"] = function(x, y, c)
	local q = Fx.part(x, y, rand(-30, 30), rand(-40, 0), 0.4, rand(4, 7), c, { kind = "ball", grow = 10, dr = 3 })
	q.p.Transparency = 0.4
end
TRAIL["Speed Lines"] = function(x, y, c, s)
	Fx.line(x - s.vx * 0.05, y - 40 + rand(-25, 25), x - s.vx * 0.15, y - 40 + rand(-25, 25), c, 2, 0.12)
end
TRAIL["Sparks"] = function(x, y, c)
	Fx.part(x, y - 30, rand(-100, 100), rand(-150, 0), 0.35, 3, c, { kind = "neon", g = 900, stretch = true })
end
TRAIL["Bubbles"] = function(x, y, c)
	local q = Fx.part(x, y - rand(10, 60), rand(-20, 20), rand(-80, -30), 0.9, rand(4, 8), c, { kind = "ball" })
	q.p.Transparency = 0.5
end
TRAIL["Hearts"] = function(x, y, c)
	local q = Fx.part(x, y - 50, rand(-30, 30), rand(-90, -40), 0.8, 7, c, { kind = "block", vr = 0 })
	q.rot = math.pi / 4
end
TRAIL["Fire"] = function(x, y)
	Fx.fire(x, y - 20, 1)
end
TRAIL["Frost"] = function(x, y, c)
	Fx.part(x, y - rand(0, 60), rand(-30, 30), rand(-20, 40), 0.6, rand(3, 5), c, { kind = "nball", vr = 10 })
end
TRAIL["Notes"] = function(x, y, c)
	if math.random() < 0.3 then
		Fx.pop(x, y - 70, pick({ "♪", "♫" }), "#ffd23a", 20)
	end
end
TRAIL["Leaves"] = function(x, y, c)
	Fx.part(x, y - rand(20, 60), rand(-60, 60), rand(-60, 20), 1, 6, c, { kind = "block", g = 120, vr = rand(-8, 8) })
end
TRAIL["Pixels"] = function(x, y, _, _, t)
	Fx.part(x, y - rand(0, 60), rand(-30, 30), rand(-30, 30), 0.5, 5, Color3.fromHSV((t * 0.6 + math.random()) % 1, 0.8, 1), { kind = "block" })
end
TRAIL["Lightning"] = function(x, y, c)
	if math.random() < 0.35 then
		Fx.jagged(x, y - 70, x + rand(-40, 40), y, 4, 8, "#9fe8ff", 2, 0.08)
	end
end
TRAIL["Paint Drip"] = function(x, y, c)
	Fx.part(x, y - rand(20, 50), rand(-20, 20), 0, 0.8, rand(3, 5), c, { kind = "ball", g = 1200, blood = c })
end
TRAIL["Stardust"] = function(x, y, c)
	Fx.part(x + rand(-10, 10), y - rand(0, 70), rand(-20, 20), rand(-40, 0), 0.9, rand(2, 4), c, { kind = "nball" })
end
local trailT = {}
local function doTrail(idx, s, t, dt)
	local r = rosterBy[idx]
	local tr = r and Cos.TRAILS[r.trail or 1]
	local fn = tr and (TRAIL[tr.n] or TRAIL[tr.fx or ""])
	if not fn then
		return
	end
	local sp = math.abs(s.vx) + math.abs(s.vy)
	if sp < 160 then
		return
	end
	trailT[idx] = (trailT[idx] or 0) + dt
	if trailT[idx] < 0.035 then
		return
	end
	trailT[idx] = 0
	local c = tr.c == "body" and s.color or (tr.c == "rainbow" and Color3.new(1, 1, 1) or Core.hex(tr.c))
	fn(s.x, s.y, c, s, t)
end

---------------------------------------------------------------- overhead health bars & name tags
local tagFolder = Gfx.folder("Tags")
local function tagOf(v)
	if v.tag then
		return v.tag
	end
	local a = Instance.new("Part")
	a.Anchored, a.CanCollide, a.CanQuery, a.CanTouch, a.Transparency = true, false, false, false, 1
	a.Size = Vector3.new(0.1, 0.1, 0.1)
	a.Parent = tagFolder
	local bb = Instance.new("BillboardGui")
	bb.AlwaysOnTop = true
	bb.LightInfluence = 0
	bb.Size = UDim2.fromOffset(110, 30)
	bb.Adornee = a
	bb.Parent = a
	local n = Instance.new("TextLabel")
	n.BackgroundTransparency = 1
	n.Font = Enum.Font.FredokaOne
	n.TextSize = 14
	n.TextColor3 = Color3.new(1, 1, 1)
	n.TextStrokeTransparency = 0.3
	n.Size = UDim2.new(1, 0, 0, 16)
	n.TextTruncate = Enum.TextTruncate.AtEnd
	n.Parent = bb
	local back = Instance.new("Frame")
	back.BorderSizePixel = 0
	back.BackgroundColor3 = Color3.fromRGB(15, 12, 24)
	back.Position = UDim2.new(0.5, -32, 0, 19)
	back.Size = UDim2.fromOffset(64, 7)
	back.Parent = bb
	local fill = Instance.new("Frame")
	fill.BorderSizePixel = 0
	fill.Position = UDim2.fromOffset(1, 1)
	fill.Size = UDim2.new(1, -2, 1, -2)
	fill.Parent = back
	v.tag = { a = a, bb = bb, n = n, fill = fill }
	return v.tag
end
local function hideTag(v)
	if v.tag then
		v.tag.bb.Enabled = false
	end
end
local function drawTag(idx, s, v, J)
	if not showTags then
		hideTag(v)
		return
	end
	local T = tagOf(v)
	local r = rosterBy[idx]
	T.bb.Enabled = true
	T.n.Text = r and r.name or ""
	local col = r and Core.hex(r.colorHex) or Color3.new(1, 1, 1)
	T.fill.BackgroundColor3 = col
	T.fill.Size = UDim2.new(math.clamp(s.hp / math.max(1, s.maxhp or 100), 0, 1), -2, 1, -2)
	local h = J[1]
	T.a.CFrame = CFrame.new(h.x * Gfx.S, -(h.y - 38) * Gfx.S, 1)
end

---------------------------------------------------------------- per-frame
local dripT = 0
local function drawFighter(idx, s, v, t, dt)
	if not s.alive then
		v:hide()
		hideTag(v)
		holds[idx] = nil
		return
	end
	local o = { face = s.face, t = t, z = idx == myIdx and 0.06 or 0, vx = s.vx, grounded = s.grounded }
	if s.weapon then
		if s.weapon.kind == "melee" then
			o.blade = { s:bladeSeg() }
		else
			local gx, gy = s:gripPos()
			o.grip = { gx, gy }
			o.aim = s.aim
		end
	end
	v:setWeapon(s.weapon)
	if s.frozen > 0 then
		o.tint = Color3.fromRGB(170, 225, 255)
	elseif s.burn > 0 then
		o.tint = s.color:Lerp(Color3.fromRGB(255, 120, 30), 0.4 + 0.3 * math.sin(t * 30))
	elseif (v.flash or 0) > 0 then
		v.flash -= dt
		o.tint = Color3.new(1, 1, 1)
	end
	v:setAlpha(s.spawnInv > 0 and (math.floor(t * 14) % 2 == 0 and 0.5 or 0.1) or 0)
	local J = s.joints
	if idx == myIdx and me and ((me.rdx or 0) ~= 0 or (me.rdy or 0) ~= 0) then
		J = {}
		for i, q in s.joints do
			J[i] = { x = q.x + me.rdx, y = q.y + me.rdy }
		end
		if o.grip then
			o.grip = { o.grip[1] + me.rdx, o.grip[2] + me.rdy }
		end
		if o.blade then
			local b = o.blade
			o.blade = { b[1] + me.rdx, b[2] + me.rdy, b[3] + me.rdx, b[4] + me.rdy, b[5] }
		end
	end
	if holds[idx] then
		local hx, hy = J[7].x, J[7].y
		J = holdJoints(idx, J, dt)
		-- the weapon stays in the held hand
		hx, hy = J[7].x - hx, J[7].y - hy
		if o.grip then
			o.grip = { o.grip[1] + hx, o.grip[2] + hy }
		end
		if o.blade then
			local b = o.blade
			o.blade = { b[1] + hx, b[2] + hy, b[3] + hx, b[4] + hy, b[5] }
		end
	end
	v:draw(J, o)
	drawTag(idx, s, v, J)
	if s.burn > 0 and math.random() < 0.5 then
		Fx.fire(s.x + rand(-10, 10), s.y - rand(10, 60), 1)
	end
	doTrail(idx, s, t, dt)
	-- wounded fighters drip
	if Fx.gore > 0 and #v.wounds > 0 and dripT <= 0 and math.random() < 0.25 then
		local w = v.wounds[math.random(1, #v.wounds)]
		local bn = Core.BONES[w.bone]
		local A, B = s.joints[bn[1] + 1], s.joints[bn[2] + 1]
		Fx.part(
			A.x + (B.x - A.x) * w.t,
			A.y + (B.y - A.y) * w.t,
			s.vx * 0.2,
			20,
			1,
			2.5,
			Gfx.darken(s.color, 0.25),
			{ kind = "ball", g = 1500, blood = Gfx.darken(s.color, 0.25) }
		)
	end
	-- a beam weapon draws its ray straight out of the muzzle
	if s.beamOn and s.weapon then
		local mx, my = s:muzzle()
		local ex, ey = mx + math.cos(s.aim) * 1800, my + math.sin(s.aim) * 1800
		local wall = World.rayWalls(mx, my, ex, ey, true)
		if wall then
			ex, ey = mx + (ex - mx) * wall.t, my + (ey - my) * wall.t
		end
		Fx.line(mx, my, ex, ey, s.weapon.tracer or "#ff3355", 8, 0.04)
		Fx.line(mx, my, ex, ey, "#ffffff", 3, 0.04)
	end
end

-- My own punches and kicks: show the contact the moment my screen sees it, instead of after the round trip.
-- Nothing here is sent to the server or trusted by it. It decides on its own whether the hit counts, and only
-- then do blood, damage and knockback appear.
local function predictHits()
	local mv = me and me.alive and me.mv
	if not mv or mv.sky or G.state == "countdown" or G.mode == "boss" then
		return
	end
	local d = mv.d
	if mv.t < d.a0 or mv.t > d.a1 + 0.02 then
		return
	end
	local hx = me.x + mv.dx * d.reach
	local hy = (d.limb == "h" and me.y - 54 or me.y - 22) + mv.dy * d.reach
	for idx, s in sims do
		if idx ~= myIdx and s.alive and not mv.hit[idx] and s.spawnInv <= 0 and not s.blocking then
			local cx, cy = math.clamp(hx, s.x - s.w / 2, s.x + s.w / 2), math.clamp(hy, s.y - s.h, s.y)
			if hypot(hx - cx, hy - cy) <= d.r then
				mv.hit[idx] = true
				local dur = Player.holdFor(mv)
				predicted[idx] = nil
				E.punch(hx, hy, math.atan2(d.ky, (mv.dx >= 0 and 1 or -1) * d.kx), dur > 0.05 and 1 or 0)
				addHold(myIdx, dur * 0.8, 0)
				addHold(idx, dur, 5)
				View.addShake(dur > 0.05 and 6 or 3)
				if views[idx] then
					views[idx].flash = 0.08
				end
				predicted[idx] = os.clock()
				-- kicks rebound off whoever they hit, the same as on the server
				if mv.k == "dive" then
					me.vy, me.mv, me.cool = -560, nil, 0.2
					return
				elseif mv.k == "fly" or mv.k == "wallkick" then
					me.vx *= -0.25
					me.vy = -260
				end
			end
		end
	end
end

local lastT = os.clock()
-- torn stumps that keep pumping, a ripped-out spine, hanging guts, chest holes
local function tornDir(P, info, i)
	for _, sg in info.segs do
		if sg[1] == i then
			return P[sg[2]], true
		elseif sg[2] == i then
			return P[sg[1]], true
		end
	end
	for _, sg in info.extra do
		if sg[1] == i then
			return P[sg[2]], true
		elseif sg[2] == i then
			return P[sg[1]], true
		end
	end
	return nil
end
function drawCorpseGore(c, info, dt)
	if Fx.gore <= 0 or c.burnt or c.frozen then
		return
	end
	local P = c.rag.pts
	local bc = c.col
	if c.pump then
		c.pump -= dt
		if c.pump <= 0 then
			c.pump = nil
		end
	end
	if info and info.torn then
		c.pumpAcc = (c.pumpAcc or 0) + dt * (c.pump and (14 + 6 * Fx.gore) * (c.pump / 3.4) or 0)
		local shots = math.floor(c.pumpAcc)
		c.pumpAcc -= shots
		for n, i in info.torn do
			local q = P[i]
			local o = q and tornDir(P, info, i)
			if q and o then
				local dx, dy = q.x - o.x, q.y - o.y
				local l = math.max(0.001, math.sqrt(dx * dx + dy * dy))
				local ux, uy = dx / l, dy / l
				Gore.stump(q.x, q.y, ux, uy, info.full and 0.7 or 0.9, bc, -0.05 + 0.3)
				if shots > 0 and (n + shots) % 2 == 0 then
					-- a beating spurt out of the wound
					local beat = 0.6 + 0.4 * math.abs(math.sin(c.t * 7))
					Fx.blood(q.x, q.y, ux + rand(-0.2, 0.2), uy - 0.3, bc, 2, 260 + 240 * beat)
				end
			end
		end
		if c.spine and info.segs[1] then
			local h, n = P[info.segs[1][1]], P[info.segs[1][2]]
			local ch = Gore.chain("sp" .. c.idx, 9, 5.2, n.x, n.y, n.x - h.x, n.y - h.y)
			Gore.chainStep(ch, n.x, n.y, dt, World.solidAt)
			Gore.drawSpine(ch.p, bc)
		end
		if c.guts and info.segs[2] then
			local u = P[info.segs[2][2]]
			for g = 0, 1 do
				local ch = Gore.chain("gu" .. c.idx .. g, 7, 5, u.x, u.y, g == 0 and 0.3 or -0.3, 1)
				Gore.chainStep(ch, u.x + (g - 0.5) * 3, u.y, dt, World.solidAt)
				Gore.drawGuts(ch.p, g * 2)
			end
		end
	end
	if c.neckStump then
		local n, hip = P[2], P[3]
		local dx, dy = n.x - hip.x, n.y - hip.y
		local l = math.max(0.001, math.sqrt(dx * dx + dy * dy))
		Gore.stump(n.x, n.y, dx / l, dy / l, 1, bc, 0.25)
	end
	if c.hole then
		local n, hip = P[2], P[3]
		Gore.hole(n.x + (hip.x - n.x) * 0.3, n.y + (hip.y - n.y) * 0.3, bc)
	end
end

RunService.RenderStepped:Connect(function(dtRaw)
	Gore.begin()
	local dt = math.min(dtRaw, 0.1)
	Impact.update(dt)
	local W = sampleWorld()
	curProjs = W and W.projs
	runEvents()
	if W and G.map then
		local t = W.t
		G.t = t
		G.state = W.state
		G.mode = W.mode
		MainMenu.setMode(W.mode)
		local m = G.map
		if m._g0 == nil then
			m._g0 = m.grav
		end
		m.grav = m._g0 * (W.mode == "sandbox" and (W.grav or 1) or 1)
		-- hazards keep running here between snapshots, kept in step with the server clock
		m.windF = W.windF
		m.t = W.mt - dt
		m.ht = W.ht
		pcall(World.updateMap, dt)
		for _, ps in (latest and latest.serial == G.mapSerial and latest.plats or W.plats) do
			local s = m.plats[ps.i]
			if s then
				s.dx, s.dy = ps.x - s.x, ps.y - s.y
				s.x, s.y, s.rot = ps.x, ps.y, ps.rot
				s.alive, s.falling = ps.alive, ps.falling
				s.crT = ps.crumbling and math.max(s.crT or 0, 0.1) or 0
				s.hot = ps.hot
				s.hp = ps.hp * (s.maxhp or 0)
				s.load = ps.load
			end
		end
		for i, pr in W.props do
			local p = G.props[i]
			if p then
				p.x, p.y, p.rot, p.alive = pr.x, pr.y, pr.rot, pr.alive
			end
		end
		G.items = {}
		for _, it in W.items do
			if it.kind == "gun" then
				table.insert(G.items, { kind = "gun", x = it.x, y = it.y, dead = false })
			end
		end
		-- fighters
		live = W.players
		local plist = {}
		local inp = Input.read(me, View.worldToScreen, me and me.weapon ~= nil, function()
			-- touch auto-aim: the nearest living enemy's chest
			if not me then
				return nil
			end
			local best, bd = nil, 900
			for idx, q in W.players do
				if idx ~= myIdx and q.alive then
					local d = math.sqrt((q.x - me.x) ^ 2 + (q.y - me.y) ^ 2)
					if d < bd then
						best, bd = q, d
					end
				end
			end
			if not best then
				return nil
			end
			return best.x - me.x, (best.y - 40) - (me.y - 50)
		end)
		if Menu.open or MainMenu.blocking() then
			inp = Player.emptyIn()
		end
		for idx, p in W.players do
			if idx == myIdx then
				local cc = Cine.active()
				if not (KillCam.active() or (cc and cc.k == myIdx)) then
					predictMe(p, dt * (W.mode == "sandbox" and (W.ts or 1) or 1), inp)
				end
				sims[idx] = me
				if me.alive then
					table.insert(plist, me)
				end
			else
				local s = simFor(idx)
				applyRemote(s, p, dt)
				s.beamOn = p.beam
				if s.alive then
					table.insert(plist, s)
				end
			end
		end
		G.players = plist
		predictHits()
		if me then
			me.beamOn = me.alive and me.weapon ~= nil and me.weapon.kind == "beam" and inp.attack == 1 and me.ammo > 0
		end
		if localMuzzle and me and me.alive then
			local mx, my = me:muzzle()
			flashMuzzle(mx, my, me.aim, localMuzzle)
			localMuzzle = nil
		end
		-- send input (with our position) to the server
		seq += 1
		if myIdx > 0 then
			if me then
				me.ping = ping
			end
			InR:FireServer(Net.encodeInput(inp, me and me.alive and me or nil, seq))
		end
		-- the Warden
		local B = W.boss
		local camList = plist
		if B then
			local tx, ty = nil, nil
			local best = 1e9
			for _, q in plist do
				local d = hypot(q.x - B.x, q.y - B.y)
				if d < best then
					best, tx, ty = d, q.x, q.y - 50
				end
			end
			Items.bossCol = BossView.draw(B, tx, ty, t)
			camList = table.clone(plist)
			table.insert(camList, { x = B.x, y = B.y + 60 })
			Hud.boss(B, Items.bossCol, dt)
		else
			BossView.draw(nil)
			Hud.boss(nil)
		end
		-- cutscenes take the camera
		-- (guarded: a cutscene bug must never stop the frame loop)
		local okK, kcView = pcall(KillCam.update, dt)
		if not okK then
			warn("killcam: " .. tostring(kcView))
			kcView = nil
		end
		if not KillCam.active() and pendingCine then
			local pc = pendingCine
			pendingCine = nil
			pcall(startCine, pc)
		end
		local okC, out = pcall(Cine.update, dt)
		if not okC then
			warn("finisher: " .. tostring(out))
			local bad = Cine.active()
			Cine.stop()
			if bad and bad.view and not bad.ragged then
				bad.view:destroy()
			end
			out = nil
		end
		out = out or {}
		local cc = Cine.active()
		KillCam.bars(cc ~= nil, cc and Gfx.darken(cc.vCol, 0.75) or nil)
		View.override = kcView or out.cam
		-- draw
		View.updateCamera(dt, camList)
		View.update(dt)
		Impact.late()
		dripT -= dt
		for idx, s in sims do
			local v = viewFor(idx)
			if v then
				if cc and out.K and cc.k == idx then
					local K = out.K
					local o = { face = cc.f, t = t, z = 0.06 }
					local kw = out.kw
					v:setWeapon(cc.wdef)
					if kw and cc.wdef then
						if kw.blade and cc.wdef.kind == "melee" then
							local ba, len = kw.blade, cc.wdef.len or 46
							local hx, hy = K[7].x, K[7].y
							o.blade = { hx, hy, hx + math.cos(ba) * len, hy + math.sin(ba) * len, ba }
						elseif kw.aim then
							o.grip = { K[7].x, K[7].y }
							o.aim = kw.aim
						end
					end
					v:setAlpha(0)
					v:draw(K, o)
				else
					drawFighter(idx, s, v, t, dt)
				end
			end
		end
		if cc and cc.view and not cc.ragged then
			if out.V then
				cc.view:draw(out.V, { face = -cc.f, t = t, z = 0, noHead = out.vOpt and out.vOpt.noHead })
			else
				cc.view:hide()
			end
		end
		if dripT <= 0 then
			dripT = 0.12
		end
		for i = #corpses, 1, -1 do
			local c = corpses[i]
			c.t += dt
			-- a killing blow hangs for a moment before the body flies
			if (c.wait or 0) > 0 then
				c.wait -= dt
			else
				c.rag:update(dt)
			end
			local J = {}
			for k = 1, 11 do
				J[k] = c.rag.pts[k]
			end
			local info = c.rag:drawInfo()
			if info then
				J = c.rag.pts
			end
			c.view:draw(J, {
				face = c.face,
				t = t,
				z = -0.05,
				dead = true,
				cut = info,
				noHead = c.noHead,
				tint = c.frozen and Color3.fromRGB(170, 225, 255) or (c.burnt and Color3.fromRGB(40, 34, 30) or nil),
			})
			pcall(drawCorpseGore, c, info, dt)
			if not c.pooled and c.t > 0.8 and c.rag.asleep ~= false then
				local hip = c.rag.pts[3]
				local s = World.solidAt(hip.x, hip.y + 14, true)
				if s and not c.burnt and not c.frozen then
					c.pooled = true
					Fx.pool(hip.x, s.y, c.col)
				elseif c.t > 3 then
					c.pooled = true
				end
			end
		end
		Items.sync(W.items, t)
		Items.draw(t)
		Items.drawProjs(W.projs, dt, Fx)
		Items.drawProps(W.props, t)
		Fx.update(dt, 1)
		-- HUD
		local cdN = W.state == "countdown" and math.ceil(W.cd - 0.4) or nil
		if cdN and cdN ~= lastCount and cdN >= 1 and cdN <= 3 then
			Hud.big(tostring(cdN), "", "#ffffff", 0.8)
		end
		lastCount = cdN
		lastState = W.state
		local wepName = me and me.alive and me.weapon and (me.weapon.name .. (me.weapon.kind ~= "melee" and (" · " .. math.max(0, math.floor(me.ammo))) or ""))
			or nil
		Hud.updateCards(roster, live, myIdx, wepName)
		if W.tagIt > 0 and rosterBy[W.tagIt] then
			Hud.tag(W.tagT, rosterBy[W.tagIt].name)
		else
			Hud.tag(nil)
		end
		local r = rosterBy[myIdx]
		if myIdx == 0 then
			Hud.waiting(nil)
		elseif r and r.waiting then
			Hud.waiting("You'll jump in next round!")
		elseif me and not me.alive and W.state == "play" then
			Hud.waiting(W.mode == "sandbox" and "Respawning..." or "Knocked out. Next round soon...")
		else
			Hud.waiting(nil)
		end
	end
	Gore.finish()
	Fighters.flush()
	Menu.drawPreview(dt)
	Hud.update(dt)
	MainMenu.update(dt)
	if Input.touchFrame then
		Input.touchFrame.Visible = not MainMenu.blocking() and not Menu.open
	end
	MainMenu.setChallengeDot(Hud.dailyDot == true)
	lastT = os.clock()
end)

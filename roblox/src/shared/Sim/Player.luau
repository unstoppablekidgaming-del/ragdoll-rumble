--!nocheck
-- Fighters: movement, the unarmed moveset, weapons, guarding, damage and the active-ragdoll body.
-- A faithful port of the web game's Player class.
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)
local Data = script.Parent.Parent:WaitForChild("Data")
local MOVES = require(Data.Moves)
local Colors = require(Data.Colors)
local AI_LV = require(Data.Misc).AI_LV

local G, F, ev = Core.G, Core.F, Core.ev
local GRAV, JUMP, PGRAV, STEP, TAU = Core.GRAV, Core.JUMP, Core.PGRAV, Core.STEP, Core.TAU
local rand, clamp, lerp, sgn, approach, hypot, angDiff, easeOut, segRect, ptSegDist, ik2 =
	Core.rand, Core.clamp, Core.lerp, Core.sgn, Core.approach, Core.hypot, Core.angDiff, Core.easeOut, Core.segRect, Core.ptSegDist, Core.ik2
local PI = math.pi
local segCircle = Core.segCircle

-- wall slams: a fighter knocked into a wall this fast bounces off it (and takes a little extra damage)
local SLAM_V = 520

local BODYK = { 0.075, 0.14, 0.42, 0.045, 0.075, 0.045, 0.09, 0.085, 0.2, 0.085, 0.2 }
local BODYC = {
	{ 1, 2, 13, 1 },
	{ 2, 3, 25, 1 },
	{ 2, 4, 13, 1 },
	{ 4, 5, 13, 1 },
	{ 2, 6, 13, 1 },
	{ 6, 7, 13, 1 },
	{ 3, 8, 19, 1 },
	{ 8, 9, 19, 1 },
	{ 3, 10, 19, 1 },
	{ 10, 11, 19, 1 },
	{ 1, 3, 37.5, 0.12 },
}

local function emptyIn()
	return { left = 0, right = 0, up = 0, down = 0, jump = 0, attack = 0, block = 0, throw = 0, kick = 0, upper = 0, aim = false, ax = 0, ay = 0 }
end

local function b(v) -- input values may be booleans or numbers
	return v == true or (type(v) == "number" and v ~= 0)
end

local Player = {}
Player.__index = Player
Player.emptyIn = emptyIn

function Player.new(idx, slot)
	local self = setmetatable({}, Player)
	self.idx = idx
	self.slot = slot
	self.cpu = slot.cpu or false
	self.userId = slot.userId
	self.colorI = slot.color or 1
	local c = Colors[self.colorI] or Colors[1]
	self.colorHex = slot.colorHex or c.c
	self.color = Core.hex(self.colorHex)
	self.hat = slot.hat or 0
	self.name = slot.name or ("P" .. idx)
	self.score = 0
	self.stats = { kills = 0, deaths = 0, dmg = 0, wins = 0, shots = 0 }
	self.inp = emptyIn()
	self.prevIn = emptyIn()
	self.ai = { t = 0, jumpCd = 0, react = 0, strafe = 0, stuck = 0, lastX = 0 }
	self.isPlayer = true
	self.alive = false
	self.w, self.h = 24, 74
	self.T, self.off, self.joints = {}, {}, {}
	for i = 1, 11 do
		self.T[i] = { x = 0, y = 0 }
		self.off[i] = { x = 0, y = 0, vx = 0, vy = 0 }
		self.joints[i] = { x = 0, y = 0 }
	end
	self.x, self.y, self.vx, self.vy = 0, 0, 0, 0
	self.face, self.aim, self.hp, self.maxhp = 1, 0, 100, 100
	self.kb = 0
	self.phase = 0
	return self
end

function Player:spawn(x, y)
	self:reset(x, y, x < G.map.W / 2 and 1 or -1)
	self:computePose(0)
	for i = 1, 11 do
		self.joints[i].x, self.joints[i].y = self.T[i].x, self.T[i].y
	end
	self.prevIn = emptyIn()
	self.kb = (self.kb or 0) + 1
	self.spawnT = G.t
	self.safeUsed = false
end

-- every per-life field, without touching the map (the shop preview uses this too)
function Player:reset(x, y, face)
	local hp = G.settings.hp or 100
	local s = self
	s.x, s.y, s.vx, s.vy = x, y, 0, 0
	s.alive, s.hp, s.maxhp = true, hp, hp
	s.face = face or 1
	s.weapon, s.ammo, s.cool = nil, 0, 0
	s.grounded, s.ground, s.wasGrounded = false, nil, false
	s.coyote, s.jumpBuf, s.atkBuf, s.thrBuf, s.kickBuf, s.upBuf = 0, 0, 0, 0, 0, 0
	s.dropT, s.wallT, s.wallDir = 0, 0, 0
	s.punchT, s.punchHand, s.mv, s.combo, s.comboT, s.hold, s.chg, s.airMoves = 0, 0, nil, 0, 0, 0, 0, 0
	s.ledge, s.ledgeCd, s.cling, s.flipT, s.flipDir = nil, 0, 0, 0, 1
	s.swingT, s.swingDur, s.swingHits = 0, 1, nil
	s.hitT, s.blocking, s.blockT, s.guard, s.guardBroken = 0, false, 0, 1, 0
	s.frozen, s.burn, s.stun, s.kick, s.spin, s.charge, s.burstLeft, s.burstT = 0, 0, 0, 0, 0, 0, 0, 0
	s.beamSegs = nil
	s.landSquash, s.spawnInv, s.wepPop = 0, 1.0, 0
	s.lastHit, s.lastHitT, s.lastW = nil, -9, ""
	s.bounced, s.throwT, s.deathT, s.flameT = 0, 0, 0, 0
	s.wepJump, s.pbUsed, s.chgFull, s.downPressed = 0, false, false, false
	s.aim = s.face > 0 and 0 or PI
	for _, o in s.off do
		o.x, o.y, o.vx, o.vy = 0, 0, 0, 0
	end
	s.limp, s.muscle = 0, 1
	s.pts = nil
	s.lastBX, s.lastBY = x, y
	s.hitBy = nil
	s.tagFreeze = 0
	s.stun = 0
	s.wallSlamT = 0
	s.trail, s.trailT = nil, 0
end

function Player:poll(src)
	local inp = (not self.cineLock and src) or emptyIn()
	local p = self.prevIn
	if b(inp.jump) and not b(p.jump) then
		self.jumpBuf = 0.13
	end
	if b(inp.attack) and not b(p.attack) then
		self.atkBuf = 0.14
	end
	if b(inp.throw) and not b(p.throw) then
		self.thrBuf = 0.35
	end
	if b(inp.kick) and not b(p.kick) then
		self.kickBuf = 0.14
	end
	if b(inp.upper) and not b(p.upper) then
		self.upBuf = 0.14
	end
	self.downPressed = b(inp.down) and not b(p.down)
	self.prevIn = inp
	self.inp = inp
end

function Player:chest()
	return self.x, self.y - 46
end

---------------------------------------------------------------- update
function Player:update(dt)
	if not self.alive then
		return
	end
	local m, inp, gS = G.map, self.inp, G.map.grav
	local countdown = G.state == "countdown"
	self.cool -= dt
	self.jumpBuf -= dt
	self.atkBuf -= dt
	self.thrBuf -= dt
	self.coyote -= dt
	self.wallT -= dt
	self.dropT = math.max(0, self.dropT - dt)
	self.hitT -= dt
	self.kick = math.max(0, self.kick - dt * 8)
	if not countdown then
		self.spawnInv -= dt
	end
	self.wepPop -= dt
	self.landSquash = math.max(0, self.landSquash - dt * 5)
	self.stun -= dt
	self.bounced -= dt
	self.throwT -= dt
	self.ledgeCd -= dt
	self.tagFreeze = (self.tagFreeze or 0) - dt
	if self.grounded then
		self.airMoves = 0
	end
	if self.frozen > 0 then
		self.frozen -= dt
		if self.frozen <= 0 then
			ev("snd", "shatter", self.x, self.y)
			ev("debris", self.x, self.y - 40, 14, "#bff4ff")
		end
	end
	if self.burn > 0 then
		self.burn -= dt
		if not G.isClient then
			self.hp -= 9 * dt
			if self.lastHit then
				self.lastHit.stats.dmg += 9 * dt
			end
			if self.hp <= 0 then
				self:die(0, -200, self.lastHit, self.lastW ~= "" and self.lastW or "Fire", { burn = true })
				return
			end
		end
	end
	if self.limp > 0 then
		self.limp -= dt
		if self.limp <= 0 then
			self.muscle = 0.25
			self.vy = math.min(self.vy, -180)
		end
	end
	self.muscle = math.min(1, self.muscle + dt * 1.05)
	local ctl = not (self.frozen > 0) and not (self.stun > 0) and not (self.limp > 0) and not (self.tagFreeze > 0 and G.state == "play") and not countdown
	local dir = ctl and ((b(inp.right) and 1 or 0) - (b(inp.left) and 1 or 0)) or 0
	-- ledge hang
	if self.ledge then
		local L = self.ledge
		local s = L.s
		if not s.alive or not ctl then
			self.ledge = nil
		else
			local cx = L.d > 0 and s.x or s.x + s.w
			L.t += dt
			self.x = cx - L.d * (self.w / 2 + 1)
			self.y = s.y + 60
			self.vx, self.vy = 0, 0
			self.grounded, self.ground = false, nil
			self.face = L.d
			if L.t > 0.12 and (b(inp.jump) or b(inp.up)) and not World.solidAt(cx + L.d * 18, s.y - 40, false) then
				self.ledge = nil
				self.x = cx + L.d * 18
				self.y = s.y - 2
				self.vy = -360
				self.vx = L.d * 170
				self.ledgeCd = 0.3
				ev("snd", "jump", self.x, self.y)
				ev("dust", cx + L.d * 10, s.y, 4)
				for _, i in { 8, 9, 10, 11 } do
					self.off[i].vy += 140
				end
			elseif L.t > 0.1 and (b(inp.down) or dir == -L.d) then
				self.ledge = nil
				self.ledgeCd = 0.4
				self.vx = -L.d * 80
			end
			if self.ledge then
				self.coyote = 0
				self.wasGrounded = false
				self.cling = 0
				if self.netLocal then
					self:localAim(dt)
				else
					self:combat(dt, ctl)
				end
				self:computePose(dt)
				return
			end
		end
	end
	-- guard
	local wantBlock = ctl and b(inp.block) and self.guardBroken <= 0 and self.swingT <= 0
	if
		wantBlock
		and not self.blocking
		and not self.grounded
		and not self.pbUsed
		and self.mv
		and (self.mv.k == "jab" or self.mv.k == "cross" or self.mv.k == "fly" or self.mv.k == "upper")
		and self.mv.t < 0.22
	then
		self.pbUsed = true
		self.vy = math.min(self.vy, -640)
		self.vx += self.face * 170
		self.airMoves = math.max(0, self.airMoves - 1)
		ev("dust", self.x, self.y, 4)
		ev("ring", self.x, self.y - 30, 34, "#ffffff")
		ev("snd", "jump", self.x, self.y)
	end
	if self.grounded then
		self.pbUsed = false
	end
	if wantBlock then
		if not self.blocking then
			self.blockT = 0
		end
		self.blocking = true
		self.blockT += dt
		self.guard -= dt * 0.42
		if self.guard <= 0 then
			self.guard = 0
			self.guardBroken = 1.1
			self.blocking = false
			ev("snd", "shatter", self.x, self.y)
			ev("pop", self.x, self.y - 100, "GUARD BREAK", "#ff6a6a")
		end
	else
		self.blocking = false
		self.guard = math.min(1, self.guard + dt * 0.32)
		self.guardBroken -= dt
	end
	-- running
	local ice = self.ground and self.ground.mat == "ice"
	local heavy = self.weapon and self.weapon.id == "minigun" and self.spin > 0.05
	local isIt = G.tag and G.tag.it == self
	local maxV = 440 * (isIt and 1.18 or 1) * (self.blocking and 0.42 or 1) * (heavy and 0.55 or 1) * (self.chg > 0 and 0.55 or 1)
	if dir ~= 0 then
		local acc = self.grounded and (ice and 650 or 4000) or 2600
		local v = self.vx * dir
		if v < maxV then
			self.vx = dir * math.min(maxV, v + acc * dt)
		else
			self.vx = dir * approach(v, maxV, (self.grounded and (ice and 300 or 1400) or 160) * dt)
		end
		if not inp.aim then
			self.face = dir
		end
	else
		local fr = self.grounded and (ice and 240 or (self.limp > 0 and 1100 or 2400)) or 300
		self.vx = approach(self.vx, 0, fr * dt)
	end
	-- (no gusts during the countdown: nobody can move yet, so it only blew people off their spawn)
	if m.windF ~= 0 and G.state ~= "countdown" then
		self.vx += m.windF * dt * (self.grounded and (ice and 1 or 0.55) or 1.1)
	end
	-- jumping
	if self.grounded then
		self.coyote = 0.1
	end
	if ctl and self.jumpBuf > 0 then
		local jm = gS < 1 and 0.8 or 1
		if self.coyote > 0 then
			self.vy = -JUMP * jm
			self.coyote, self.jumpBuf = 0, 0
			self.grounded, self.ground = false, nil
			ev("snd", "jump", self.x, self.y)
			ev("dust", self.x, self.y, 5)
			if math.abs(self.vx) > 380 and math.random() < 0.3 then
				self.flipT = 0.42
				self.flipDir = sgn(self.vx)
			end
			for _, i in { 3, 8, 10 } do
				self.off[i].vy += 90
			end
			for _, i in { 4, 5, 6, 7 } do
				self.off[i].vy -= rand(120, 260)
				self.off[i].vx += rand(-120, 120)
			end
			self.off[1].vy += 120
		elseif self.wallT > 0 then
			if dir == self.wallDir or dir == 0 then
				self.vy = -JUMP * 0.78 * jm
				self.vx = -self.wallDir * 110
			else
				self.vy = -JUMP * 0.92 * jm
				self.vx = -self.wallDir * 600
				self.face = -self.wallDir
				self.flipT = 0.42
				self.flipDir = -self.wallDir
			end
			self.jumpBuf, self.wallT, self.cling = 0, 0, 0
			ev("snd", "jump", self.x, self.y)
			ev("dust", self.x + self.wallDir * 12, self.y - 30, 6)
		else
			-- jump off a weapon lying on the floor (or one just thrown in the air)
			local it = nil
			for _, q in G.items do
				if q.kind == "gun" and not q.dead and q.jp ~= self and math.abs(q.x - self.x) < 34 and q.y > self.y - 34 and q.y < self.y + 44 then
					it = q
					break
				end
			end
			if not it and self.wepJump > 0 then
				it = { fake = true }
			end
			if it then
				self.vy = -JUMP * 0.82 * jm
				self.jumpBuf, self.wepJump = 0, 0
				ev("snd", "jump", self.x, self.y)
				ev("dust", self.x, self.y + 4, 4)
				if not it.fake then
					it.jp = self
					it.vy = math.max(it.vy or 0, 500)
					it.vx = (it.vx or 0) - self.vx * 0.4
				end
			end
		end
	end
	self.wepJump -= dt
	if self.vy < 0 and not (ctl and b(inp.jump)) and self.bounced <= 0 then
		self.vy += GRAV * PGRAV * gS * 1.3 * dt
	end
	self.vy += GRAV * PGRAV * gS * dt
	if not self.grounded and self.wallT > 0 and dir == self.wallDir and self.vy > 0 then
		self.vy = math.min(self.vy, self.limp > 0 and 230 or 80)
	end
	self.ffall = false
	if ctl and b(inp.down) and not self.grounded and not self.ledge and self.vy > -200 and not (self.mv and self.mv.k == "dive") then
		self.vy += GRAV * PGRAV * gS * 2.2 * dt
		self.ffall = true
	end
	self.vy = math.min(self.vy, self.limp > 0 and 1700 or 1150)
	if ctl and self.downPressed and self.grounded and self.ground and self.ground.oneway then
		self.dropT = 0.25
		self.grounded, self.ground = false, nil
	end
	-- slam: drop onto someone's head to knock them off balance
	if self.ffall and self.vy > 450 and G.state == "play" and not G.isClient then
		for _, o in G.players do
			if o ~= self and o.alive and (o.slamT or 0) <= G.t and math.abs(o.x - self.x) < 26 and self.y > o.y - o.h - 6 and self.y < o.y - o.h + 26 then
				o.slamT = G.t + 0.5
				o.stun = math.max(o.stun or 0, 0.35)
				o.muscle = math.min(o.muscle, 0.3)
				o.vy = math.max(o.vy, 300)
				o.vx += (sgn(o.x - self.x) ~= 0 and sgn(o.x - self.x) or 1) * 260
				o.kb += 1
				self.vy = -420
				ev("shake", 5)
				ev("dust", o.x, o.y - o.h, 6)
				ev("snd", "land", o.x, o.y)
				for _, i in { 1, 2, 3 } do
					o.off[i].vy += 260
				end
			end
		end
	end
	local prevVx, prevVy = self.vx, self.vy
	World.moveBody(self, dt, true)
	if self.wall ~= 0 then
		self.wallT = 0.14
		self.wallDir = self.wall
	end
	self.wallSlamT -= dt
	if self.limp > 0 and self.wall ~= 0 and prevVx * self.wall > SLAM_V and self.wallSlamT <= 0 then
		self:wallSlam(prevVx * self.wall)
		if not self.alive then
			return
		end
	end
	self.cling = (not self.grounded and self.wall ~= 0 and dir == self.wall and ctl) and self.wall or 0
	if self.grounded then
		self.flipT = 0
	end
	-- grab ledges
	if not self.grounded and ctl and dir ~= 0 and self.vy > -160 and self.ledgeCd <= 0 and not (self.mv and self.mv.k == "dive") then
		for _, s in m.plats do
			if s.alive and not s.oneway and not s.swing and not s.falling and s.h >= 26 then
				local cx = dir > 0 and s.x or s.x + s.w
				local ex, top = self.x + dir * self.w / 2, self.y - self.h
				if math.abs(ex - cx) < 16 and s.y > top - 22 and s.y < top + 30 and not World.solidAt(cx + dir * 10, s.y - 12, false) then
					self.ledge = { s = s, d = dir, t = 0 }
					self.vx, self.vy, self.cling = 0, 0, 0
					ev("snd", "land", self.x, self.y)
					self.mv = nil
					break
				end
			end
		end
	end
	if self.grounded and not self.wasGrounded then
		local lv = math.max(0, prevVy)
		if lv > 300 then
			ev("dust", self.x, self.y, math.min(10, lv // 120))
			ev("snd", "land", self.x, self.y)
		end
		self.landSquash = math.min(1, lv / 1400)
		for _, i in { 1, 2, 3 } do
			self.off[i].vy += lv * 0.16
		end
		for _, i in { 4, 5, 6, 7 } do
			self.off[i].vy += lv * 0.1
			self.off[i].vx += rand(-1, 1) * lv * 0.12
		end
		if lv > 1150 then
			self.limp = math.max(self.limp, 0.45)
			self.muscle = 0.08
		end
	end
	self.wasGrounded = self.grounded
	-- out of bounds
	if self.y > m.killY or self.x < -600 or self.x > m.W + 600 or self.y < -3000 then
		if not G.isClient then
			-- never lose a life to a bad spawn: falling out within moments of spawning, untouched, puts you back
			local untouched = not self.lastHitT or self.lastHitT < (self.spawnT or 0)
			if untouched and not self.safeUsed and G.t - (self.spawnT or -99) < 3 and F.safeRespawn then
				self.safeUsed = true
				F.safeRespawn(self)
				return
			end
			self:die(0, 0, nil, "", { fell = true })
		end
		return
	end
	if self.netLocal then
		self:localAim(dt)
	else
		self:combat(dt, ctl)
	end
	self:computePose(dt)
end

-- knocked into a wall: bounce off and stay down a moment longer. Your own screen predicts the bounce;
-- only the server deals the damage.
function Player:wallSlam(speed)
	local dir = self.wall
	self.wallSlamT = 0.5
	self.vx = -dir * speed * 0.42
	self.vy = math.min(self.vy, -200)
	self.limp = math.max(self.limp, 0.5)
	self.muscle = 0.05
	self.grounded, self.ground, self.cling, self.wallT = false, nil, 0, 0
	for _, i in { 1, 2, 3, 4, 6 } do
		self.off[i].vx += dir * speed * 0.35
	end
	if G.isClient then
		return
	end
	ev("slam", self.idx, self.x + dir * self.w / 2, self.y - 44, dir, math.floor(speed))
	local by = (self.lastHit and G.t - self.lastHitT < 2) and self.lastHit or nil
	-- in tag a hit passes the bomb, so a wall must not count as one
	if by and G.mode ~= "tag" and G.state == "play" then
		self:hurt(clamp(4 + (speed - SLAM_V) / 60, 4, 12), 0, 0, by, "Wall Slam", { noBlood = true })
	end
end

function Player:aimTarget()
	local inp, f = self.inp, self.face
	if inp.aim then
		if math.abs(inp.ax) > 0.15 then
			self.face = inp.ax > 0 and 1 or -1
		end
		return math.atan2(inp.ay, inp.ax)
	end
	if b(inp.up) and not b(inp.down) then
		return f > 0 and -PI / 4 or -3 * PI / 4
	elseif b(inp.down) and not self.grounded then
		return f > 0 and PI / 4 or 3 * PI / 4
	end
	return f > 0 and 0 or PI
end

function Player:localAim(dt)
	local target = self:aimTarget()
	self.aim += angDiff(self.aim, target) * math.min(1, dt * 28)
end

---------------------------------------------------------------- combat
function Player:gripPos()
	local sx, sy, a, k = self.T[2].x, self.T[2].y + 3, self.aim, self.kick * 6
	return sx + math.cos(a) * (17 - k), sy + math.sin(a) * (17 - k) + 2
end

function Player:muzzle()
	local w, a = self.weapon, self.aim
	local gx, gy = self:gripPos()
	local l = w and w.len or 0
	return gx + math.cos(a) * l, gy + math.sin(a) * l, gx, gy
end

function Player:combat(dt, ctl)
	local inp, w = self.inp, self.weapon
	local target = self:aimTarget()
	self.aim += angDiff(self.aim, target) * math.min(1, dt * 28)
	self:mvStep(dt)
	if self.swingT > 0 then
		self.swingT -= dt
		self:swingCheck()
	end
	if self.burstLeft > 0 and w then
		self.burstT -= dt
		if self.burstT <= 0 and self.ammo > 0 then
			self:fire()
			self.burstLeft -= 1
			self.burstT = w.burstGap or 0.06
		elseif self.ammo <= 0 then
			self.burstLeft = 0
		end
	end
	self.beamSegs = nil
	local countdown = G.state == "countdown"
	if ctl and not countdown and self.blocking and not w and self.atkBuf > 0 and self.cool <= 0 and not self.mv then
		self.atkBuf = 0
		self:startMove("jab")
		self.cool *= 1.5
	end
	if not ctl or countdown or self.blocking then
		self.charge, self.chg, self.hold = 0, 0, 0
		self.spin = math.max(0, self.spin - dt * 1.5)
		return
	end
	local pressed, held = self.atkBuf > 0, b(inp.attack)
	if self.thrBuf > 0 and w then
		self.thrBuf, self.atkBuf = 0, 0
		self:throwWeapon()
		return
	end
	self.kickBuf -= dt
	self.upBuf -= dt
	if (self.kickBuf > 0 or self.upBuf > 0) and self.cool <= 0 and not self.mv and not (self.swingT > 0) then
		local k = self.upBuf > 0 and "upper" or "kick"
		self.kickBuf, self.upBuf, self.atkBuf = 0, 0, 0
		self:startMove(k)
		return
	end
	if pressed and b(inp.down) and w and self.grounded then
		self.atkBuf = 0
		self:throwWeapon()
		return
	end
	if not w then
		self:unarmed(dt, pressed, held)
		return
	end
	self.hold, self.chg = 0, 0
	if w.kind == "melee" then
		if pressed and self.cool <= 0 then
			self.atkBuf = 0
			self:swing()
		end
		return
	end
	if self.ammo <= 0 then
		if pressed then
			self.atkBuf = 0
			self:throwWeapon()
		end
		return
	end
	if w.kind == "beam" then
		if held then
			self.ammo -= dt
			F.fireBeam(self, dt)
		end
		return
	end
	if w.kind == "flame" then
		if held and self.cool <= 0 then
			self.cool = w.rate
			self.ammo -= w.rate
			F.fireFlame(self)
		end
		return
	end
	if w.charge then
		if self.charge > 0 or (pressed and self.cool <= 0) then
			self.atkBuf = 0
			self.charge += dt
			if self.charge >= w.charge then
				self.charge = 0
				self:fire()
			end
		end
		return
	end
	if w.spin then
		if held then
			self.spin = math.min(w.spin, self.spin + dt)
			if self.spin >= w.spin and self.cool <= 0 then
				self:fire()
			end
		else
			self.spin = math.max(0, self.spin - dt * 1.2)
		end
		return
	end
	if w.burst then
		if pressed and self.cool <= 0 and self.burstLeft <= 0 then
			self.atkBuf = 0
			self.cool = w.rate
			self.burstLeft = w.burst
			self.burstT = 0
		end
		return
	end
	if (w.auto and (held or pressed) or (not w.auto and pressed)) and self.cool <= 0 then
		self.atkBuf = 0
		self:fire()
	end
end

function Player:fire()
	local w = self.weapon
	if not w or self.ammo <= 0 then
		return
	end
	local a = self.aim
	local ca, sa = math.cos(a), math.sin(a)
	local mx, my, gx, gy = self:muzzle()
	local wall = World.rayWalls(gx, gy, mx, my, true)
	if wall then
		mx = gx + (mx - gx) * wall.t * 0.9
		my = gy + (my - gy) * wall.t * 0.9
	end
	self.stats.shots += 1
	if w.kind == "tesla" then
		F.fireTesla(self, mx, my, a)
	elseif w.kind == "throw" then
		local p = F.spawnProj(self, gx, gy - 4, a - self.face * 0.35 * (math.abs(sa) < 0.5 and 1 or 0), w)
		p.vx += self.vx * 0.5
		self.throwT = 0.2
		ev("snd", "whoosh", self.x, self.y)
	elseif w.ring then
		local a0 = rand(0, TAU)
		for i = 0, w.ring - 1 do
			F.spawnProj(self, self.x, self.y - 50, a0 + i / w.ring * TAU, w)
		end
		ev("ring", self.x, self.y - 50, 70, "#ffb347")
	else
		for _ = 1, w.pellets or 1 do
			local ang = a + rand(-w.spread, w.spread)
			if w.speed == 0 then
				F.hitscan(self, mx, my, ang, w, 0)
			else
				F.spawnProj(self, mx, my, ang, w)
			end
		end
	end
	self.ammo -= 1
	if not w.burst then
		self.cool = w.rate
	end
	if w.kind ~= "throw" then
		local rk = w.recoil * (self.grounded and 0.35 or 1)
		self.vx -= ca * rk
		self.vy -= sa * w.recoil * (self.grounded and (sa > 0.3 and 1.1 or 0.15) or 0.8)
		if not self.grounded and sa > 0.45 and (w.auto or w.recoil >= 200) then
			self.vy -= sa * w.recoil * (w.auto and 0.45 or 0.25)
		end
		if self.vy < -100 and sa > 0.3 then
			self.grounded, self.ground = false, nil
		end
		self.kick = 1
		ev("muzzle", self.idx, mx, my, a, w.snd or 1, (w.proj == "bullet" or w.speed == 0) and 1 or 0)
		for _, i in { 1, 2, 6, 7 } do
			self.off[i].vx -= ca * 60 * math.min(2, w.snd or 1)
			self.off[i].vy -= sa * 60
		end
	end
	if self.ammo <= 0 and w.kind == "throw" then
		self.weapon = nil
	end
end

---------------------------------------------------------------- unarmed moveset
function Player:unarmed(dt, pressed, held)
	self.comboT -= dt
	if held then
		self.hold += dt
	else
		if self.chg > 0.05 and not self.mv then
			self:startMove("hay")
		end
		self.hold, self.chg = 0, 0
	end
	if self.hold > 0.32 and not self.mv and self.cool <= 0 then
		self.chg = math.min(1, (self.hold - 0.32) / 0.45)
		if self.chg >= 1 and not self.chgFull then
			self.chgFull = true
			ev("ring", self.x + self.face * 14, self.y - 52, 30, "#ffffff")
			ev("snd", "clang", self.x, self.y)
		end
	else
		self.chgFull = false
	end
	if pressed and self.cool <= 0 and not self.mv and self.hold < 0.3 then
		self.atkBuf = 0
		local inp, g = self.inp, self.grounded
		local k
		if self.ledge or self.cling ~= 0 then
			k = "wallkick"
		elseif not g and b(inp.down) then
			k = "dive"
		elseif g and b(inp.down) then
			k = "sweep"
		elseif b(inp.up) then
			k = "upper"
		elseif not g and math.abs(self.vx) > 300 and self.comboT <= 0 then
			k = "fly"
		else
			k = (self.comboT > 0 and self.combo >= 2) and "cross" or "jab"
		end
		self:startMove(k)
	end
end

function Player:startMove(k)
	local d, f = MOVES[k], self.face
	local mv = { k = k, d = d, t = 0, hit = {}, dx = f, dy = 0, mult = 1 }
	if k == "jab" then
		self.combo = self.comboT > 0 and self.combo + 1 or 1
		self.comboT = 0.55
		self.punchHand = 1 - self.punchHand
		if self.grounded then
			self.vx += f * 110
		elseif self.airMoves < 5 then
			self.airMoves += 1
			self.vx = f * math.max(f * self.vx, 0) + f * 190
			self.vy = math.min(self.vy, -90)
		end
	elseif k == "cross" then
		self.combo, self.comboT = 0, 0
		self.vx += f * 220
		mv.dy = -0.05
	elseif k == "upper" then
		mv.dx, mv.dy = f * 0.35, -1
		if self.grounded then
			self.vy = -430
			self.grounded, self.ground = false, nil
		elseif self.airMoves < 3 then
			self.airMoves += 1
			self.vy = math.min(self.vy, -330)
		end
	elseif k == "sweep" then
		mv.dy = 0.45
		self.vx *= 0.3
	elseif k == "kick" then
		mv.dy = -0.22
		if self.grounded then
			self.vx = self.vx * 0.3 + f * 90
		end
		-- follow-up: leap into a rising kick at someone I just uppercut
		local tg = nil
		for _, q in G.players do
			if
				q ~= self
				and q.alive
				and q.hitBy
				and q.hitBy.by == self
				and q.hitBy.k == "upper"
				and G.t - q.hitBy.t < 1
				and not q.grounded
				and math.abs(q.x - self.x) < 170
				and self.y - q.y < 260
			then
				tg = q
				break
			end
		end
		if tg then
			local f2 = sgn(tg.x - self.x)
			if f2 == 0 then
				f2 = f
			end
			self.face = f2
			local ty = tg.y - tg.h * 0.5 - (self.y - 22)
			mv.dx = f2 * math.max(0.4, math.abs(tg.x - self.x) / 120)
			mv.dy = clamp(ty / 60, -1.6, -0.2)
			self.vy = math.min(self.vy, -clamp(math.sqrt(math.max(0, -ty) * 2 * 1400), 300, 760))
			self.vx = f2 * math.min(420, math.abs(tg.x - self.x) * 3)
			self.grounded, self.ground = false, nil
			mv.sky = tg
		end
	elseif k == "fly" then
		mv.dy = 0.12
		self.vx = f * math.max(math.abs(self.vx), 660)
		self.vy = math.min(self.vy, -170)
	elseif k == "dive" then
		mv.dx, mv.dy = f * 0.55, 1
		self.vy = 1000
		self.vx = f * 280
	elseif k == "wallkick" then
		local wd = self.ledge and self.ledge.d or self.cling
		if wd == 0 then
			wd = -f
		end
		self.ledge = nil
		self.cling = 0
		self.ledgeCd = 0.3
		self.face = -wd
		mv.dx, mv.dy = -wd, -0.1
		self.vx = -wd * 680
		self.vy = -430
		self.flipT = 0.42
		self.flipDir = -wd
	elseif k == "hay" then
		mv.mult = 1 + self.chg * 0.6
		self.vx += f * (240 + self.chg * 320)
		self.chg, self.hold = 0, 0
	end
	local n = hypot(mv.dx, mv.dy)
	mv.dx /= n
	mv.dy /= n
	self.mv = mv
	self.cool = d.cool
	self.punchT = d.dur
	ev("snd", "whoosh", self.x, self.y)
	ev("swipe", self.idx, k, mv.dx, mv.dy)
end

function Player:mvStep(dt)
	local mv = self.mv
	if not mv then
		self.punchT = 0
		return
	end
	local d = mv.d
	mv.t += dt
	self.punchT = math.max(0, d.dur - mv.t)
	if mv.k == "dive" then
		if not self.grounded then
			self.vy = math.max(self.vy, 900)
		elseif mv.t > 0.02 then
			ev("dust", self.x, self.y, 12)
			ev("ring", self.x, self.y - 4, 70, "#ffffff")
			ev("shake", 6)
			ev("snd", "land", self.x, self.y)
			if not G.isClient then
				for _, p in G.players do
					if p ~= self and p.alive and not mv.hit[p] and math.abs(p.x - self.x) < 80 and math.abs(p.y - self.y) < 40 then
						mv.hit[p] = true
						local s = sgn(p.x - self.x)
						p:hurt(6, (s ~= 0 and s or 1) * 380, -320, self, "Shockwave", { melee = true, fx = self.x, attacker = self })
					end
				end
			end
			self.mv = nil
			self.cool = 0.25
			return
		end
	end
	if mv.k == "fly" and self.grounded and mv.t > 0.05 then
		self.mv = nil
		return
	end
	if mv.t >= d.a0 and mv.t <= d.a1 and not G.isClient then
		self:mvHit()
	end
	if self.mv and mv.t >= d.dur then
		self.mv = nil
	end
end

-- Where a victim was when the attacker threw the hit. A player sees everyone else a moment in the past
-- (network trip + smoothing), so the server also checks the spot they were really aiming at.
-- p.lag is measured by the server, never sent by the player, and is capped (Game.MAX_LAG).
function Player:seenAt(p)
	local lag, tr = self.lag or 0, p.trail
	if lag <= 0.02 or not tr then
		return p.x, p.y
	end
	local want = G.t - lag
	for i = #tr, 1, -1 do
		if tr[i][3] <= want then
			return tr[i][1], tr[i][2]
		end
	end
	return p.x, p.y
end

function Player:mvHit()
	local mv = self.mv
	local d = mv.d
	local base = d.limb == "h" and self.y - 54 or self.y - 22
	local hx, hy = self.x + mv.dx * d.reach, base + mv.dy * d.reach
	for _, p in G.players do
		if p ~= self and p.alive and not mv.hit[p] then
			local cx, cy = clamp(hx, p.x - p.w / 2, p.x + p.w / 2), clamp(hy, p.y - p.h, p.y)
			local hit = hypot(hx - cx, hy - cy) <= d.r
			if not hit then
				local ox, oy = self:seenAt(p)
				cx, cy = clamp(hx, ox - p.w / 2, ox + p.w / 2), clamp(hy, oy - p.h, oy)
				hit = hypot(hx - cx, hy - cy) <= d.r
			end
			if hit then
				mv.hit[p] = true
				self:landHit(p, hx, hy)
				if not self.mv then
					return
				end
			end
		end
	end
	local BB = G.boss
	if BB and BB.alive and not mv.hit[BB] and hypot(hx - BB.x, hy - BB.y) < BB.r + d.r then
		mv.hit[BB] = true
		if F.hurtBoss then
			F.hurtBoss(d.dmg * mv.mult, self)
		end
		ev("spark", hx, hy, math.atan2(hy - BB.y, hx - BB.x), 0.8, 8, "#ffd0dc")
		ev("snd", "punch", hx, hy)
	end
	for _, pr in G.props do
		if pr.alive and not mv.hit[pr] and math.abs(pr.x - hx) < pr.w / 2 + d.r * 0.6 and math.abs(pr.y - pr.h / 2 - hy) < pr.h / 2 + d.r * 0.6 then
			mv.hit[pr] = true
			World.propWake(pr)
			pr.vx += mv.dx * d.kx * 0.6 * mv.mult
			pr.vy += math.min(-150, d.ky * 0.4)
			pr.vr = (pr.vr or 0) + mv.dx * 3
			pr.hp -= d.dmg * 0.7 * mv.mult
			if pr.hp <= 0 then
				World.breakProp(pr, self)
			end
			ev("snd", "punch", hx, hy)
		end
	end
end

-- how long both fighters freeze when this move lands (drawing only: the fight itself never pauses)
function Player.holdFor(mv)
	if mv.k == "hay" then
		return 0.09 + 0.04 * clamp((mv.mult - 1) / 0.6, 0, 1)
	end
	local heavy = mv.d.heavy or mv.k == "upper" or mv.k == "fly" or mv.k == "kick" or mv.k == "dive" or mv.k == "wallkick"
	return heavy and 0.085 or 0.045
end

function Player:landHit(p, hx, hy)
	local mv = self.mv
	local d, m = mv.d, mv.mult
	local s = mv.k == "upper" and self.face or (mv.dx >= 0 and 1 or -1)
	if (d.heavy or d.trip or mv.k == "hay") and p.blocking then
		p.blocking = false
		p.guard = 0
		p.guardBroken = 0.9
		ev("pop", p.x, p.y - 100, "GUARD BREAK", "#ffffff")
		ev("snd", "shatter", p.x, p.y)
	end
	local air = not p.grounded
	local kx, ky = s * d.kx * m, d.ky * m
	if mv.k == "dive" then
		ky = p.grounded and -520 or 760
	end
	if air and ky < 0 and mv.k ~= "upper" then
		ky -= 120
	end
	local prev = (p.hitBy and p.hitBy.by == self and G.t - p.hitBy.t < 1) and p.hitBy.k or nil
	local dmg, combo = d.dmg * m, nil
	if mv.k == "upper" and prev == "kick" then
		combo = "LAUNCHER"
		ky *= 1.4
		kx *= 0.6
		dmg += 8
	elseif mv.k == "kick" and prev == "upper" and air then
		combo = "SKY KICK"
		kx *= 2
		ky = -280
		dmg += 10
	end
	p.hitBy = { by = self, k = mv.k, t = G.t }
	local hp0 = p.hp
	p:hurt(dmg, kx, ky, self, combo and ("Combo " .. d.name) or d.name, { melee = true, fx = self.x, attacker = self, hx = hx, hy = hy })
	local landed = p.hp < hp0 or not p.alive
	if d.down and landed and p.alive then
		p.limp = math.max(p.limp, d.down)
		p.muscle = 0.08
		p.blocking = false
		ev("dust", p.x, p.y, 6)
	end
	if combo and landed then
		ev("pop", p.x, p.y - 110, "COMBO · " .. combo, "#ffd23a")
		ev("snd", "boom", hx, hy)
		ev("shake", 10)
		if F.onCombo then
			F.onCombo(self, combo)
		end
		if p.alive then
			p.limp = math.max(p.limp, 0.55)
			p.muscle = 0.05
		end
	end
	if d.trip and p.alive then
		p.limp = math.max(p.limp, d.trip)
		p.muscle = 0.1
	end
	if mv.k == "dive" then
		self.vy = -560
		self.mv = nil
		self.cool = 0.2
	elseif mv.k == "fly" or mv.k == "wallkick" then
		self.vx *= -0.25
		self.vy = -260
	end
	local heavy = d.heavy or mv.k == "hay" or mv.k == "upper" or mv.k == "fly" or mv.k == "kick"
	ev("punch", hx, hy, math.atan2(ky, kx), heavy and 1 or 0, self.idx, p.idx)
	if landed then
		ev("hold", self.idx, p.idx, combo and 0.13 or Player.holdFor(mv))
	end
	ev("shake", heavy and 8 or 4)
end

---------------------------------------------------------------- melee weapons
function Player:swing()
	local w = self.weapon
	self.swingT = w.swing
	self.swingDur = w.swing
	self.swingHits = {}
	self.cool = w.rate
	ev("snd", "slash", self.x, self.y)
	self.vx += self.face * (w.thrust and 260 or 120)
end

function Player:bladeAngle()
	local w, f = self.weapon, self.face
	if self.swingT > 0 and not w.thrust then
		local pr = 1 - self.swingT / self.swingDur
		return self.aim + f * lerp(-1.95, 1.25, easeOut(pr))
	end
	if w.thrust then
		return self.aim
	end
	return self.aim + f * -1.15
end

function Player:bladeSeg()
	local w, a, s = self.weapon, self:bladeAngle(), self.T[2]
	local ext = 0
	if w.thrust and self.swingT > 0 then
		ext = math.sin((1 - self.swingT / self.swingDur) * PI) * 38
	end
	local hx, hy = s.x + math.cos(a) * (15 + ext), s.y + 3 + math.sin(a) * (15 + ext)
	return hx, hy, hx + math.cos(a) * w.len, hy + math.sin(a) * w.len, a
end

function Player:swingCheck()
	local w = self.weapon
	if not w or G.isClient then
		return
	end
	local pr = 1 - self.swingT / self.swingDur
	if pr < 0.12 or pr > 0.9 then
		return
	end
	local hx, hy, tx, ty, ba = self:bladeSeg()
	for _, p in G.players do
		if p ~= self and p.alive and not self.swingHits[p] then
			local hit = segRect(hx, hy, tx, ty, p.x - p.w / 2 - 6, p.y - p.h - 6, p.w + 12, p.h + 6)
			if not hit then
				local ox, oy = self:seenAt(p)
				hit = segRect(hx, hy, tx, ty, ox - p.w / 2 - 6, oy - p.h - 6, p.w + 12, p.h + 6)
			end
			if hit then
				self.swingHits[p] = true
				local kx, ky = math.cos(self.aim) * w.kb, math.sin(self.aim) * w.kb * 0.5 - w.kb * 0.35
				p:hurt(
					w.dmg,
					kx,
					ky,
					self,
					w.name,
					{ melee = true, blade = true, fx = self.x, attacker = self, hx = (hx + tx) / 2, hy = (hy + ty) / 2, ang = ba + self.face * PI / 2 }
				)
				ev("snd", "punch", p.x, p.y)
				ev("hold", self.idx, p.idx, w.dmg >= 40 and 0.1 or 0.07)
				ev("shake", w.shake or 5)
				if w.glow then
					ev("spark", (hx + tx) / 2, (hy + ty) / 2, self.aim, 1, 10, w.glow)
				end
			end
		end
	end
	if w.deflect then
		for _, q in G.projs do
			if q.owner ~= self and not (q.type == "hole" and q.active) and ptSegDist(q.x, q.y, hx, hy, tx, ty) < 24 then
				F.reflectProj(q, self)
			end
		end
	end
	local BB = G.boss
	if BB and BB.alive and not self.swingHits[BB] and segCircle(hx, hy, tx, ty, BB.x, BB.y, BB.r + 6) then
		self.swingHits[BB] = true
		if F.hurtBoss then
			F.hurtBoss(w.dmg, self)
		end
		ev("spark", tx, ty, math.atan2(ty - BB.y, tx - BB.x), 0.8, 10, "#ffd0dc")
		ev("snd", "clang", tx, ty)
	end
	for _, pr2 in G.props do
		if pr2.alive and not self.swingHits[pr2] and segRect(hx, hy, tx, ty, pr2.x - pr2.w / 2, pr2.y - pr2.h, pr2.w, pr2.h) then
			self.swingHits[pr2] = true
			World.propWake(pr2)
			pr2.vx += self.face * 600
			pr2.vy -= 250
			pr2.hp -= w.dmg * 0.6
			if pr2.hp <= 0 then
				World.breakProp(pr2, self)
			end
		end
	end
	for _, s in G.map.plats do
		if s.hp > 0 and s.alive and not self.swingHits[s] and segRect(hx, hy, tx, ty, s.x, s.y, s.w, s.h) then
			self.swingHits[s] = true
			World.hitObj(s, false, w.dmg, 0, 0, 0, 0, self)
		end
	end
end

function Player:reflects()
	return (self.blocking and self.blockT < 0.2) or (self.weapon and self.weapon.deflect and self.swingT > 0)
end

function Player:throwWeapon()
	local w = self.weapon
	if not w then
		return
	end
	local gx, gy = self:gripPos()
	local a = self.aim
	table.insert(
		G.items,
		World.makeItem(
			"gun",
			gx,
			gy,
			w,
			self.ammo,
			{ vx = math.cos(a) * 1350 + self.vx * 0.3, vy = math.sin(a) * 1350 - 220, vr = self.face * 22, thrown = true, owner = self }
		)
	)
	self.weapon, self.ammo, self.cool, self.throwT, self.charge, self.spin = nil, 0, 0.18, 0.2, 0, 0
	ev("snd", "whoosh", self.x, self.y)
	if not self.grounded then
		self.wepJump = 0.35
	end
end

function Player:give(def, ammo)
	self.weapon = def
	self.ammo = ammo or def.ammo
	self.cool, self.charge, self.spin, self.burstLeft, self.wepPop = 0.12, 0, 0, 0, 1.4
	ev("snd", "pickup", self.x, self.y)
	ev("ring", self.x, self.y - 40, 40, self.colorHex)
end

---------------------------------------------------------------- damage
function Player:hurt(dmg, kx, ky, src, wname, o)
	o = o or {}
	if G.isClient or not self.alive or self.spawnInv > 0 then
		return
	end
	if G.mode == "boss" and src and src.isPlayer and src ~= self then
		return -- co-op: no friendly fire against the Warden
	end
	if G.mode == "tag" then
		if src and src.isPlayer and src ~= self then
			if F.tagPass then
				F.tagPass(src, self)
			end
			dmg = 0
		elseif dmg < 300 then
			dmg = 0
		end
	end
	-- bots hit real players softer, by bot level (hazards and instant kills are unchanged)
	if src and src.cpu and not self.cpu and dmg < 300 then
		local L = AI_LV[math.clamp(math.floor(G.settings.cpu or 0), 0, 3) + 1]
		dmg *= L.dmg or 1
	end
	if self.blocking then
		local fx = o.fx or (self.x + self.face)
		local front = sgn(fx - self.x) == self.face or math.abs(fx - self.x) < 8
		if front then
			local parry = self.blockT < 0.2
			if o.melee then
				local at = o.attacker
				if parry and at then
					at.stun = 0.8
					at.vx = -at.face * 600
					at.vy = -250
					at.kb = (at.kb or 0) + 1
					at.swingT = 0
					ev("parry", self.x + self.face * 20, self.y - 50, self.face)
					ev("pop", self.x, self.y - 100, "PARRY!", "#ffffff")
					ev("hold", at.idx, self.idx, 0.12)
					self.guard = math.min(1, self.guard + 0.4)
				else
					ev("snd", "clang", self.x, self.y)
					self.guard -= dmg / 110
					self.vx += kx * 0.35
				end
				ev("spark", self.x + self.face * 18, self.y - 50, self.face > 0 and 0 or PI, 1.2, 12, "#ffffff")
				return
			end
			if o.explosion then
				dmg *= 0.6
				kx *= 0.7
				ky *= 0.7
				self.guard -= 0.25
			else
				dmg *= 0.28
				kx *= 0.35
				ky *= 0.35
				self.guard -= 0.07
				ev("snd", "clang", self.x, self.y)
				ev("spark", self.x + self.face * 18, self.y - 48, self.face > 0 and 0 or PI, 1, 5, "#ffffff")
			end
		end
	end
	-- the round-deciding hit is held back while the kill cam rides it in
	if F.kcWants and F.kcWants(self, src, dmg, o) then
		local kx0, ky0, wn = kx, ky, wname
		F.kcStart(self, src, o, function()
			local o2 = table.clone(o)
			o2.kc = true
			self:hurt(dmg, kx0, ky0, src, wn, o2)
		end)
		return
	end
	if self.frozen > 0 then
		dmg *= 1.5
		if dmg >= 18 then
			self.frozen = 0
			ev("snd", "shatter", self.x, self.y)
			ev("debris", self.x, self.y - 40, 18, "#bff4ff")
		end
	end
	self.hp -= dmg
	self.vx += kx
	self.vy += ky
	if kx ~= 0 or ky ~= 0 then
		self.kb = (self.kb or 0) + 1
	end
	-- the client draws blood, wounds and stains in this fighter's own colour
	if dmg >= 0.5 and not o.noBlood then
		local hx = o.hx or (o.fx and lerp(self.x, o.fx, 0.25)) or self.x
		local hy = o.hy or (self.y - 46)
		local kind = o.burn and 3 or o.explosion and 4 or o.blade and 2 or o.melee and 1 or 0
		ev("hit", self.idx, math.floor(dmg + 0.5), kx, ky, hx, hy, kind, o.ang or 0)
	end
	local kmag = hypot(kx, ky)
	if kmag > 250 then
		self.ledge = nil
		self.cling = 0
		self.ledgeCd = 0.5
		if self.mv and self.mv.k ~= "hay" then
			self.mv = nil
		end
		self.chg, self.hold = 0, 0
	end
	self.muscle = math.min(self.muscle, clamp(1 - kmag / 600, 0.05, 0.45))
	if kmag > 470 and self.hp > 0 then
		self.limp = math.max(self.limp, clamp(kmag / 1500, 0.35, 1.25))
		self.blocking = false
	end
	if ky < -150 then
		self.grounded, self.ground = false, nil
	end
	self.hitT = 0.14
	self.hitDir = sgn(kx)
	if src and src ~= self then
		self.lastHit = src
		self.lastHitT = G.t
		self.lastW = wname or ""
		src.stats.dmg += math.min(dmg, self.hp + dmg)
	end
	local im = math.min(3, (math.abs(kx) + math.abs(ky)) / 400)
	for i = 1, 11 do
		local o2 = self.off[i]
		local k = i == 1 and 1.4 or (i < 4 and 1 or 0.8)
		o2.vx += kx * 0.45 * k * rand(0.6, 1.2) * math.min(1, im + 0.3)
		o2.vy += ky * 0.45 * k * rand(0.6, 1.2)
	end
	ev("shake", math.min(9, dmg / 9))
	if self.hp > 0 and src and src ~= self and src.isPlayer and (dmg >= 45 or kmag >= 1050) then
		ev("impact", self.idx, 0)
	end
	if self.hp <= 0 then
		self:die(kx, ky, src, wname, o)
	end
end

-- which bone (Core.BONES index) is closest to a point
function Player:boneAt(x, y)
	local best, bi = 1e9, 1
	for i, bn in Core.BONES do
		local A, B = self.joints[bn[1] + 1], self.joints[bn[2] + 1]
		local d = ptSegDist(x, y, A.x, A.y, B.x, B.y)
		if i == 1 then
			d = math.min(d, hypot(x - A.x, y - A.y) - 10) -- the head is a ball
		end
		if d < best then
			best, bi = d, i
		end
	end
	return bi
end

function Player:die(kx, ky, src, wname, o)
	o = o or {}
	if G.isClient or not self.alive then
		return
	end
	self.alive = false
	self.hp = 0
	self.deathT = G.t
	self.blocking = false
	self.beamSegs = nil
	local killer = (src and src ~= self) and src or ((self.lastHit and G.t - self.lastHitT < 5) and self.lastHit or nil)
	if killer == self then
		killer = nil
	end
	if killer then
		killer.stats.kills += 1
	end
	self.stats.deaths += 1
	local how = (wname and wname ~= "") and wname or (o.fell and "Gravity" or "")
	if o.fell and killer then
		how = "Knocked off"
	end
	table.insert(G.feed, 1, { k = killer, v = self, w = how, t = 5 })
	if #G.feed > 5 then
		table.remove(G.feed)
	end
	if self.weapon and (self.ammo > 0 or self.weapon.kind == "melee") then
		local gx, gy = self:gripPos()
		table.insert(G.items, World.makeItem("gun", gx, gy, self.weapon, self.ammo, { vx = self.vx * 0.5 + rand(-200, 200), vy = -400, vr = rand(-15, 15) }))
	end
	self.weapon = nil
	local flags = (o.fell and 1 or 0) + (o.burn and 2 or 0) + (self.frozen > 0 and 4 or 0) + (o.explosion and 8 or 0) + (o.blade and 16 or 0)
	-- what comes off: the part a bullet or blow hit, or everything for a blast (like the web version).
	-- 0 = stays whole, 1..10 = that bone's part (2 = both legs at the hip), 11 = blown apart, -1 = finisher follows
	local plan = F.cinePlan and F.cinePlan(self, killer, o)
	local cut = 0
	if plan then
		cut = -1
	elseif not o.fell then
		if (o.bullet or o.melee) and not o.explosion then
			cut = o.hx and self:boneAt(o.hx, o.hy) or Core.pick({ 1, 3, 4, 5, 6, 7, 8, 9, 10 })
		elseif not o.burn and self.frozen <= 0 then
			cut = 11
		end
	end
	ev("die", self.idx, kx or 0, ky or 0, flags, killer and killer.idx or 0, how, self.vx, self.vy, cut)
	if plan then
		F.cineBegin(plan)
	end
	if F.onDeath then
		F.onDeath(self, killer, how, o)
	end
end

---------------------------------------------------------------- pose (procedural animation)
local tmp = {}
local function P2(x, y)
	return { x = x, y = y }
end

function Player:computePose(dt)
	local T, f, x, y = self.T, self.face, self.x, self.y
	local sp = math.min(1.3, math.abs(self.vx) / 400)
	local t = G.t
	local inp = self.inp or {}
	local crouch = ((b(inp.down) and self.grounded) and 9 or 0) + self.landSquash * 12 + (self.blocking and 5 or 0)
	local px, py, lean = x, y - 37 + crouch, clamp(self.vx / 400, -1.2, 1.2) * 7
	if self.grounded then
		if sp > 0.08 then
			self.phase += math.abs(self.vx) * dt * 0.025
			py -= math.abs(math.sin(self.phase)) * 4.5 * math.min(1, sp) - 2.2 * math.min(1, sp)
			lean = clamp(self.vx / 400, -1.3, 1.3) * 9
		else
			py += math.sin(t * 2.6 + self.idx * 2) * 1.1
			lean += math.sin(t * 0.9 + self.idx) * 1.2
		end
	else
		local u = clamp(self.vy / 900, -1, 1.2)
		py = y - 39 + (u < 0 and u * 3 or 0)
		lean = clamp(self.vx / 400, -1, 1) * 5 + (u > 0.6 and math.sin(t * 9 + self.idx) * 2 or 0)
	end
	if self.blocking then
		lean = f * 3
	end
	if self.frozen > 0 then
		lean = 0
	end
	local cx, cy = px + lean, py - 25
	T[3].x, T[3].y = px, py
	T[2].x, T[2].y = cx, cy
	local gun = self.weapon and self.weapon.kind ~= "melee"
	T[1].x = cx + lean * 0.3 + (gun and math.cos(self.aim) * 2 or 0)
	T[1].y = cy - 13 + (gun and math.sin(self.aim) * 2.5 or 0)
	if self.kick > 0 then
		T[1].x -= math.cos(self.aim) * self.kick * 3
		T[1].y -= self.kick * 1.5
	end
	local mvl = (self.mv and self.mv.d.limb == "f") and self.mv or nil
	for i = 0, 1 do
		local fx, fy
		if self.grounded then
			if sp > 0.08 then
				local ph, dv, k = self.phase + i * PI, sgn(self.vx), math.min(1, sp)
				local c, sn = math.cos(ph), math.sin(ph)
				fx = px + sn * (19 + 5 * k) * k * dv
				fy = y - math.max(0, c) * (10 + 8 * k) * k - ((c < 0 and sn < -0.3) and (-sn - 0.3) * 9 * k or 0)
			else
				fx = x + (i == 1 and 10 or -7) * f + (i == 1 and 0 or math.sin(t * 0.9 + self.idx) * 1.5)
				fy = y
			end
		else
			local tuck = clamp(-self.vy / 900, -0.6, 1)
			if self.vy > 520 then
				local pd = math.sin(t * 11 + i * PI) * 6
				fx = px + (i == 1 and 9 or -6) * f + self.vx * 0.01 + pd
				fy = y + 2 - (i == 1 and 4 or 0) - math.abs(pd) * 0.6
			else
				fx = px + (i == 1 and 13 or -9) * f + self.vx * 0.012
				fy = y - 3 - tuck * 15 - (i == 1 and 10 or 1)
			end
		end
		if self.ledge then
			fx = px - f * 4 + (i == 1 and 3 or -2)
			fy = py + 30 - (i == 1 and 6 or 0)
		elseif self.cling ~= 0 then
			fx = px + self.cling * (i == 1 and 14 or 10)
			fy = py + (i == 1 and 26 or 12)
		end
		if mvl and i == 1 then
			local e = math.sin(math.min(1, mvl.t / math.max(0.05, mvl.d.a1)) * PI * 0.5 + 0.2)
			local R = 34 * e + 6
			fx = px + mvl.dx * R
			fy = py + 2 + mvl.dy * R + (mvl.k == "sweep" and 18 or 0)
		elseif mvl and i == 0 then
			fx = px - mvl.dx * 10 - f * 2
			fy = py + (mvl.k == "sweep" and 10 or 24)
		end
		ik2(px, py, fx, fy, 19, 19, f, tmp)
		local k = 8 + i * 2
		T[k].x, T[k].y, T[k + 1].x, T[k + 1].y = tmp.kx, tmp.ky, tmp.fx, tmp.fy
	end
	-- arms
	local sx, sy, w = cx, cy + 3, self.weapon
	local bh, fh
	if self.frozen > 0 then
		bh, fh = P2(sx - f * 6, sy + 22), P2(sx + f * 8, sy + 21)
	elseif self.blocking then
		bh, fh = P2(sx + f * 13, sy + 7), P2(sx + f * 17, sy - 4)
	elseif w and w.kind == "melee" then
		local hx, hy, _, _, a = self:bladeSeg()
		fh = P2(hx, hy)
		if w.id == "hammer" or w.id == "spear" then
			bh = P2(hx + math.cos(a) * 9, hy + math.sin(a) * 9)
		else
			bh = P2(sx - f * 6 + math.sin(self.phase) * 8 * sp * f, sy + 20)
		end
	elseif w and w.kind ~= "throw" then
		local gx, gy = self:gripPos()
		local a = self.aim
		fh = P2(gx, gy)
		bh = w.len > 30 and P2(gx + math.cos(a) * 12, gy + math.sin(a) * 12) or P2(gx - math.cos(a) + math.sin(a) * 2, gy + 3)
	elseif self.ledge then
		local L = self.ledge
		local cx2 = L.d > 0 and L.s.x or L.s.x + L.s.w
		fh, bh = P2(cx2 + L.d * 3, L.s.y - 1), P2(cx2 + L.d, L.s.y + 1)
	elseif self.cling ~= 0 and not self.mv then
		fh, bh = P2(sx + self.cling * 16, sy - 18), P2(sx + self.cling * 15, sy + 2)
	elseif self.mv and self.mv.d.limb == "h" then
		local mv = self.mv
		local d = mv.d
		local e = mv.t < d.a0 and -0.25 * mv.t / math.max(0.01, d.a0) or math.sin(math.min(1, (mv.t - d.a0) / math.max(0.03, d.dur - d.a0)) * PI)
		local R = 6 + 30 * e * ((mv.k == "hay" or mv.k == "cross") and 1.15 or 1)
		local ph, gd = P2(sx + mv.dx * R, sy - 2 + mv.dy * R), P2(sx + f * 10, sy - 6)
		if self.punchHand == 1 then
			fh, bh = ph, gd
		else
			bh, fh = ph, gd
		end
	elseif self.chg > 0 then
		bh, fh = P2(sx - f * 16, sy + 4), P2(sx + f * 8, sy - 8)
	elseif self.mv then
		bh, fh = P2(sx - f * 15, sy - 4), P2(sx + f * 12, sy - 10)
	elseif self.throwT > 0 or (w and w.kind == "throw") then
		local a = self.aim
		fh = self.throwT > 0 and P2(sx + math.cos(a) * 24, sy + math.sin(a) * 24) or P2(sx - f * 12, sy + 8)
		bh = P2(sx - f * 6, sy + 20)
	elseif not self.grounded then
		if self.vy > 520 then
			local fl = math.sin(t * 13 + self.idx)
			bh, fh = P2(sx - f * 15 + fl * 4, sy - 14 + fl * 6), P2(sx + f * 15 - fl * 4, sy - 16 - fl * 6)
		else
			local u = clamp(-self.vy / 900, -1, 1)
			bh, fh = P2(sx - f * 14, sy + 6 - u * 14), P2(sx + f * 16, sy + 4 - u * 16)
		end
	elseif sp > 0.08 then
		local k, dv, sn = math.min(1, sp), sgn(self.vx), math.sin(self.phase)
		local s1 = sn * (13 + 5 * k) * k * dv
		bh, fh = P2(sx + s1, sy + 18 - math.max(0, sn) * 8 * k), P2(sx - s1, sy + 18 - math.max(0, -sn) * 8 * k)
	else
		local br = math.sin(t * 2.6 + self.idx * 2) * 1.4
		bh, fh = P2(sx - f * 5, sy + 22 + br), P2(sx + f * 7, sy + 21 + br)
	end
	ik2(sx, sy, bh.x, bh.y, 13, 13, -f, tmp)
	T[4].x, T[4].y, T[5].x, T[5].y = tmp.kx, tmp.ky, tmp.fx, tmp.fy
	ik2(sx, sy, fh.x, fh.y, 13, 13, -f, tmp)
	T[6].x, T[6].y, T[7].x, T[7].y = tmp.kx, tmp.ky, tmp.fx, tmp.fy
	if self.flipT > 0 and not self.grounded and self.limp <= 0 then
		self.flipT -= dt
		local a = (1 - math.max(0, self.flipT) / 0.42) * TAU * self.flipDir
		local c, sn, ox, oy = math.cos(a), math.sin(a), T[3].x, T[3].y - 12
		for i = 1, 11 do
			local dx, dy = T[i].x - ox, T[i].y - oy
			T[i].x, T[i].y = ox + dx * c - dy * sn, oy + dx * sn + dy * c
		end
	elseif self.grounded then
		self.flipT = 0
	end
	if self.noBody then
		for i = 1, 11 do
			self.joints[i].x, self.joints[i].y = T[i].x, T[i].y
		end
		return
	end
	self:bodyStep(dt)
end

---------------------------------------------------------------- active-ragdoll body
function Player:bodyStep(dt)
	local T, J = self.T, self.joints
	if not self.pts or dt <= 0 then
		if not self.pts then
			self.pts = {}
			for i = 1, 11 do
				self.pts[i] = { x = T[i].x, y = T[i].y, px = T[i].x, py = T[i].y }
			end
		end
		for i = 1, 11 do
			local p = self.pts[i]
			p.x, p.px, p.y, p.py = T[i].x, T[i].x, T[i].y, T[i].y
			J[i].x, J[i].y = T[i].x, T[i].y
		end
		self.lastBX, self.lastBY = self.x, self.y
		return
	end
	local P, lim, m = self.pts, self.limp > 0, G.map
	local n = math.max(1, math.floor(dt / STEP + 0.5))
	local h = dt / n
	local carry = lim and 0.1 or 0.6
	local cdx, cdy = (self.x - self.lastBX) * carry, (self.y - self.lastBY) * carry
	if math.abs(cdx) < 300 and math.abs(cdy) < 300 then
		for _, p in P do
			p.x += cdx
			p.px += cdx
			p.y += cdy
			p.py += cdy
		end
	else
		for i = 1, 11 do
			P[i].x, P[i].px, P[i].y, P[i].py = T[i].x, T[i].x, T[i].y, T[i].y
		end
	end
	self.lastBX, self.lastBY = self.x, self.y
	for i = 1, 11 do
		local o = self.off[i]
		if o.vx ~= 0 or o.vy ~= 0 then
			P[i].px -= o.vx * STEP * 1.5
			P[i].py -= o.vy * STEP * 1.5
			o.vx, o.vy = 0, 0
		end
	end
	if not lim and self.grounded and math.abs(self.vx) > 60 then
		local ph, k = self.phase or 0, math.min(1, math.abs(self.vx) / 400)
		P[1].px -= math.cos(ph * 2) * 0.55 * k
		P[1].py += math.abs(math.sin(ph)) * 0.35 * k
		P[5].py += math.sin(ph) * 0.3 * k
		P[7].py -= math.sin(ph) * 0.3 * k
		P[2].px -= sgn(self.vx) * 0.12 * k
	end
	local g = GRAV * (m and m.grav or 1) * h * h
	local hold = self.weapon and self.weapon.kind ~= "throw"
	local mus = lim and 0.035 or self.muscle
	for _ = 1, n do
		for i = 1, 11 do
			local p = P[i]
			local vx, vy = (p.x - p.px) * 0.988, (p.y - p.py) * 0.988
			p.px, p.py = p.x, p.y
			p.x += vx
			p.y += vy + g * (lim and 1 or 0.65)
			local k = BODYK[i] * mus
			if not lim then
				if hold and (i == 7 or (i == 5 and self.weapon.len > 30)) then
					k = 0.7
				end
				if i == 9 or i == 11 then
					k *= self.grounded and 1.5 or 0.7
				end
				if i == 3 then
					k = math.max(k, 0.4)
				end
			end
			p.x += (T[i].x - p.x) * k
			p.y += (T[i].y - p.y) * k
		end
		for _ = 1, 3 do
			for _, c in BODYC do
				local A, B = P[c[1]], P[c[2]]
				local dx, dy = B.x - A.x, B.y - A.y
				local d = hypot(dx, dy)
				if d < 0.001 then
					d = 0.001
				end
				local q = (d - c[3]) / d * 0.5 * c[4]
				A.x += dx * q
				A.y += dy * q
				B.x -= dx * q
				B.y -= dy * q
			end
		end
		if m then
			for _, p in P do
				World.collidePt(p)
			end
			if lim then
				World.collideBones(P, Core.BONES, World.nearPlats(P))
			end
		end
	end
	if lim then
		self.vx += (P[3].x - self.x) * 6 * dt
	end
	for i = 1, 11 do
		J[i].x, J[i].y = P[i].x, P[i].y
	end
end

return Player

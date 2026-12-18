--!nocheck
-- Verlet corpses. They run on each client from the moment of death (no body chunks: bodies stay whole).
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)

local G = Core.G
local GRAV, STEP, BONES = Core.GRAV, Core.STEP, Core.BONES
local rand, hypot = Core.rand, Core.hypot

local Ragdoll = {}
Ragdoll.__index = Ragdoll

-- knees bend forward and elbows backward: {upper joint, middle joint, end joint, side}
local HINGES = { { 3, 8, 9, 1 }, { 3, 10, 11, 1 }, { 2, 4, 5, -1 }, { 2, 6, 7, -1 } }
local SOFT = { { 3, 9, 31 }, { 3, 11, 31 }, { 2, 5, 19 }, { 2, 7, 19 }, { 1, 8, 34 }, { 1, 10, 34 } }

function Ragdoll.new(p, kx, ky, flags)
	local self = setmetatable({}, Ragdoll)
	self.pl = p
	self.col = p.color
	self.colorHex = p.colorHex
	self.hat = p.hat
	self.burnt = bit32.band(flags or 0, 2) ~= 0
	self.frozen = bit32.band(flags or 0, 4) ~= 0
	self.t = 0
	self.face = p.face
	local vx, vy = (p.vx + kx * 0.6) * STEP, (p.vy + ky * 0.6) * STEP
	self.pts = {}
	for i = 1, 11 do
		local j = p.joints[i]
		local r = rand(0.75, 1.3) * (i == 1 and 1.3 or 1)
		local bp = p.pts and p.pts[i]
		local bvx, bvy = bp and (bp.x - bp.px) * 0.5 or 0, bp and (bp.y - bp.py) * 0.5 or 0
		self.pts[i] = { x = j.x, y = j.y, px = j.x - vx * r - bvx + rand(-0.4, 0.4), py = j.y - vy * r - bvy + rand(-0.4, 0.4) }
	end
	self.cons = {}
	for _, bn in BONES do
		local a, c = bn[1] + 1, bn[2] + 1
		table.insert(self.cons, { a, c, hypot(self.pts[a].x - self.pts[c].x, self.pts[a].y - self.pts[c].y) })
	end
	table.insert(self.cons, { 1, 3, hypot(self.pts[1].x - self.pts[3].x, self.pts[1].y - self.pts[3].y) })
	-- which way each hinge bends, taken from the pose at the moment of death
	self.hinge = {}
	for i, h in HINGES do
		local A, B, C = self.pts[h[1]], self.pts[h[2]], self.pts[h[3]]
		local cr = (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x)
		self.hinge[i] = cr >= 0 and 1 or -1
	end
	self.twitch = rand(0.5, 0.9)
	self.impactCd = 0
	return self
end

function Ragdoll:impulse(x, y, R, s)
	if hypot(self.pts[3].x - x, self.pts[3].y - y) < R + 60 then
		self.asleep = false
		self.sleepT = 0
	end
	for _, p in self.pts do
		local dx, dy = p.x - x, p.y - y
		local d = hypot(dx, dy)
		if d < R then
			local f = (1 - d / R) * s
			d = math.max(d, 1)
			p.px -= dx / d * f
			p.py -= dy / d * f + f * 0.4
		end
	end
	self.asleep = false
end

-- a bullet or blade hitting a corpse shoves the nearest point
function Ragdoll:shove(x, y, vx, vy, r)
	local best, bd = nil, r or 30
	for _, p in self.pts do
		local d = hypot(p.x - x, p.y - y)
		if d < bd then
			best, bd = p, d
		end
	end
	if best then
		best.px -= vx * STEP
		best.py -= vy * STEP
		self.asleep = false
		self.sleepT = 0
		return best
	end
	return nil
end

local function disturbed(s)
	if s.prop then
		return not s.prop.alive
	end
	return not s.alive or (s.dx or 0) ~= 0 or (s.dy or 0) ~= 0 or s.falling or (s.crT or 0) > 0 or s.hot == 2
end

function Ragdoll:update(dt)
	self.t += dt
	if self.asleep then
		local wake = false
		for _, s in self.under or {} do
			if disturbed(s) then
				wake = true
				break
			end
		end
		if not wake then
			return
		end
		self.asleep = false
		self.sleepT = 0
	end
	local g = GRAV * G.map.grav * dt * dt
	-- the last few nerve twitches right after death
	if self.twitch > 0 and not self.frozen then
		self.twitch -= dt
		if math.random() < dt * 14 then
			local q = self.pts[math.random(4, 11)]
			local k = self.twitch * 2.2
			q.px += rand(-k, k)
			q.py += rand(-k, k * 0.5)
		end
	end
	self.impactCd -= dt
	local fastest, fx, fy = 0, 0, 0
	for _, p in self.pts do
		local v = p.y - p.py
		if v > fastest then
			fastest, fx, fy = v, p.x, p.y
		end
	end
	for _, p in self.pts do
		local vx, vy = (p.x - p.px) * 0.996, (p.y - p.py) * 0.996
		p.px, p.py = p.x, p.y
		p.x += vx
		p.y += vy + g
	end
	local near = World.nearPlats(self.pts)
	for _ = 1, 4 do
		for _, c in self.cons do
			local A, B = self.pts[c[1]], self.pts[c[2]]
			local dx, dy = B.x - A.x, B.y - A.y
			local d = math.max(hypot(dx, dy), 0.001)
			local k = (d - c[3]) / d * 0.5
			A.x += dx * k
			A.y += dy * k
			B.x -= dx * k
			B.y -= dy * k
		end
		for _, c in SOFT do
			local A, B = self.pts[c[1]], self.pts[c[2]]
			local dx, dy = B.x - A.x, B.y - A.y
			local d = math.max(hypot(dx, dy), 0.001)
			if d < c[3] then
				local k = (d - c[3]) / d * 0.25
				A.x += dx * k
				A.y += dy * k
				B.x -= dx * k
				B.y -= dy * k
			end
		end
		for _, p in self.pts do
			World.collidePt(p)
		end
		World.collideBones(self.pts, BONES, near)
		-- hinge limits: a joint folded the wrong way is pushed back across the line
		for i, h in HINGES do
			local A, B, C = self.pts[h[1]], self.pts[h[2]], self.pts[h[3]]
			local cr = (B.x - A.x) * (C.y - B.y) - (B.y - A.y) * (C.x - B.x)
			if cr * self.hinge[i] < -20 then
				local mx, my = (A.x + C.x) / 2, (A.y + C.y) / 2
				B.x += (mx - B.x) * 0.6
				B.y += (my - B.y) * 0.6
			end
		end
	end
	-- ground friction: bodies lying down slide to a stop instead of skating
	for _, p in self.pts do
		local s = World.solidAt(p.x, p.y + 2.5, true)
		if s then
			p.px = p.px + (p.x - p.px) * 0.18
		end
	end
	-- a heavy landing: thud, dust (and a little blood) on the client
	if fastest > 7 and self.impactCd <= 0 then
		local now = 0
		for _, p in self.pts do
			now = math.max(now, p.y - p.py)
		end
		if now < fastest * 0.35 then
			self.impactCd = 0.25
			if self.onImpact then
				self.onImpact(fx, fy, fastest / math.max(dt, 1e-3))
			end
		end
	end
	local sp = 0
	for _, p in self.pts do
		sp += math.abs(p.x - p.px) + math.abs(p.y - p.py)
	end
	local touch = {}
	for _, s in near do
		for _, p in self.pts do
			if p.x >= s.x - 2 and p.x <= s.x + s.w + 2 and math.abs(p.y - s.y) < 2.5 then
				table.insert(touch, s)
				break
			end
		end
	end
	if sp < 1.6 and #touch > 0 and self.t > 0.6 then
		self.sleepT = (self.sleepT or 0) + dt
		if self.sleepT > 0.3 then
			self.asleep = true
			self.under = touch
			for _, p in self.pts do
				p.px, p.py = p.x, p.y
			end
		end
	else
		self.sleepT = 0
	end
	if self.pts[3].y > G.map.killY + 400 then
		self.gone = true
	end
end

return Ragdoll

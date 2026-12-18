--!nocheck
-- Verlet corpses. They run on each client from the moment of death. A kill can take a part off (sever):
-- the cut joint is split in two, so the loose part flies on its own with a bloody stump at each end.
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
		for _, c in (self.cut and {} or SOFT) do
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
		World.collideBones(self.pts, self.bonesC or BONES, near)
		-- hinge limits: a joint folded the wrong way is pushed back across the line
		for i, h in (self.cut and {} or HINGES) do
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
	if self.pts[3].y > G.map.killY + 400 and (not self.cut or self.pts[1].y > G.map.killY + 400) then
		self.gone = true
	end
end

---------------------------------------------------------------- taking parts off
-- each cut: the bones whose end at `joint` comes loose ({bone, joint}); bone indexes are Core.BONES (1-based),
-- joints are ragdoll points (1 head, 2 neck, 3 hip, 4/5 far elbow/hand, 6/7 near, 8/9 far knee/foot, 10/11 near)
local CUTS = {
	{ { 1, 2 } }, -- head
	{ { 7, 3 }, { 9, 3 } }, -- both legs at the hip
	{ { 3, 2 } }, -- far arm at the shoulder
	{ { 4, 4 } }, -- far forearm
	{ { 5, 2 } }, -- near arm
	{ { 6, 6 } }, -- near forearm
	{ { 7, 3 } }, -- far leg
	{ { 8, 8 } }, -- far shin
	{ { 9, 3 } }, -- near leg
	{ { 10, 10 } }, -- near shin
}
Ragdoll.CUTS = CUTS

local function copyPt(q)
	return { x = q.x, y = q.y, px = q.px, py = q.py }
end

-- rebuild constraints from the segments (a brace only holds where both ends still hang together)
function Ragdoll:rebuild()
	local n = #self.pts
	local par = {}
	for i = 1, n do
		par[i] = i
	end
	local function find(i)
		while par[i] ~= i do
			par[i] = par[par[i]]
			i = par[i]
		end
		return i
	end
	self.cons, self.bonesC = {}, {}
	for _, sg in self.segs do
		local A, B = self.pts[sg[1]], self.pts[sg[2]]
		table.insert(self.cons, { sg[1], sg[2], math.max(3, hypot(A.x - B.x, A.y - B.y)) })
		table.insert(self.bonesC, { sg[1] - 1, sg[2] - 1 })
		par[find(sg[1])] = find(sg[2])
	end
	if find(1) == find(3) then
		table.insert(self.cons, { 1, 3, hypot(self.pts[1].x - self.pts[3].x, self.pts[1].y - self.pts[3].y) })
	end
	self.find = find
end

-- take a part off. cut: 1..10 (see CUTS), 11 = blown apart, "waist" = halved, "split" = cleaved front and back.
-- kx, ky: the blow, so the loose part flies with it
function Ragdoll:sever(cut, kx, ky)
	if not self.segs then
		self.segs = {}
		for i, bn in BONES do
			self.segs[i] = { bn[1] + 1, bn[2] + 1, i }
		end
	end
	self.cut = cut
	self.torn = self.torn or {}
	self.extra = self.extra or {}
	local P = self.pts
	local loose = {}
	local function split(bone, joint)
		local sg = self.segs[bone]
		local q = copyPt(P[joint])
		table.insert(P, q)
		local ni = #P
		if sg[1] == joint then
			sg[1] = ni
		else
			sg[2] = ni
		end
		table.insert(self.torn, joint)
		table.insert(self.torn, ni)
		return ni
	end
	if type(cut) == "number" and CUTS[cut] then
		for _, c in CUTS[cut] do
			local ni = split(c[1], c[2])
			-- everything on the far side of the new point comes along
			local sg = self.segs[c[1]]
			local other = sg[1] == ni and sg[2] or sg[1]
			loose[ni], loose[other] = true, true
			for _ = 1, 3 do
				for _, s2 in self.segs do
					if loose[s2[1]] and s2[1] ~= c[2] then
						loose[s2[2]] = true
					elseif loose[s2[2]] and s2[2] ~= c[2] then
						loose[s2[1]] = true
					end
				end
			end
			loose[c[2]] = nil
		end
	elseif cut == 11 then
		-- blown apart: every bone on its own
		local used = {}
		for i, sg in self.segs do
			for e = 1, 2 do
				local j = sg[e]
				if used[j] then
					split(i, j)
				end
				used[sg[e]] = true
			end
		end
		self.full = true
	elseif cut == "waist" then
		local A, B = P[2], P[3]
		local function mid()
			return { x = A.x + (B.x - A.x) * 0.84, y = A.y + (B.y - A.y) * 0.84, px = A.px + (B.px - A.px) * 0.84, py = A.py + (B.py - A.py) * 0.84 }
		end
		table.insert(P, mid())
		local u = #P
		table.insert(P, mid())
		local l = #P
		self.segs[2] = { 2, u, 2 }
		table.insert(self.extra, { l, 3, 2 })
		table.insert(self.torn, u)
		table.insert(self.torn, l)
	elseif cut == "split" then
		-- the far half gets its own head, neck and hip; far limbs move over to it
		table.insert(P, copyPt(P[1]))
		local h2 = #P
		table.insert(P, copyPt(P[2]))
		local n2 = #P
		table.insert(P, copyPt(P[3]))
		local p2 = #P
		self.segs[3][1] = n2
		self.segs[7][1] = p2
		table.insert(self.extra, { h2, n2, 1 })
		table.insert(self.extra, { n2, p2, 2 })
		self.head2 = h2
		for _, i in { 2, 3, n2, p2 } do
			table.insert(self.torn, i)
		end
	end
	-- segments drawn by the extra list also constrain
	local all = table.clone(self.segs)
	for _, e in self.extra do
		table.insert(all, e)
	end
	local keep = self.segs
	self.segs = all
	self:rebuild()
	self.segs = keep
	-- fling
	local kl = math.max(1, hypot(kx or 0, ky or 0))
	local kick = math.min(1400, kl)
	if cut == 11 then
		local cx, cy = P[2].x, P[2].y + 8
		for _, sg in self.segs do
			local a, b = P[sg[1]], P[sg[2]]
			local mx, my = (a.x + b.x) / 2, (a.y + b.y) / 2
			local dx, dy = mx - cx, my - cy
			local d = math.max(1, hypot(dx, dy))
			local sp = rand(320, 700) + kick * 0.3
			local vx = (dx / d * sp + (kx or 0) * 0.5 + rand(-160, 160)) * STEP
			local vy = (dy / d * sp - rand(260, 560) + (ky or 0) * 0.35) * STEP
			local spin = rand(-0.9, 0.9)
			local nx, ny = -(b.y - a.y) * 0.08 * spin, (b.x - a.x) * 0.08 * spin
			a.px, a.py = a.x - vx + nx, a.y - vy + ny
			b.px, b.py = b.x - vx - nx, b.y - vy - ny
		end
	elseif cut ~= "waist" and cut ~= "split" then
		local spin = rand(-1, 1)
		local sp = (260 + kick * 0.45) * STEP
		for i in loose do
			local q = P[i]
			q.px -= (kx or 0) / kl * sp + rand(-60, 60) * STEP + (i % 2 == 0 and spin or -spin) * 1.2
			q.py -= (ky or 0) / kl * sp - rand(220, 420) * STEP
		end
	end
	self.asleep = false
	self.sleepT = 0
end

-- what the view needs to draw a body in pieces
function Ragdoll:drawInfo()
	if not self.segs then
		return nil
	end
	return { segs = self.segs, extra = self.extra, torn = self.torn, head2 = self.head2, full = self.full, cut = self.cut }
end

return Ragdoll

--!nocheck
-- Finisher cutscenes, ported move for move from the web version: Spine Rip, Halved, Jaw Breaker, Cleaved,
-- Heart Ripper, Curb Stomp, Decapitated, Executed, Impaled, Disarmed, Neck Snap and Eviscerated. The server pins the killer; every screen plays the same timeline.
-- Blood is the victim's colour and follows the blood setting; flesh, bone and organs are drawn by Gore.
local RS = game:GetService("ReplicatedStorage")
local Shared = RS:WaitForChild("Shared")
local Core = require(Shared.Sim.Core)
local World = require(Shared.Sim.World)
local CM = require(Shared.Sim.CineMoves)
local Fx = require(script.Parent.Fx)
local View = require(script.Parent.View)
local Gore = require(script.Parent.Gore)
local Gfx = require(script.Parent.Gfx)

local ez, sg, ik2 = CM.ez, CM.sg, Core.ik2
local PI = math.pi
local rand = Core.rand
local function lrp(a, b, t)
	return a + (b - a) * t
end

local Cine = {}

---------------------------------------------------------------- posing
local _ik = {}
-- a posed stick figure: hip over x, feet on the ground y, f = the way it faces; hands and feet are targets
local function pz(o)
	local f, y, hx = o.f, o.y, o.x
	local hy = y - 37 + (o.crouch or 0)
	local nx, ny = hx + (o.lean or 0) * f, hy - 25
	local J = {}
	for i = 1, 11 do
		J[i] = { x = 0, y = 0 }
	end
	J[3].x, J[3].y = hx, hy
	J[2].x, J[2].y = nx, ny
	local hd = o.head or { 0, -13 }
	J[1].x, J[1].y = nx + hd[1] * f, ny + hd[2]
	local hB = o.hB or { nx - 3 * f, ny + 25 }
	local hF = o.hF or { nx + 4 * f, ny + 25 }
	ik2(nx, ny + 3, hB[1], hB[2], 13, 13, -f, _ik)
	J[4].x, J[4].y, J[5].x, J[5].y = _ik.kx, _ik.ky, _ik.fx, _ik.fy
	ik2(nx, ny + 3, hF[1], hF[2], 13, 13, -f, _ik)
	J[6].x, J[6].y, J[7].x, J[7].y = _ik.kx, _ik.ky, _ik.fx, _ik.fy
	local fB = o.fB or { hx - 7 * f, y }
	local fF = o.fF or { hx + 9 * f, y }
	ik2(hx, hy, fB[1], fB[2], 19, 19, f, _ik)
	J[8].x, J[8].y, J[9].x, J[9].y = _ik.kx, _ik.ky, _ik.fx, _ik.fy
	ik2(hx, hy, fF[1], fF[2], 19, 19, f, _ik)
	J[10].x, J[10].y, J[11].x, J[11].y = _ik.kx, _ik.ky, _ik.fx, _ik.fy
	return J
end
Cine.pz = pz

local function merge(a, b)
	for k, v in b do
		a[k] = v
	end
	return a
end
local function neckOf(o)
	return { x = o.x + (o.lean or 0) * o.f, y = o.y - 37 + (o.crouch or 0) - 25 }
end
local function rotP(x, y, px, py, a, dx, dy)
	local c, s = math.cos(a), math.sin(a)
	return { x = px + (x - px) * c - (y - py) * s + (dx or 0), y = py + (x - px) * s + (y - py) * c + (dy or 0) }
end
local function rotJ(J, px, py, a, dx, dy)
	local out = {}
	for i, q in J do
		out[i] = rotP(q.x, q.y, px, py, a, dx, dy)
	end
	return out
end
local function lerpJ(A, B, t)
	local out = {}
	for i, q in A do
		out[i] = { x = lrp(q.x, B[i].x, t), y = lrp(q.y, B[i].y, t) }
	end
	return out
end
local function aW(f, a)
	return f > 0 and a or PI - a
end
local function headFrame(hx, hy, nx, ny)
	return math.atan2(ny - hy, nx - hx) - PI / 2
end

local function vDazed(c, t)
	local vf = -c.f
	local sw = math.sin(t * 3.1) * 1.6
	return { x = c.x, y = c.y, f = vf, lean = -2 + sw, head = { 1 + sw * 0.3, -12.6 } }
end
local function vKneel(c, t, s)
	local o = vDazed(c, t)
	local vf = -c.f
	o.crouch = 19 * s
	o.fB = { c.x - vf * 17 * s - vf * 7 * (1 - s), c.y }
	o.fF = { c.x - vf * 12 * s + vf * 9 * (1 - s), c.y }
	return o
end
local function kBase(c, t, extra)
	local x, y, s = CM.kPos(c, t)
	local f = c.f
	local b = { x = x, y = y, f = f }
	if s < 1 then
		local ph = t * 16
		b.fB = { x - 7 * f + math.sin(ph) * 10 * f, y - math.max(0, math.cos(ph)) * 8 }
		b.fF = { x + 9 * f - math.sin(ph) * 10 * f, y - math.max(0, -math.cos(ph)) * 8 }
	end
	if extra then
		merge(b, extra)
	end
	return b
end

---------------------------------------------------------------- blood (every screen makes its own)
local function gush(c, x, y, ang, spread, n, s0, s1)
	local sp = (s0 + s1) / 2
	local k = 3
	for i = 1, k do
		local a = ang + rand(-spread, spread)
		Fx.blood(x, y, math.cos(a), math.sin(a), c.vCol, n / k, sp * rand(0.8, 1.2))
	end
end
local function stream(c, x, y, ang, spread, rate, s0, s1, dt)
	c.acc = (c.acc or 0) + rate * dt
	while c.acc >= 1 do
		c.acc -= 1
		local a = ang + rand(-spread, spread)
		Fx.blood(x, y, math.cos(a), math.sin(a), c.vCol, 1.5, rand(s0, s1))
	end
end
local function mistAt(c, x, y, n, sz)
	if Fx.gore > 0 then
		Fx.smoke(x, y, n, Gfx.darken(c.vCol, 0.3), sz or 8, 0.7)
	end
end
local BRAIN = { "#e8a4ac", "#d88a94", "#f0b8be", "#eadfcf" }
local function chunks(c, x, y, n, cols)
	if Fx.gore <= 0 then
		return
	end
	n = math.max(1, math.floor(n * (Fx.GOREK[Fx.gore] or 0.35) * 1.5))
	for _ = 1, n do
		Fx.debris(x, y, 1, cols[math.random(1, #cols)], rand(2.2, 4.4), rand(250, 650))
	end
	Fx.debris(x, y, math.ceil(n / 2), c.vCol, rand(2, 3.5), rand(200, 500))
end
local function decal(c, x, y, r)
	if Fx.gore > 0 then
		Fx.splat(x, y, r, c.vCol)
	end
end
local function smash(c, shake, flashCol, flashA)
	Fx.snd("crush", 0.8, 1.2)
	View.addShake(shake)
	if flashCol then
		c.hooks.flash(flashCol, flashA)
	end
end

---------------------------------------------------------------- drawing helpers
-- a stick figure from parts (used where the body is in pieces): bones = list of {a, b, spine?}
local function figParts(J, col, bones, z)
	for _, b in bones do
		local A, B = J[b[1]], J[b[2]]
		Gore.seg(A.x, A.y, B.x, B.y, b[3] and 6.5 or 5.5, col, z or 0.2)
	end
	for _, b in bones do
		Gore.ball(J[b[2]].x, J[b[2]].y, 2.9, col, z or 0.2)
	end
end
local UPPER = { { 2, 4 }, { 4, 5 }, { 2, 6 }, { 6, 7 } }
local LOWER = { { 3, 8 }, { 8, 9 }, { 3, 10 }, { 10, 11 } }
local FAR = { { 2, 4 }, { 4, 5 }, { 3, 8 }, { 8, 9 } }
local NEAR = { { 2, 6 }, { 6, 7 }, { 3, 10 }, { 10, 11 } }

---------------------------------------------------------------- the moves
local M = {}

-- 1. SPINE RIP
M.spine = {
	conv = 3.55,
	vPose = function(self, c, t)
		local s1, s2 = ez(sg(t, 0.4, 0.85)), ez(sg(t, 1.1, 2.0))
		local o = vKneel(c, t, s1)
		local vf = -c.f
		local jit = (t > 1.1 and t < 2) and math.sin(t * 61) * 1.3 * s2 or 0
		o.lean = (o.lean or 0) - 3 * s2
		o.head = { jit, -13 - 9 * s2 }
		if s2 > 0 then
			local n = neckOf(o)
			o.hB = { n.x - vf * 2 + jit, n.y + 2 - 6 * s2 }
			o.hF = { n.x + vf * 3, n.y + 3 - 8 * s2 }
		end
		local J = pz(o)
		if t >= 2 then
			J = rotJ(J, J[10].x, c.y - 1, -c.f * 1.45 * ez(sg(t, 2.15, 2.95)))
		end
		return J
	end,
	kPose = function(self, c, t, V)
		local f = c.f
		local s2 = ez(sg(t, 1.1, 2.0))
		local o = kBase(c, t, { lean = -4 * s2 })
		o.x -= f * 16 * ez(sg(t, 2.0, 2.4))
		local n = neckOf(o)
		local rest = { n.x + 4 * f, n.y + 25 }
		local hand
		if t < 0.7 then
			hand = rest
		elseif t < 2.0 then
			local r = ez(sg(t, 0.7, 1.1))
			hand = { lrp(rest[1], V[1].x, r), lrp(rest[2], V[1].y - 6, r) }
		else
			local up = { n.x + 20 * f, n.y - 24 }
			local lift = ez(sg(t, 2.0, 2.45))
			local V0 = self:vPose(c, 1.999)
			hand = { lrp(V0[1].x, up[1], lift), lrp(V0[1].y - 6, up[2], lift) }
			if t > 2.45 then
				hand[1] += math.sin(t * 9) * 1.2
				hand[2] += math.sin(t * 13) * 1.2
			end
			local wind, thr = ez(sg(t, 3.3, 3.5)), ez(sg(t, 3.5, 3.7))
			if wind > 0 then
				hand = { lrp(hand[1], n.x - 12 * f, wind), lrp(hand[2], n.y - 26, wind) }
			end
			if thr > 0 then
				hand = { lrp(n.x - 12 * f, n.x + 22 * f, thr), lrp(n.y - 26, n.y + 4, thr) }
			end
		end
		o.hF = hand
		o.hB = (t > 1.1 and t < 2) and { n.x + 14 * f, n.y + 14 } or { n.x - 2 * f, n.y + 22 }
		return pz(o)
	end,
	draw = function(self, c, t, out)
		local V = self:vPose(c, t)
		local K = self:kPose(c, t, V)
		out.K = K
		if t < self.conv then
			out.V, out.vOpt = V, { noHead = true }
			if t < 2.0 then
				-- the neck stretching
				local s2 = ez(sg(t, 1.5, 2.0))
				Gore.seg(V[2].x, V[2].y, V[1].x, V[1].y, 8.6 - s2 * 3, c.vBody, 0.15)
				if s2 > 0 then
					Gore.seg(V[2].x, V[2].y, V[1].x, V[1].y + 8, 1.6, Gore.FLESH, 0.2)
				end
				Gore.head("full", V[1].x, V[1].y, headFrame(V[1].x, V[1].y, V[2].x, V[2].y), c.vBody, -c.f)
			else
				Gore.stump(V[2].x, V[2].y, 0, -1, 1, c.vCol)
			end
		end
		if t >= 2.0 and t < self.conv then
			local hx, hy = K[7].x, K[7].y + 8
			local ch = Gore.chain("sp" .. c.v, 15, 3.6, hx, hy + 9, V[3].x - V[2].x, V[3].y - V[2].y)
			Gore.chainStep(ch, hx, hy + 9, 1 / 60, World.solidAt)
			Gore.drawSpine(ch.p, c.vCol)
			Gore.head("full", hx, hy, 0, c.vBody, -c.f)
			Gore.ball(K[7].x, K[7].y, 3.4, c.kBody, 0.5) -- fingers over the scalp
		end
	end,
	fx = function(self, c, t, dt)
		local V = self:vPose(c, t)
		if t > 1.5 and t < 2 then
			stream(c, V[1].x, V[1].y + 9, PI / 2, 0.5, 30, 20, 80, dt)
		end
		if t >= 2 and t < self.conv then
			local a = math.atan2(V[2].y - V[3].y, V[2].x - V[3].x)
			local pulse = (0.5 + 0.5 * math.sin(t * 11)) ^ 2
			stream(c, V[2].x, V[2].y, a, 0.35, 120 * pulse * (1 - sg(t, 2, 3.5)) + 10, 150, 520, dt)
			local K = self:kPose(c, t, V)
			stream(c, K[7].x, K[7].y + 17, PI / 2, 0.4, 20, 10, 60, dt)
		end
	end,
	ev = {
		{
			1.1,
			function(c)
				Fx.snd("punch")
			end,
		},
		{
			2.0,
			function(c, self)
				local V = self:vPose(c, 2)
				gush(c, V[2].x, V[2].y - 4, -PI / 2, 1.2, 46, 200, 700)
				mistAt(c, V[2].x, V[2].y - 6, 3, 9)
				smash(c, 26, "#a0101c", 0.45)
				Fx.snd("die")
				c.hooks.banner("SPINE RIP")
				decal(c, c.x, c.y + 1, 18)
			end,
		},
		{
			3.55,
			function(c, self)
				local V = self:vPose(c, 3.55)
				local K = self:kPose(c, 3.55, V)
				c.hooks.rag(V, { cut = 1, noStump = false, spine = true, head = { K[7].x, K[7].y + 8 }, fling = { -c.f * 380, -420 } })
			end,
		},
	},
}

-- 2. HALVED
M.halve = {
	conv = 2.7,
	blade = true,
	base = function(self, c)
		return pz(merge(vDazed(c, 1.0), { lean = 0 }))
	end,
	xf = function(self, c, t)
		local V = self:base(c)
		local yC = V[3].y - 4
		local s = sg(t, 1.35, 2.3)
		local drop = c.y - 7 - yC
		local up = { px = c.x, py = yC, a = c.f * ez(s) * 1.5, dx = c.f * ez(s) * 24, dy = s * s * drop }
		local lg = { px = c.x, py = c.y, a = -c.f * ez(sg(t, 1.9, 2.5)) * 1.45 }
		return V, yC, up, lg
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local wind, sl, rec, flick = ez(sg(t, 0.45, 0.9)), ez(sg(t, 0.9, 1.0)), ez(sg(t, 1.35, 2.2)), sg(t, 2.9, 3.3)
		local hand = { lrp(n.x + 4 * f, n.x - 16 * f, wind), lrp(n.y + 22, n.y - 6, wind) }
		local a = lrp(0.9, -2.5, wind)
		if sl > 0 then
			hand = { lrp(n.x - 16 * f, n.x + 24 * f, sl), lrp(n.y - 6, n.y + 9, sl) }
			a = lrp(-2.5, 0.35, sl)
			o.crouch = 5 * sl
		end
		if rec > 0 then
			hand = { lrp(n.x + 24 * f, n.x + 8 * f, rec), lrp(n.y + 9, n.y + 18, rec) }
			a = lrp(0.35, 1.0, rec)
			o.crouch = 5 * (1 - rec)
		end
		if flick > 0 then
			local k = math.sin(flick * PI)
			a += k * 0.9
			hand[1] += k * 6 * f
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o), aW(f, a)
	end,
	-- the two halves, each turned by its own transform
	halves = function(self, c, t)
		local V, yC, up, lg = self:xf(c, t)
		local U = rotJ(V, up.px, up.py, up.a, up.dx, up.dy)
		local L = rotJ(V, lg.px, lg.py, lg.a)
		local cutU = rotP(V[2].x + (V[3].x - V[2].x) * 0.84, yC - 1, up.px, up.py, up.a, up.dx, up.dy)
		local cutL = rotP(V[3].x, yC + 1, lg.px, lg.py, lg.a)
		return U, L, cutU, cutL, up, lg
	end,
	draw = function(self, c, t, out)
		local K, ka = self:kPose(c, t)
		out.K, out.kw = K, { blade = ka }
		if t < 1.0 then
			out.V = pz(vDazed(c, t))
		elseif t < self.conv then
			local U, L, cutU, cutL = self:halves(c, t)
			figParts(L, c.vBody, LOWER)
			Gore.seg(L[3].x, L[3].y, cutL.x, cutL.y, 6.5, c.vBody, 0.2)
			Gore.stump(cutL.x, cutL.y, 0, -1, 1, c.vCol)
			figParts(U, c.vBody, UPPER)
			Gore.seg(U[2].x, U[2].y, cutU.x, cutU.y, 6.5, c.vBody, 0.2)
			Gore.seg(U[1].x, U[1].y, U[2].x, U[2].y, 6.5, c.vBody, 0.2)
			Gore.head("full", U[1].x, U[1].y, headFrame(U[1].x, U[1].y, U[2].x, U[2].y), c.vBody, -c.f)
			Gore.stump(cutU.x, cutU.y, 0, 1, 1, c.vCol)
			if t > 1.4 then
				for k = 0, 1 do
					local ch = Gore.chain("gu" .. c.v .. k, 11 - k * 3, 4, cutU.x, cutU.y, 0, 1)
					Gore.chainStep(ch, cutU.x + k * 2, cutU.y, 1 / 60, World.solidAt)
					Gore.drawGuts(ch.p, k * 2)
				end
			end
			if t > 0.97 and t < 1.35 then
				local V = self:base(c)
				Gore.seg(c.x - 14, V[3].y - 4, c.x + 14, V[3].y - 4, 1.4, Color3.fromRGB(255, 60, 60), 0.6)
			end
		end
		if t > 0.9 and t < 1.06 then
			Fx.line(K[7].x - c.f * 30, K[2].y - 20, K[7].x + c.f * 40, K[2].y + 20, "#e6ecf4", 8, 0.05, 0.5)
		end
	end,
	fx = function(self, c, t, dt)
		if t > 1.35 and t < self.conv then
			local _, _, cutU, cutL, up, lg = self:halves(c, t)
			local k = 1 - sg(t, 1.35, 2.6)
			stream(c, cutU.x, cutU.y, up.a + PI / 2, 0.5, 130 * k + 8, 120, 480, dt)
			stream(c, cutL.x, cutL.y, lg.a - PI / 2, 0.45, 150 * k + 8, 200, 600, dt)
		end
		if t > 2.9 and t < 3.3 then
			local K, a = self:kPose(c, t)
			stream(c, K[7].x + math.cos(a) * 40, K[7].y + math.sin(a) * 40, a, 0.3, 40, 200, 500, dt)
		end
	end,
	ev = {
		{
			0.95,
			function(c, self)
				local V = self:base(c)
				gush(c, c.x, V[3].y - 4, c.f > 0 and 0 or PI, 0.25, 18, 300, 800)
				Fx.snd("slash")
				View.addShake(14)
				c.hooks.flash("#ffffff", 0.22)
			end,
		},
		{
			1.35,
			function(c, self)
				local V = self:base(c)
				gush(c, c.x, V[3].y - 4, -PI / 2, 1.4, 40, 150, 650)
				mistAt(c, c.x, V[3].y - 4, 3, 8)
				smash(c, 20)
				Fx.snd("die")
				c.hooks.banner("HALVED")
				decal(c, c.x, c.y + 1, 20)
				decal(c, c.x + c.f * 30, c.y + 1, 12)
			end,
		},
		{
			2.7,
			function(c, self)
				local U, L = self:halves(c, 2.7)
				local J = {}
				for i = 1, 11 do
					J[i] = (i == 1 or i == 2 or (i >= 4 and i <= 7)) and U[i] or L[i]
				end
				c.hooks.rag(J, { cut = "waist", guts = true })
			end,
		},
	},
}

-- 3. JAW BREAKER
M.jaw = {
	conv = 3.45,
	gun = true,
	vPose = function(self, c, t)
		local s1, s2 = ez(sg(t, 0.4, 0.85)), ez(sg(t, 1.15, 1.7))
		local o = vKneel(c, t, s1)
		o.head = { 0, -13 + 2 * s2 }
		o.lean = (o.lean or 0) - 2 * s2
		local J = pz(o)
		if t >= 2.6 then
			J = rotJ(J, J[10].x, c.y - 1, -c.f * 1.4 * ez(sg(t, 2.65, 3.3)))
		end
		return J
	end,
	jawAt = function(self, c, t, V, K)
		local hx, hy = V[1].x, V[1].y
		local pull = ez(sg(t, 1.15, 1.7))
		if t < 1.7 then
			return hx, hy + 1 + pull * 5 + (t > 1.15 and math.sin(t * 57) * pull or 0), 0
		end
		if t < 1.85 then
			return K[5].x, K[5].y + 4, -c.f * 0.6
		end
		local T = t - 1.85
		local V0 = self:vPose(c, 1.85)
		local K0 = self:kPose(c, 1.85, V0)
		local jx, jy = K0[5].x, K0[5].y + 4
		local gy = c.y - 4
		local x, y, a = jx - c.f * 230 * T, jy - 360 * T + 900 * T * T, -c.f * (0.6 + T * 14)
		local tl = (360 + math.sqrt(360 * 360 + 4 * 900 * math.max(0, gy - jy))) / 1800
		if T > tl then
			x, y, a = jx - c.f * 230 * tl, gy, -c.f * (0.6 + tl * 14)
		end
		return x, y, a
	end,
	kPose = function(self, c, t, V)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local jp = { x = V[1].x - f * 4, y = V[1].y + 8 }
		local hb = { n.x - 3 * f, n.y + 22 }
		local r1, pull, fl = ez(sg(t, 0.75, 1.15)), ez(sg(t, 1.15, 1.7)), ez(sg(t, 1.7, 1.95))
		if t < 1.7 then
			hb = { lrp(hb[1], jp.x, r1), lrp(hb[2], jp.y + pull * 6, r1) }
		else
			hb = { lrp(jp.x, n.x - 14 * f, fl), lrp(jp.y + 6, n.y - 10, fl) }
		end
		if t > 1.95 then
			local back = ez(sg(t, 1.95, 2.4))
			hb = { lrp(n.x - 14 * f, n.x - 3 * f, back), lrp(n.y - 10, n.y + 22, back) }
		end
		o.lean = -2 * pull
		local hf, ga = { n.x + 6 * f, n.y + 20 }, aW(f, 0.5)
		local jam = ez(sg(t, 2.0, 2.45))
		local under = { x = V[1].x - f, y = V[1].y + 15 }
		if jam > 0 then
			hf = { lrp(hf[1], under.x - f * 6, jam), lrp(hf[2], under.y + 6, jam) }
			ga = lrp(aW(f, 0.5), aW(f, -1.35), jam)
		end
		if t > 2.55 then
			local kick = math.max(0, 1 - (t - 2.55) * 5)
			ga = aW(f, -1.35 - kick * 0.5)
			hf = { under.x - f * 6 - f * kick * 4, under.y + 6 + kick * 3 }
			local away = ez(sg(t, 2.9, 3.4))
			hf = { lrp(hf[1], n.x + 8 * f, away), lrp(hf[2], n.y + 16, away) }
			ga = lrp(ga, aW(f, 0.4), away)
		end
		o.hB, o.hF = hb, hf
		return pz(o), ga
	end,
	draw = function(self, c, t, out)
		local V = self:vPose(c, t)
		local K, ga = self:kPose(c, t, V)
		out.K, out.kw = K, { aim = ga }
		if t < self.conv then
			out.V, out.vOpt = V, { noHead = true }
			local mode = t < 2.55 and "nojaw" or "top"
			Gore.head(t < 1.15 and "full" or mode, V[1].x, V[1].y, headFrame(V[1].x, V[1].y, V[2].x, V[2].y), c.vBody, -c.f, c.vCol, t)
		end
		local jx, jy, ja = self:jawAt(c, t, V, K)
		if t >= 1.15 then
			Gore.jaw(jx, jy, ja, c.vBody, -c.f, false)
		end
		if t > 2.55 and t < 2.68 then
			local V0 = self:vPose(c, 2.55)
			Fx.line(V0[1].x, V0[1].y + 8, V0[1].x + c.f * 30, V0[1].y - 420, "#ffe6b4", 3, 0.04, 0.6)
			Fx.light(V0[1].x, V0[1].y + 10, 16, "#ffd080", 0.05, 5)
		end
	end,
	remains = function(self, c)
		local V = self:vPose(c, 9)
		local K = self:kPose(c, 9, V)
		local jx, jy, ja = self:jawAt(c, 9, V, K)
		Gore.jaw(jx, jy, ja, c.vBody, -c.f, false)
	end,
	fx = function(self, c, t, dt)
		local V = self:vPose(c, t)
		if t > 1.4 and t < 1.7 then
			stream(c, V[1].x, V[1].y + 9, PI / 2, 0.4, 25, 20, 80, dt)
		end
		if t > 1.7 and t < 2.55 then
			stream(c, V[1].x - c.f * 3, V[1].y + 4, PI / 2 - c.f * 0.4, 0.5, 55, 60, 260, dt)
		end
		if t > 2.6 and t < self.conv then
			local a = math.atan2(V[1].y - V[2].y, V[1].x - V[2].x)
			stream(c, V[1].x, V[1].y, a, 0.4, 80 * (1 - sg(t, 2.6, 3.4)) + 10, 120, 420, dt)
		end
	end,
	ev = {
		{
			1.15,
			function(c)
				Fx.snd("punch")
			end,
		},
		{
			1.7,
			function(c, self)
				local V = self:vPose(c, 1.7)
				gush(c, V[1].x, V[1].y + 6, PI / 2 - c.f * 0.6, 0.7, 34, 120, 500)
				mistAt(c, V[1].x, V[1].y + 6, 2, 7)
				smash(c, 18)
			end,
		},
		{
			2.55,
			function(c, self)
				local V = self:vPose(c, 2.55)
				gush(c, V[1].x, V[1].y - 6, -PI / 2 + c.f * 0.1, 0.55, 60, 300, 900)
				chunks(c, V[1].x, V[1].y - 6, 18, BRAIN)
				mistAt(c, V[1].x, V[1].y - 8, 4, 9)
				Fx.snd("shot", 1.4)
				Fx.snd("boom", 0.5)
				View.addShake(28)
				c.hooks.flash("#ffe0b0", 0.5)
				c.hooks.banner("JAW BREAKER")
				decal(c, c.x, c.y + 1, 16)
			end,
		},
		{
			3.45,
			function(c, self)
				c.hooks.rag(self:vPose(c, 3.45), { noHead = true, neckStump = true })
			end,
		},
	},
}

-- 4. CLEAVED (the two halves stay where they fell)
M.cleave = {
	conv = 99,
	blade = true,
	remainsOnly = true,
	base = function(self, c)
		return pz(merge(vDazed(c, 1.1), { lean = 0, head = { 0, -13 } }))
	end,
	halfX = function(self, c, t, side)
		local s = sg(t, 1.4, 2.4)
		return { px = c.x + side * 9, py = c.y, a = side * ez(s) * 1.5, dx = side * s * 5 }
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local hand, a = { n.x + 4 * f, n.y + 22 }, 0.9
		local up, chop, rec = ez(sg(t, 0.45, 1.0)), ez(sg(t, 1.0, 1.1)), ez(sg(t, 1.6, 2.4))
		if up > 0 then
			hand = { lrp(hand[1], n.x + 2 * f, up), lrp(hand[2], n.y - 26, up) }
			a = lrp(0.9, -1.95, up)
		end
		if chop > 0 then
			hand = { lrp(n.x + 2 * f, n.x + 20 * f, chop), lrp(n.y - 26, n.y + 14, chop) }
			a = lrp(-1.95, 0.75, chop)
			o.crouch = 8 * chop
		end
		if rec > 0 then
			hand = { lrp(n.x + 20 * f, n.x + 6 * f, rec), lrp(n.y + 14, n.y + 20, rec) }
			a = lrp(0.75, 1.1, rec)
			o.crouch = 8 * (1 - rec)
		end
		o.hF = hand
		o.hB = chop > 0 and { n.x + 12 * f, n.y + 10 } or { n.x - 4 * f, n.y + 22 }
		return pz(o), aW(f, a)
	end,
	-- one half: the limbs on that side, half a head and the cut face (spine, brain)
	drawHalf = function(self, c, t, side)
		local V = self:base(c)
		local X = self:halfX(c, t, side)
		local R = rotJ(V, X.px, X.py, X.a, X.dx, 0)
		local vf = -c.f
		local front = side == vf
		figParts(R, c.vBody, front and NEAR or FAR)
		Gore.seg(R[2].x, R[2].y, R[3].x, R[3].y, 6.5, c.vBody, 0.2)
		local hc = rotP(V[1].x + side * 5, V[1].y, X.px, X.py, X.a, X.dx, 0)
		Gore.ball(hc.x, hc.y, 10.6, c.vBody, 0.2, 0.5, 1)
		if t > 1.1 then
			local A = rotP(c.x, V[1].y - 11, X.px, X.py, X.a, X.dx, 0)
			local B = rotP(c.x, V[3].y + 2, X.px, X.py, X.a, X.dx, 0)
			Gore.seg(A.x, A.y, B.x, B.y, 3.2, Gfx.darken(c.vCol, 0.3), 0.32)
			local br = rotP(c.x, V[1].y - 1, X.px, X.py, X.a, X.dx, 0)
			Gore.ball(br.x, br.y, 3, Color3.fromRGB(227, 160, 168), 0.36, 0.9, 2.5)
			for y = V[2].y, V[3].y - 2, 3.6 do
				local q = rotP(c.x, y, X.px, X.py, X.a, X.dx, 0)
				Gore.box(q.x, q.y, 2.2, 2.4, X.a, Gore.BONE, 0.38)
			end
		end
		if not front then
			-- the eye stays with the front half
		end
	end,
	draw = function(self, c, t, out)
		if t < 1.1 then
			out.V = pz(vDazed(c, t))
		else
			self:drawHalf(c, t, -1)
			self:drawHalf(c, t, 1)
			if t < 1.4 then
				local V = self:base(c)
				Gore.seg(c.x, V[1].y - 14, c.x, V[3].y + 4, 1.4, Color3.fromRGB(255, 60, 60), 0.6)
			end
		end
		local K, ka = self:kPose(c, t)
		out.K, out.kw = K, { blade = ka }
	end,
	remains = function(self, c)
		self:drawHalf(c, 9, -1)
		self:drawHalf(c, 9, 1)
	end,
	fx = function(self, c, t, dt)
		if t > 1.4 and t < 3.2 then
			local V = self:base(c)
			local k = 1 - sg(t, 1.4, 3.2)
			for _, side in { -1, 1 } do
				local X = self:halfX(c, t, side)
				local p = rotP(c.x, (V[2].y + V[3].y) / 2, X.px, X.py, X.a, X.dx, 0)
				stream(c, p.x, p.y, -PI / 2 - side * 0.5 + X.a * 0.3, 0.5, 70 * k + 6, 100, 420, dt)
				local ph = rotP(c.x, V[1].y, X.px, X.py, X.a, X.dx, 0)
				stream(c, ph.x, ph.y, -PI / 2 - side * 0.6, 0.4, 30 * k, 80, 300, dt)
			end
		end
	end,
	ev = {
		{
			1.05,
			function(c, self)
				local V = self:base(c)
				gush(c, c.x, V[1].y, -PI / 2, 1.2, 30, 200, 700)
				Fx.snd("slash")
				smash(c, 20, "#ffffff", 0.3)
			end,
		},
		{
			1.4,
			function(c, self)
				local V = self:base(c)
				gush(c, c.x, (V[2].y + V[3].y) / 2, -PI / 2, 1.5, 50, 150, 600)
				mistAt(c, c.x, V[2].y, 4, 9)
				chunks(c, c.x, V[1].y, 6, BRAIN)
				Fx.snd("die")
				View.addShake(16)
				c.hooks.banner("CLEAVED")
				decal(c, c.x, c.y + 1, 22)
				decal(c, c.x - 40, c.y + 1, 12)
				decal(c, c.x + 40, c.y + 1, 12)
			end,
		},
	},
}

-- 5. HEART RIPPER
M.heart = {
	conv = 2.85,
	vPose = function(self, c, t)
		local o = vDazed(c, t)
		local hit = sg(t, 0.9, 1.0) * (1 - sg(t, 1.0, 1.5))
		local cv = (t > 0.95 and t < 1.5) and math.sin(t * 47) * 1.5 or 0
		o.lean = (o.lean or 0) - 5 * hit + cv
		o.head = { -3 * hit + cv, -12.4 }
		local J = pz(o)
		if t > 2.2 then
			J = rotJ(J, c.x, c.y, c.f * 1.5 * ez(sg(t, 2.2, 2.85)))
		end
		return J
	end,
	chest = function(self, V)
		return V[2].x + (V[3].x - V[2].x) * 0.33, V[2].y + (V[3].y - V[2].y) * 0.33
	end,
	kPose = function(self, c, t, V)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local chx, chy = self:chest(V)
		local hand = { n.x + 4 * f, n.y + 22 }
		local back, pun, out = ez(sg(t, 0.55, 0.85)), ez(sg(t, 0.85, 0.95)), ez(sg(t, 1.5, 1.9))
		local crush, drop = sg(t, 2.95, 3.15), ez(sg(t, 3.4, 3.9))
		if back > 0 then
			hand = { lrp(hand[1], n.x - 10 * f, back), lrp(hand[2], n.y + 10, back) }
		end
		if pun > 0 then
			hand = { lrp(n.x - 10 * f, chx + 3 * f, pun), lrp(n.y + 10, chy, pun) }
			o.lean = 4 * pun
		end
		if t > 0.95 and t < 1.5 then
			hand = { chx + 3 * f + math.sin(t * 40), chy }
		end
		if out > 0 then
			local c0x, c0y = self:chest(self:vPose(c, 1.5))
			hand = { lrp(c0x, n.x + 18 * f, out), lrp(c0y, n.y - 18, out) }
			o.lean = 4 - 6 * out
		end
		if t > 1.9 then
			hand = { n.x + 18 * f + math.sin(t * 6) * 0.8, n.y - 18 }
			o.lean = -2
			if crush > 0 then
				hand[2] += math.sin(crush * PI) * 3
			end
		end
		if drop > 0 then
			hand = { lrp(hand[1], n.x + 4 * f, drop), lrp(hand[2], n.y + 22, drop) }
			o.lean = -2 * (1 - drop)
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o)
	end,
	beat = function(self, t)
		return 1 + 0.2 * math.max(0, math.sin(t * 8.5)) ^ 6
	end,
	draw = function(self, c, t, out)
		local V = self:vPose(c, t)
		local K = self:kPose(c, t, V)
		out.K = K
		if t < self.conv then
			out.V = V
			if t > 0.92 then
				local hx, hy = self:chest(V)
				Gore.hole(hx, hy, c.vCol)
			end
		end
		if t > 1.5 and t < 3.15 then
			local Hx, Hy = K[7].x + c.f * 2, K[7].y - 3
			local cr = sg(t, 2.95, 3.15)
			if t < 1.88 then
				local hx, hy = self:chest(V)
				Gore.seg(hx, hy, Hx, Hy, 1.6 * (1 - sg(t, 1.5, 1.88)) + 0.4, Gfx.darken(c.vCol, 0.3), 0.35)
			end
			Gore.heart(Hx, Hy, 0.95 * self:beat(t), 1 + cr * 0.7, 1 - cr * 0.75)
			Gore.ball(K[7].x, K[7].y + 2, 3.2, c.kBody, 0.5)
		end
	end,
	fx = function(self, c, t, dt)
		local V = self:vPose(c, t)
		local hx, hy = self:chest(V)
		if t > 0.95 and t < 1.5 then
			stream(c, hx, hy, PI / 2, 0.5, 35, 30, 120, dt)
		end
		if t > 1.5 and t < self.conv then
			stream(c, hx, hy, PI / 2 - c.f * 0.3, 0.5, 70 * (1 - sg(t, 1.5, 2.85)) + 8, 60, 260, dt)
		end
		if t > 1.9 and t < 2.95 then
			local K = self:kPose(c, t, V)
			if math.sin(t * 8.5) > 0.97 then
				gush(c, K[7].x + c.f * 3, K[7].y - 11, -PI / 2, 0.5, 3, 120, 300)
			end
		end
		if t > 3.15 and t < 3.9 then
			local K = self:kPose(c, t, V)
			stream(c, K[7].x, K[7].y + 3, PI / 2, 0.3, 30, 10, 60, dt)
		end
	end,
	ev = {
		{
			0.9,
			function(c, self)
				local hx, hy = self:chest(self:vPose(c, 0.9))
				gush(c, hx, hy, c.f > 0 and 0 or PI, 0.45, 44, 250, 700)
				mistAt(c, hx + c.f * 8, hy, 3, 8)
				Fx.snd("punch")
				Fx.snd("boom", 0.3)
				View.addShake(16)
				c.hooks.flash("#a0101c", 0.25)
			end,
		},
		{
			1.5,
			function(c, self)
				local hx, hy = self:chest(self:vPose(c, 1.5))
				gush(c, hx, hy, c.f > 0 and PI or 0, 0.6, 30, 150, 450)
				Fx.snd("die")
				View.addShake(10)
			end,
		},
		{
			1.9,
			function(c)
				c.hooks.banner("HEART RIPPER")
			end,
		},
		{
			2.85,
			function(c, self)
				c.hooks.rag(self:vPose(c, 2.85), { hole = true })
			end,
		},
		{
			3.05,
			function(c, self)
				local K = self:kPose(c, 3.05, self:vPose(c, 3.05))
				gush(c, K[7].x, K[7].y - 3, -PI / 2, 1.6, 50, 150, 600)
				mistAt(c, K[7].x, K[7].y - 3, 3, 7)
				chunks(c, K[7].x, K[7].y - 3, 6, { "#8a0d18", "#5e0a12", "#c8323e" })
				smash(c, 22)
				decal(c, K[7].x, c.y + 1, 12)
			end,
		},
	},
}

-- 6. CURB STOMP
M.stomp = {
	conv = 2.75,
	lying = function(self, c)
		local f, x, y = c.f, c.x, c.y
		local function P(dx, dy)
			return { x = x + dx * f, y = y + dy }
		end
		return { P(-38, -10), P(-25, -6), P(0, -5), P(-21, -15), P(-12, -21), P(-18, 4), P(-6, 2), P(18, -9), P(36, -3), P(19, -3), P(37, -2) }
	end,
	vPose = function(self, c, t)
		local down = ez(sg(t, 0.45, 0.85))
		local S = pz(vDazed(c, t))
		if down <= 0 then
			return S
		end
		return lerpJ(S, self:lying(c), down)
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local H = self:lying(c)[1]
		local kick = math.sin(PI * sg(t, 0.45, 0.62))
		local lift, st = ez(sg(t, 0.9, 1.4)), ez(sg(t, 1.4, 1.47))
		local lift2, back = math.sin(PI * sg(t, 1.95, 2.25)), ez(sg(t, 2.5, 3.1))
		local foot = { o.x + 9 * f, o.y }
		if kick > 0 then
			foot = { o.x + (9 + 22 * kick) * f, o.y - 14 * kick }
		end
		if lift > 0 then
			foot = { lrp(o.x + 9 * f, H.x, lift), lrp(o.y, o.y - 44, lift) }
			o.lean, o.crouch = -4 * lift, -2 * lift
		end
		if st > 0 then
			foot = { H.x, lrp(o.y - 44, H.y + 4, st) }
			o.lean, o.crouch = lrp(-4, 3, st), lrp(-2, 6, st)
		end
		if t > 1.47 then
			foot = { H.x + math.sin(t * 30) * 2.5 * (t < 1.95 and 1 or 0), c.y - 3 - lift2 * 30 }
			o.lean, o.crouch = 3 - lift2 * 6, 6 - lift2 * 7
		end
		if back > 0 then
			foot = { lrp(H.x, o.x + 9 * f, back), c.y - math.sin(back * PI) * 10 }
			o.lean, o.crouch = 3 * (1 - back), 6 * (1 - back)
		end
		o.fF = foot
		local n = neckOf(o)
		o.hB, o.hF = { n.x - 12 * f, n.y + 14 }, { n.x + 10 * f, n.y + 16 }
		return pz(o)
	end,
	draw = function(self, c, t, out)
		local V = self:vPose(c, t)
		out.K = self:kPose(c, t)
		if t < self.conv then
			out.V, out.vOpt = V, { noHead = true }
			if t < 1.47 then
				Gore.head("full", V[1].x, V[1].y, headFrame(V[1].x, V[1].y, V[2].x, V[2].y), c.vBody, -c.f)
			elseif t < 1.62 then
				Gore.head("squash", V[1].x, c.y - 4, 0, c.vBody, -c.f, c.vCol)
			else
				Gore.stump(V[2].x, V[2].y, -c.f, 0, 1, c.vCol)
			end
		end
	end,
	fx = function(self, c, t, dt)
		local H = self:lying(c)[1]
		if t > 1.5 and t < self.conv then
			local L = self:lying(c)
			stream(c, L[2].x - c.f * 4, L[2].y, PI / 2 + c.f * 0.2, 0.6, 45 * (1 - sg(t, 1.5, 2.75)) + 6, 40, 200, dt)
		end
		if t > 1.47 and t < 1.95 and math.random() < dt * 30 then
			Fx.blood(H.x + rand(-10, 10), c.y - 4, rand(-1, 1), -0.6, c.vCol, 1, rand(100, 200))
		end
	end,
	ev = {
		{
			0.55,
			function(c)
				Fx.snd("punch")
				View.addShake(8)
			end,
		},
		{
			0.85,
			function(c)
				Fx.snd("hurt")
				View.addShake(6)
			end,
		},
		{
			1.47,
			function(c, self)
				local h = self:lying(c)[1]
				for _, s in { -1, 1 } do
					gush(c, h.x, c.y - 5, s > 0 and -0.25 or PI + 0.25, 0.35, 32, 250, 800)
				end
				gush(c, h.x, c.y - 5, -PI / 2, 0.8, 20, 150, 500)
				chunks(c, h.x, c.y - 6, 18, BRAIN)
				mistAt(c, h.x, c.y - 6, 4, 8)
				Fx.snd("boom", 0.6)
				smash(c, 30, "#a0101c", 0.45)
				c.hooks.banner("CURB STOMP")
				decal(c, h.x, c.y + 1, 24)
				decal(c, h.x - 36, c.y + 1, 13)
				decal(c, h.x + 36, c.y + 1, 13)
			end,
		},
		{
			2.25,
			function(c, self)
				local h = self:lying(c)[1]
				gush(c, h.x, c.y - 4, -PI / 2, 1.3, 26, 150, 500)
				chunks(c, h.x, c.y - 5, 6, BRAIN)
				smash(c, 18)
			end,
		},
		{
			2.75,
			function(c, self)
				c.hooks.rag(self:lying(c), { noHead = true, neckStump = true })
			end,
		},
	},
}

---------------------------------------------------------------- v14: six more (the web version has the same six, timed the same)
local function onSpine(V, k)
	return { x = V[2].x + (V[3].x - V[2].x) * k, y = V[2].y + (V[3].y - V[2].y) * k }
end
-- eased keyframes: {{t, value}, ...}; a value is a number or {x, y}
local function keyAt(K, t)
	if t <= K[1][1] then
		return K[1][2]
	end
	for i = 2, #K do
		if t <= K[i][1] then
			local a, b = K[i - 1], K[i]
			local s = ez((t - a[1]) / (b[1] - a[1]))
			if type(a[2]) == "table" then
				return { lrp(a[2][1], b[2][1], s), lrp(a[2][2], b[2][2], s) }
			end
			return lrp(a[2], b[2], s)
		end
	end
	return K[#K][2]
end
-- a sagging rope from A to B (guts), never below the floor
local function ropePts(A, B, len, n, floor)
	local d = math.sqrt((B.x - A.x) ^ 2 + (B.y - A.y) ^ 2)
	local sag = math.max(3, (len - d) * 0.5)
	local out = {}
	for i = 0, n do
		local u = i / n
		table.insert(out, { x = lrp(A.x, B.x, u), y = math.min(floor, lrp(A.y, B.y, u) + math.sin(u * PI) * sag) })
	end
	return out
end
local function swoosh(n, a0, a1)
	for i = 0, 5 do
		local A, B = lrp(a0, a1, i / 6), lrp(a0, a1, (i + 1) / 6)
		Fx.line(n.x + math.cos(A) * 60, n.y + math.sin(A) * 60, n.x + math.cos(B) * 60, n.y + math.sin(B) * 60, "#e6ecf4", 4, 0.05, 0.6)
	end
end
local function neckStumpAt(V, c)
	local dx, dy = V[2].x - V[3].x, V[2].y - V[3].y
	local d = math.sqrt(dx * dx + dy * dy)
	if d < 0.01 then
		d = 1
	end
	Gore.stump(V[2].x, V[2].y - 3, dx / d, dy / d, 1, c.vCol)
end

-- 7. DECAPITATED
M.decap = {
	conv = 2.6,
	blade = true,
	vPose = function(self, c, t)
		local J = pz(vDazed(c, math.min(t, 1.0)))
		if t > 1.0 then
			J = rotJ(J, c.x, c.y, c.f * 1.45 * ez(sg(t, 1.9, 2.6))) -- stands a moment, then topples away
		end
		return J
	end,
	-- the head flies off, lands and rolls a little
	headAt = function(self, c, t)
		local V = pz(vDazed(c, 1.0))
		local x0, y0, T = V[1].x, V[1].y, math.max(0, t - 1.0)
		if c.hgy == nil then
			local gb = World.groundBelow(x0 + c.f * 95, y0, 700)
			c.hgy = gb and gb.y or c.y + 600
		end
		local gy, vx, vy, gr = c.hgy - 10, c.f * 70, -300, 1100
		local tl = (-vy + math.sqrt(vy * vy + 2 * gr * math.max(0, gy - y0))) / gr
		if T < tl then
			return x0 + vx * T, y0 + vy * T + 0.5 * gr * T * T, c.f * T * 13
		end
		local r = math.min(T - tl, 0.5)
		local roll = c.f * 70 * (r - r * r)
		return x0 + vx * tl + roll, gy, c.f * (tl * 13 + math.abs(roll) / 10.6)
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local wind, sl, rec = ez(sg(t, 0.45, 0.9)), ez(sg(t, 0.9, 1.0)), ez(sg(t, 1.6, 2.3))
		local hand = { lrp(n.x + 4 * f, n.x - 14 * f, wind), lrp(n.y + 22, n.y - 16, wind) }
		local a = lrp(0.9, -2.9, wind)
		if sl > 0 then
			hand = { lrp(n.x - 14 * f, n.x + 24 * f, sl), lrp(n.y - 16, n.y - 2, sl) }
			a = lrp(-2.9, -0.05, sl)
			o.lean = 3 * sl
		end
		if rec > 0 then
			hand = { lrp(n.x + 24 * f, n.x + 6 * f, rec), lrp(n.y - 2, n.y + 20, rec) }
			a = lrp(-0.05, 1.0, rec)
			o.lean = 3 * (1 - rec)
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o), aW(f, a)
	end,
	draw = function(self, c, t, out)
		local K, ka = self:kPose(c, t)
		out.K, out.kw = K, { blade = ka }
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V = V
			if t >= 1.0 then
				out.vOpt = { noHead = true }
				neckStumpAt(V, c)
			end
		end
		if t >= 1.0 then
			local hx, hy, ha = self:headAt(c, t)
			Gore.head("full", hx, hy, ha, c.vBody, -c.f)
		end
		if t > 0.9 and t < 1.06 then
			swoosh(K[2], aW(c.f, -2.9), ka)
		end
	end,
	remains = function(self, c)
		local hx, hy, ha = self:headAt(c, 9)
		Gore.head("full", hx, hy, ha, c.vBody, -c.f)
	end,
	fx = function(self, c, t, dt)
		if t > 1.0 and t < self.conv then
			local V = self:vPose(c, t)
			local a = math.atan2(V[2].y - V[3].y, V[2].x - V[3].x)
			local p = (0.5 + 0.5 * math.sin(t * 12)) ^ 2
			stream(c, V[2].x, V[2].y - 3, a, 0.3, 150 * p * (1 - sg(t, 1.0, 2.6)) + 12, 250, 650, dt)
		end
		if t > 1.0 and t < 3.2 then
			local hx, hy = self:headAt(c, t)
			stream(c, hx, hy + 8, PI / 2, 0.6, 25, 20, 90, dt)
		end
	end,
	ev = {
		{
			0.95,
			function(c, self)
				local V = pz(vDazed(c, 0.95))
				gush(c, V[2].x, V[2].y - 4, c.f > 0 and 0 or PI, 0.3, 26, 300, 800)
				Fx.snd("slash")
				View.addShake(16)
				c.hooks.flash("#ffffff", 0.25)
			end,
		},
		{
			1.05,
			function(c, self)
				local V = pz(vDazed(c, 1.0))
				gush(c, V[2].x, V[2].y - 4, -PI / 2, 0.8, 40, 250, 700)
				mistAt(c, V[2].x, V[2].y - 6, 3, 8)
				Fx.snd("die")
				c.hooks.banner("DECAPITATED")
			end,
		},
		{
			2.06,
			function(c, self)
				local hx = self:headAt(c, 2.06)
				Fx.snd("hurt")
				View.addShake(6)
				decal(c, hx, c.hgy + 1, 12)
			end,
		},
		{
			2.6,
			function(c, self)
				c.hooks.rag(self:vPose(c, 2.6), { noHead = true, neckStump = true })
			end,
		},
	},
}

-- 8. EXECUTED
M.exec = {
	conv = 3.0,
	gun = true,
	vPose = function(self, c, t)
		local o = vKneel(c, t, ez(sg(t, 0.4, 0.85)))
		local bow = ez(sg(t, 1.0, 1.5))
		o.head = { 3 * bow, -12.6 + bow }
		o.lean = (o.lean or 0) + 2 * bow
		if t > 2.2 then
			o.lean -= 6 * (1 - sg(t, 2.2, 2.32)) -- snapped back by the shot
		end
		local J = pz(o)
		if t > 2.25 then
			J = rotJ(J, J[10].x, c.y - 1, c.f * 1.35 * ez(sg(t, 2.3, 2.95)))
		end
		return J
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local rest = { n.x + 6 * f, n.y + 20 }
		local V0 = self:vPose(c, math.min(t, 2.19))
		local tgt = { V0[1].x - f * 15, V0[1].y + 1 }
		local up = ez(sg(t, 0.9, 1.5))
		local hand = { lrp(rest[1], tgt[1], up), lrp(rest[2], tgt[2], up) }
		local a = lrp(0.5, math.atan2(V0[1].y - hand[2], (V0[1].x - hand[1]) * f), up)
		if t > 1.5 and t < 2.2 then
			hand[2] += math.sin(t * 23) * 0.6
		end
		if t > 2.2 then
			local kick, away = math.max(0, 1 - (t - 2.2) * 6), ez(sg(t, 2.8, 3.4))
			a -= kick * 0.7
			hand = { hand[1] - f * kick * 3, hand[2] - kick * 4 }
			hand = { lrp(hand[1], rest[1], away), lrp(hand[2], rest[2], away) }
			a = lrp(a, 0.5, away)
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o), aW(f, a)
	end,
	draw = function(self, c, t, out)
		local K, ga = self:kPose(c, t)
		out.K, out.kw = K, { aim = ga }
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V = V
			if t >= 2.2 then
				out.vOpt = { noHead = true }
				Gore.head("top", V[1].x, V[1].y, headFrame(V[1].x, V[1].y, V[2].x, V[2].y), c.vBody, -c.f, c.vCol, t)
			end
		end
	end,
	fx = function(self, c, t, dt)
		if t > 2.2 and t < self.conv then
			local V = self:vPose(c, t)
			local a = math.atan2(V[1].y - V[2].y, V[1].x - V[2].x)
			stream(c, V[1].x, V[1].y, a, 0.4, 90 * (1 - sg(t, 2.2, 3.0)) + 10, 120, 420, dt)
		end
	end,
	ev = {
		{
			1.55,
			function(c)
				Fx.snd("button")
			end,
		},
		{
			2.2,
			function(c, self)
				local V = self:vPose(c, 2.19)
				local x, y, back = V[1].x, V[1].y, c.f > 0 and 0 or PI
				local K, ga = self:kPose(c, 2.2)
				Fx.light(K[7].x + math.cos(ga) * 22, K[7].y + math.sin(ga) * 22, 16, "#ffd080", 0.06, 5)
				gush(c, x, y, back, 0.45, 60, 300, 900)
				chunks(c, x, y, 18, BRAIN)
				mistAt(c, x + c.f * 10, y, 4, 9)
				Fx.snd("shot", 1.4)
				Fx.snd("boom", 0.5)
				View.addShake(28)
				c.hooks.flash("#ffe0b0", 0.5)
				c.hooks.banner("EXECUTED")
				decal(c, c.x + c.f * 40, c.y + 1, 18)
			end,
		},
		{
			3.0,
			function(c, self)
				c.hooks.rag(self:vPose(c, 3.0), { noHead = true, neckStump = true })
			end,
		},
	},
}

-- 9. IMPALED
M.impale = {
	conv = 3.1,
	blade = true,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local back, th, lift = ez(sg(t, 0.45, 0.85)), ez(sg(t, 0.85, 0.95)), ez(sg(t, 1.4, 2.3))
		local fl, rec = ez(sg(t, 2.85, 3.1)), ez(sg(t, 3.4, 4.0))
		local hand, a = { n.x + 4 * f, n.y + 22 }, 0.9
		if back > 0 then
			hand = { lrp(hand[1], n.x - 10 * f, back), lrp(hand[2], n.y + 16, back) }
			a = lrp(0.9, 0, back)
		end
		if th > 0 then
			hand = { lrp(n.x - 10 * f, n.x + 18 * f, th), n.y + 16 }
			a = 0
			o.lean = 5 * th
		end
		if lift > 0 then
			hand = { lrp(n.x + 18 * f, n.x + 12 * f, lift), lrp(n.y + 16, n.y - 8, lift) }
			a = lrp(0, -0.9, lift)
			o.lean = 5 - 8 * lift
		end
		if t > 2.3 and t < 2.85 then
			hand[2] += math.sin(t * 9) * 1.2
		end
		if fl > 0 then
			hand = { lrp(n.x + 12 * f, n.x + 22 * f, fl), lrp(n.y - 8, n.y + 6, fl) }
			a = lrp(-0.9, 0.5, fl)
			o.lean = -3 + 6 * fl
		end
		if rec > 0 then
			hand = { lrp(n.x + 22 * f, n.x + 6 * f, rec), lrp(n.y + 6, n.y + 20, rec) }
			a = lrp(0.5, 1.0, rec)
			o.lean = 3 * (1 - rec)
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o), aW(f, a)
	end,
	vPose = function(self, c, t)
		local o = vDazed(c, t)
		local hit = sg(t, 0.9, 1.0)
		o.lean = (o.lean or 0) + 4 * hit
		o.head = { 2 * hit, -12.4 + hit }
		local S = pz(o)
		if t < 1.4 then
			return S
		end
		-- carried on the blade: the body hangs from the chest, which sits on the blade
		local vf, hy = o.f, o.y - 37
		local h = merge(merge({}, o), {
			lean = 2,
			head = { 4, -11 },
			hB = { o.x - vf * 2, hy + 4 },
			hF = { o.x + vf * 3, hy + 6 },
			fB = { o.x - vf * 3, o.y + 2 },
			fF = { o.x + vf * 4, o.y + 1 },
		})
		local J = pz(h)
		local ch = onSpine(J, 0.33)
		local K, ka = self:kPose(c, t)
		local Px, Py = K[7].x + math.cos(ka) * 30, K[7].y + math.sin(ka) * 30
		local sway = math.sin(t * 4) * 0.12 + c.f * 0.6 * ez(sg(t, 2.85, 3.1))
		local moved = {}
		for i, q in J do
			moved[i] = { x = q.x - ch.x + Px, y = q.y - ch.y + Py }
		end
		return lerpJ(S, rotJ(moved, Px, Py, sway), ez(sg(t, 1.4, 1.7)))
	end,
	draw = function(self, c, t, out)
		local K, ka = self:kPose(c, t)
		out.K, out.kw = K, { blade = ka }
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V = V
			if t > 0.93 then
				local h = onSpine(V, 0.33)
				Gore.hole(h.x, h.y, c.vCol)
			end
		end
	end,
	fx = function(self, c, t, dt)
		if t > 0.95 and t < self.conv then
			local h = onSpine(self:vPose(c, t), 0.33)
			stream(c, h.x, h.y, PI / 2, 0.5, 45, 20, 90, dt)
			if t > 1.5 then
				local K, ka = self:kPose(c, t)
				stream(c, K[7].x + math.cos(ka) * 50, K[7].y + math.sin(ka) * 50, PI / 2, 0.3, 20, 10, 50, dt)
			end
		end
	end,
	ev = {
		{
			0.93,
			function(c, self)
				local h = onSpine(self:vPose(c, 0.93), 0.33)
				gush(c, h.x + c.f * 10, h.y, c.f > 0 and 0 or PI, 0.35, 40, 300, 800)
				mistAt(c, h.x + c.f * 14, h.y, 3, 8)
				Fx.snd("slash")
				Fx.snd("punch")
				View.addShake(18)
				c.hooks.flash("#a0101c", 0.3)
			end,
		},
		{
			1.5,
			function(c)
				Fx.snd("die")
				c.hooks.banner("IMPALED")
			end,
		},
		{
			2.3,
			function(c, self)
				local h = onSpine(self:vPose(c, 2.3), 0.33)
				View.addShake(8)
				decal(c, h.x, c.y + 1, 14)
			end,
		},
		{
			3.1,
			function(c, self)
				c.hooks.rag(self:vPose(c, 3.1), { hole = true, vel = { c.f * 320, -160 } })
			end,
		},
	},
}

-- 10. DISARMED
-- after the rip: the arm's angle (facing frame) and the fist's offset from the killer's neck
local ARM_A = { { 1.3, 0 }, { 1.75, -2.4 }, { 1.95, -0.5 }, { 2.2, 0.4 }, { 2.4, -2.4 }, { 2.55, 0.25 }, { 2.9, 1.5 } }
local ARM_H = {
	{ 1.3, { 18, 10 } },
	{ 1.75, { -8, -26 } },
	{ 1.95, { 14, -2 } },
	{ 2.2, { 10, 6 } },
	{ 2.4, { -8, -26 } },
	{ 2.55, { 16, 10 } },
	{ 2.9, { 10, 18 } },
}
M.armrip = {
	conv = 3.4,
	vPose = function(self, c, t)
		local o = vDazed(c, t)
		local vf = -c.f
		local n = neckOf(o)
		local reach, pull = ez(sg(t, 0.55, 0.9)), ez(sg(t, 0.9, 1.3))
		local h1 = sg(t, 1.9, 2.0) * (1 - sg(t, 2.0, 2.4))
		local kneel = ez(sg(t, 2.0, 2.4))
		if t < 1.3 then
			o.hF = { lrp(n.x + vf * 4, n.x + vf * 20, reach) + vf * 4 * pull, lrp(n.y + 25, n.y + 10, reach) }
			o.lean = (o.lean or 0) + 4 * pull
		end
		if kneel > 0 then
			local k = vKneel(c, t, kneel)
			o.crouch, o.fB, o.fF = k.crouch, k.fB, k.fF
		end
		o.head = { -4 * h1, -12.6 + 2 * h1 }
		o.lean = (o.lean or 0) - 5 * h1
		local J = pz(o)
		if t >= 1.3 then
			J[6] = { x = J[2].x, y = J[2].y + 3 }
			J[7] = { x = J[2].x + 0.5, y = J[2].y + 3.5 }
		end
		if t > 2.55 then
			J = rotJ(J, J[10].x, c.y - 1, c.f * 1.4 * ez(sg(t, 2.55, 3.2)))
		end
		return J
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local n = neckOf(o)
		local hand
		if t < 1.3 then
			local V = self:vPose(c, t)
			local r = ez(sg(t, 0.55, 0.9))
			hand = { lrp(n.x + 4 * f, V[7].x, r), lrp(n.y + 22, V[7].y, r) }
			o.lean = -5 * ez(sg(t, 0.9, 1.3))
		elseif t < 2.9 then
			local d = keyAt(ARM_H, t)
			hand = { n.x + d[1] * f, n.y + d[2] }
		else
			local s = ez(sg(t, 2.9, 3.3))
			hand = { n.x + lrp(10, 4, s) * f, n.y + lrp(18, 22, s) }
		end
		o.hF = hand
		o.hB = { n.x - 6 * f, n.y + 20 }
		return pz(o)
	end,
	-- the torn arm: wrist (in the fist until dropped), elbow, shoulder
	armAt = function(self, c, t)
		local f = c.f
		if t < 2.9 then
			local K = self:kPose(c, t)
			local a = aW(f, keyAt(ARM_A, t))
			local w = { x = K[7].x, y = K[7].y }
			return w, { x = w.x + math.cos(a) * 13, y = w.y + math.sin(a) * 13 }, { x = w.x + math.cos(a) * 26, y = w.y + math.sin(a) * 26 }
		end
		local w0 = self:armAt(c, 2.899)
		local s = ez(sg(t, 2.9, 3.25))
		local a = lrp(aW(f, 1.5), aW(f, 0.05), s)
		local w = { x = w0.x, y = lrp(w0.y, c.y - 3, s) }
		return w,
			{ x = w.x + math.cos(a) * 13, y = math.min(c.y - 3, w.y + math.sin(a) * 13) },
			{ x = w.x + math.cos(a) * 26, y = math.min(c.y - 3, w.y + math.sin(a) * 26) }
	end,
	draw = function(self, c, t, out)
		out.K = self:kPose(c, t)
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V = V
			if t >= 1.3 then
				Gore.stump(V[2].x, V[2].y + 3, -c.f, 0, 0.9, c.vCol)
				local w, e, s = self:armAt(c, t)
				Gore.seg(w.x, w.y, e.x, e.y, 5.5, c.vBody, 0.2)
				Gore.seg(e.x, e.y, s.x, s.y, 5.5, c.vBody, 0.2)
				Gore.ball(e.x, e.y, 2.9, c.vBody, 0.2)
				Gore.stump(s.x, s.y, s.x - e.x, s.y - e.y, 0.8, c.vCol)
			end
		end
	end,
	fx = function(self, c, t, dt)
		if t > 1.3 and t < self.conv then
			local V = self:vPose(c, t)
			stream(c, V[2].x, V[2].y + 3, c.f > 0 and PI or 0, 0.6, 70 * (1 - sg(t, 1.3, 3.4)) + 8, 80, 300, dt)
			local _, _, s = self:armAt(c, t)
			stream(c, s.x, s.y, PI / 2, 0.5, 22, 20, 80, dt)
		end
	end,
	ev = {
		{
			0.9,
			function(c)
				Fx.snd("punch")
				View.addShake(6)
			end,
		},
		{
			1.3,
			function(c, self)
				local V = self:vPose(c, 1.3)
				local x, y = V[2].x, V[2].y + 3
				gush(c, x, y, c.f > 0 and PI or 0, 0.6, 40, 200, 700)
				mistAt(c, x, y, 3, 8)
				smash(c, 22, "#a0101c", 0.35)
				Fx.snd("die")
				c.hooks.banner("DISARMED")
				decal(c, c.x - c.f * 10, c.y + 1, 14)
			end,
		},
		{
			1.95,
			function(c, self)
				local V = self:vPose(c, 1.95)
				gush(c, V[1].x, V[1].y, c.f > 0 and 0 or PI, 0.6, 20, 200, 500)
				Fx.snd("punch")
				View.addShake(14)
			end,
		},
		{
			2.55,
			function(c, self)
				local V = self:vPose(c, 2.55)
				gush(c, V[1].x, V[1].y, -PI / 2, 0.9, 26, 200, 600)
				chunks(c, V[1].x, V[1].y, 6, { "#8a0d18", "#5e0a12", "#c8323e" })
				smash(c, 20)
			end,
		},
		{
			3.25,
			function(c)
				Fx.snd("hurt")
			end,
		},
		{
			3.4,
			function(c, self)
				local w, e, s = self:armAt(c, 3.4)
				-- the torn arm on the floor becomes the rag's loose piece
				c.hooks.rag(self:vPose(c, 3.4), {
					cut = 5,
					tweak = function(rag)
						local P = rag.pts
						for i, q in { [#P] = s, [6] = e, [7] = w } do
							P[i].x, P[i].y, P[i].px, P[i].py = q.x, q.y, q.x, q.y
						end
					end,
				})
			end,
		},
	},
}

-- 11. NECK SNAP
M.snap = {
	conv = 2.5,
	vPose = function(self, c, t)
		local o = vDazed(c, t)
		local lift = ez(sg(t, 0.6, 1.0))
		local limp = ez(sg(t, 1.5, 2.1)) * (1 - ez(sg(t, 2.0, 2.4)))
		o.head = { 1 - 2 * lift, -12.6 - 1.5 * lift }
		o.lean = (o.lean or 0) + 2 * lift
		if t > 1.32 then
			o.head = { -1, -12 + 2 * ez(sg(t, 1.32, 1.6)) }
		end
		if limp > 0 then
			local k = vKneel(c, t, limp)
			o.crouch, o.fB, o.fF = k.crouch, k.fB, k.fF
			local hy = o.y - 37 + k.crouch
			o.hB, o.hF = { o.x - o.f * 2, hy + 8 }, { o.x + o.f * 2, hy + 10 }
		end
		local J = pz(o)
		if t > 2.0 then
			J = rotJ(J, c.x, c.y - 1, c.f * 1.4 * ez(sg(t, 2.0, 2.5))) -- crumples away
		end
		return J
	end,
	headAng = function(self, c, t, V)
		return headFrame(V[1].x, V[1].y, V[2].x, V[2].y) - c.f * ez(sg(t, 1.2, 1.32)) * 0.9
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		o.x -= f * 10 * ez(sg(t, 1.8, 2.3))
		local n = neckOf(o)
		local H = self:vPose(c, math.min(t, 1.7))[1]
		local grab, tw, let = ez(sg(t, 0.5, 0.85)), ez(sg(t, 1.2, 1.32)), ez(sg(t, 1.7, 2.2))
		local hB = { lrp(n.x - 4 * f, H.x - f * 9, grab), lrp(n.y + 22, H.y + 3, grab) }
		local hF = { lrp(n.x + 4 * f, H.x + f * 2, grab), lrp(n.y + 22, H.y - 9, grab) }
		if tw > 0 then
			hF[2] += 10 * tw
			hB[2] -= 8 * tw
		end
		if let > 0 then
			hB = { lrp(hB[1], n.x - 4 * f, let), lrp(hB[2], n.y + 22, let) }
			hF = { lrp(hF[1], n.x + 4 * f, let), lrp(hF[2], n.y + 22, let) }
		end
		o.hB, o.hF = hB, hF
		o.lean = 2 * grab - 2 * let
		return pz(o)
	end,
	draw = function(self, c, t, out)
		out.K = self:kPose(c, t)
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V, out.vOpt = V, { noHead = true }
			Gore.head("full", V[1].x, V[1].y, self:headAng(c, t, V), c.vBody, t >= 1.26 and c.f or -c.f)
		end
	end,
	fx = function(self, c, t, dt)
		if t > 1.3 and t < self.conv then
			local V = self:vPose(c, t)
			stream(c, V[1].x, V[1].y + 6, PI / 2, 0.3, 10, 10, 40, dt)
		end
	end,
	ev = {
		{
			0.85,
			function(c)
				Fx.snd("hurt")
			end,
		},
		{
			1.26,
			function(c, self)
				local V = self:vPose(c, 1.26)
				gush(c, V[1].x, V[1].y + 8, PI / 2, 0.5, 6, 40, 120)
				smash(c, 20, "#ffffff", 0.2)
				Fx.snd("punch")
				c.hooks.banner("NECK SNAP")
			end,
		},
		{
			2.5,
			function(c, self)
				c.hooks.rag(self:vPose(c, 2.5), {})
			end,
		},
	},
}

-- 12. EVISCERATED
M.gut = {
	conv = 3.3,
	vPose = function(self, c, t)
		local o = vDazed(c, t)
		local hit = ez(sg(t, 0.85, 1.0))
		local knees = ez(sg(t, 2.0, 2.5)) * (1 - ez(sg(t, 2.6, 3.0)))
		o.lean = (o.lean or 0) + 7 * hit
		o.head = { 3 * hit, -12 + hit }
		if knees > 0 then
			local k = vKneel(c, t, knees)
			o.crouch, o.fB, o.fF = k.crouch, k.fB, k.fF
		end
		local n = neckOf(o)
		local hy = o.y - 37 + (o.crouch or 0)
		-- clutching the belly
		o.hB = { lrp(n.x - 3 * o.f, o.x + o.f * 6, hit), lrp(n.y + 25, hy - 4, hit) }
		o.hF = { lrp(n.x + 4 * o.f, o.x + o.f * 8, hit), lrp(n.y + 25, hy - 2, hit) }
		local J = pz(o)
		if t > 2.6 then
			J = rotJ(J, c.x, c.y - 1, c.f * 1.45 * ez(sg(t, 2.6, 3.25))) -- topples back
		end
		return J
	end,
	kPose = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		o.x -= f * 18 * ez(sg(t, 2.0, 2.6))
		local n = neckOf(o)
		local B = onSpine(self:vPose(c, math.min(t, 1.4)), 0.72)
		local back, pun = ez(sg(t, 0.55, 0.85)), ez(sg(t, 0.85, 0.95))
		local out, drop = ez(sg(t, 1.4, 2.6)), ez(sg(t, 2.9, 3.2))
		local hand = { n.x + 4 * f, n.y + 22 }
		if back > 0 then
			hand = { lrp(hand[1], n.x - 10 * f, back), lrp(hand[2], n.y + 18, back) }
		end
		if pun > 0 then
			hand = { lrp(n.x - 10 * f, B.x + 2 * f, pun), lrp(n.y + 18, B.y, pun) }
			o.lean = 4 * pun
		end
		if t > 0.95 and t < 1.4 then
			hand = { B.x + 2 * f + math.sin(t * 30) * 1.5, B.y }
		end
		if out > 0 then
			hand = { lrp(B.x, n.x + 6 * f, out), lrp(B.y, n.y + 6, out) - math.sin(out * PI) * 14 }
			o.lean = 4 - 9 * out
		end
		if drop > 0 then
			hand = { lrp(hand[1], n.x + 4 * f, drop), lrp(hand[2], n.y + 22, drop) }
		end
		o.hF = hand
		o.hB = { n.x - 4 * f, n.y + 22 }
		return pz(o)
	end,
	rope = function(self, c, t)
		local A = onSpine(self:vPose(c, math.min(t, self.conv)), 0.72)
		local B
		if t < 2.9 then
			local K = self:kPose(c, t)
			B = { x = K[7].x, y = K[7].y + 2 }
		else
			local K0 = self:kPose(c, 2.9)
			B = { x = K0[7].x, y = lrp(K0[7].y + 2, c.y - 3, ez(sg(t, 2.9, 3.2))) }
		end
		return ropePts(A, B, 80, 12, c.y - 3)
	end,
	draw = function(self, c, t, out)
		out.K = self:kPose(c, t)
		if t < self.conv then
			local V = self:vPose(c, t)
			out.V = V
			if t > 0.93 then
				local b = onSpine(V, 0.72)
				Gore.hole(b.x, b.y, c.vCol)
			end
		end
		if t > 1.4 and Fx.gore > 0 then
			Gore.drawGuts(self:rope(c, t), 0)
		end
	end,
	remains = function(self, c)
		if Fx.gore > 0 then
			Gore.drawGuts(self:rope(c, 9), 0)
		end
	end,
	fx = function(self, c, t, dt)
		if t > 0.95 and t < self.conv then
			local b = onSpine(self:vPose(c, t), 0.72)
			stream(c, b.x, b.y, PI / 2, 0.5, 50 * (1 - sg(t, 0.95, 3.3)) + 8, 30, 150, dt)
		end
		if t > 1.4 and t < 3.6 and math.random() < dt * 25 then
			local P = self:rope(c, t)
			local q = P[math.random(1, #P)]
			Fx.blood(q.x, q.y, rand(-0.3, 0.3), 1, c.vCol, 1, rand(10, 40))
		end
	end,
	ev = {
		{
			0.93,
			function(c, self)
				local b = onSpine(self:vPose(c, 0.93), 0.72)
				gush(c, b.x, b.y, c.f > 0 and 0 or PI, 0.5, 30, 200, 600)
				Fx.snd("punch")
				View.addShake(16)
				c.hooks.flash("#a0101c", 0.25)
			end,
		},
		{
			1.45,
			function(c, self)
				local b = onSpine(self:vPose(c, 1.45), 0.72)
				gush(c, b.x, b.y, c.f > 0 and PI or 0, 0.6, 30, 150, 450)
				mistAt(c, b.x, b.y, 3, 8)
				Fx.snd("die")
				View.addShake(10)
				c.hooks.banner("EVISCERATED")
			end,
		},
		{
			3.2,
			function(c, self)
				local K0 = self:kPose(c, 2.9)
				Fx.snd("hurt")
				decal(c, K0[7].x, c.y + 1, 14)
			end,
		},
		{
			3.3,
			function(c, self)
				c.hooks.rag(self:vPose(c, 3.3), { hole = true })
			end,
		},
	},
}

---------------------------------------------------------------- running one
local cur = nil
local remains = {} -- moves whose leftovers stay on the floor until the next stage

-- c: v, k, mi, x, y, f, kx0, ky0, view, vCol (blood), vBody, kBody, hooks {flash, banner, rag(J, opt), done}
function Cine.start(c)
	local def = CM.LIST[c.mi] or CM.LIST[1]
	c.def = def
	c.move = M[def.id]
	c.kx = c.x - c.f * def.off
	c.t = 0
	c.evI = 1
	c.converted = false
	cur = c
	Fx.snd("slash", 0.6, 0.6)
	Gore.dropChain("sp" .. c.v)
	Gore.dropChain("gu" .. c.v .. "0")
	Gore.dropChain("gu" .. c.v .. "1")
end

function Cine.active()
	return cur
end

function Cine.stop()
	cur = nil
end

function Cine.clearRemains()
	table.clear(remains)
end

-- which weapon the killer holds in this move ("blade", "gun" or nil)
function Cine.weaponKind(mi)
	local def = CM.LIST[mi] or CM.LIST[1]
	local mv = M[def.id]
	return mv.blade and "blade" or mv.gun and "gun" or nil
end

-- call between Gore.begin and Gore.finish. Returns {V, vOpt, K, kw, cam} while a cutscene runs.
function Cine.update(dt)
	for _, r in remains do
		r.move:remains(r)
	end
	local c = cur
	if not c then
		return nil
	end
	c.t += dt
	local t = math.min(c.t, c.def.dur)
	local mv = c.move
	while mv.ev[c.evI] and mv.ev[c.evI][1] <= t do
		mv.ev[c.evI][2](c, mv)
		c.evI += 1
	end
	if mv.fx then
		mv:fx(c, t, dt)
	end
	local out = {}
	mv:draw(c, t, out)
	if t >= mv.conv then
		out.V = nil -- the victim is a ragdoll now
	end
	-- a tight close-up, easing out at the end
	local kx = CM.kPos(c, t)
	local o2 = sg(t, c.def.dur - 0.5, c.def.dur)
	local vp = workspace.CurrentCamera.ViewportSize
	local zoom = math.clamp(vp.Y / 160, 2, 5) * (1 - o2 * 0.35) * (1 + sg(t, 1.0, c.def.dur - 0.6) * 0.12)
	local w = vp.X / zoom * 1.15 -- the same framing as the web version (about 160 px of world tall)
	out.cam = { x = (kx + c.x) / 2, y = c.y - (c.def.id == "stomp" and 30 or 52), w = math.clamp(w, 260, 900), k = t < 0.3 and 7 or 4.5 }
	if c.t >= c.def.dur then
		cur = nil
		if mv.remains then
			table.insert(remains, c)
		end
		c.hooks.done(c)
	end
	return out
end

return Cine

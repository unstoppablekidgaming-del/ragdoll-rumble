--!nocheck
-- Finisher cutscenes: on the round's last kill the server pins the killer and every screen plays a short,
-- hand-animated move in close-up. Bodies always stay in one piece; blood is the victim's colour and follows
-- the gore setting. The posed victim becomes a normal ragdoll at the end.
local RS = game:GetService("ReplicatedStorage")
local Shared = RS:WaitForChild("Shared")
local Core = require(Shared.Sim.Core)
local CM = require(Shared.Sim.CineMoves)
local Fx = require(script.Parent.Fx)
local View = require(script.Parent.View)

local ez, sg, ik2 = CM.ez, CM.sg, Core.ik2
local PI = math.pi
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

local function neckOf(o)
	return (o.x + (o.lean or 0) * o.f), (o.y - 37 + (o.crouch or 0) - 25)
end

-- turn a pose around (px, py), then shift it
local function rotJ(J, px, py, a, dx, dy)
	local c, s = math.cos(a), math.sin(a)
	local out = {}
	for i, q in J do
		out[i] = { x = px + (q.x - px) * c - (q.y - py) * s + (dx or 0), y = py + (q.x - px) * s + (q.y - py) * c + (dy or 0) }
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

-- flat on the ground; dir = the side the head is on
local function lying(x, y, dir)
	local J = {}
	local P = {
		{ 34, -6 }, -- head
		{ 22, -5 }, -- neck
		{ -4, -4 }, -- hip
		{ 14, -12 }, -- far elbow
		{ 4, -4 }, -- far hand
		{ 26, -2 }, -- near elbow
		{ 36, -3 }, -- near hand
		{ -18, -14 }, -- far knee
		{ -34, -3 }, -- far foot
		{ -22, -4 }, -- near knee
		{ -40, -2 }, -- near foot
	}
	for i, q in P do
		J[i] = { x = x + q[1] * dir, y = y + q[2] }
	end
	return J
end

-- the victim, dazed and swaying, facing the killer
local function vDazed(c, t, extra)
	local vf = -c.f
	local sw = math.sin(t * 3.1) * 1.6
	local o = { x = c.x, y = c.y, f = vf, lean = -2 + sw, head = { 1 + sw * 0.3, -12.6 } }
	if extra then
		for k, v in extra do
			o[k] = v
		end
	end
	return o
end
local function vKneel(c, t, s)
	local o = vDazed(c, t)
	local vf = -c.f
	o.crouch = 19 * s
	o.fB = { c.x - vf * 17 * s - vf * 7 * (1 - s), c.y }
	o.fF = { c.x - vf * 12 * s + vf * 9 * (1 - s), c.y }
	return o
end
-- the killer dashing into place (with running legs)
local function kBase(c, t)
	local x, y, s = CM.kPos(c, t)
	local f = c.f
	local b = { x = x, y = y, f = f }
	if s < 1 then
		local ph = t * 16
		b.fB = { x - 7 * f + math.sin(ph) * 10 * f, y - math.max(0, math.cos(ph)) * 8 }
		b.fF = { x + 9 * f - math.sin(ph) * 10 * f, y - math.max(0, -math.cos(ph)) * 8 }
	end
	return b
end

---------------------------------------------------------------- shared effects
local function gush(c, x, y, ang, spread, n, speed)
	Fx.blood(x, y, math.cos(ang), math.sin(ang), c.vCol, n, speed or 500)
	if spread > 0.5 then
		Fx.blood(x, y, math.cos(ang + spread * 0.6), math.sin(ang + spread * 0.6), c.vCol, n * 0.5, (speed or 500) * 0.8)
		Fx.blood(x, y, math.cos(ang - spread * 0.6), math.sin(ang - spread * 0.6), c.vCol, n * 0.5, (speed or 500) * 0.8)
	end
end
local function impact(c, x, y, shake, col)
	View.addShake(shake)
	Fx.ring(x, y, 50 + shake * 3, col or "#ffffff", 0.3, 5)
	Fx.light(x, y, 18, col or "#ffffff", 0.12, 5)
	Fx.sparks(x, y, -PI / 2, PI, 10, "#ffffff", 200, 600, 0.25)
	if c.hooks.flash then
		c.hooks.flash(col or "#ffffff", 0.35)
	end
end
local function thud(c, x)
	Fx.dust(x, c.y - 2, 10)
	Fx.snd("crush", 0.9, 0.7)
	View.addShake(8)
end

---------------------------------------------------------------- the moves
local MOVES = {}

-- uppercut: wind down, launch them into the air with a spin
MOVES.uppercut = {
	land = 1.65,
	victim = function(self, c, t)
		local f = c.f
		if t < 0.92 then
			return pz(vDazed(c, t))
		end
		local tt = math.min(t - 0.92, 0.73)
		local dy = -950 * tt + 1300 * tt * tt
		local u = tt / 0.73
		local o = vDazed(c, t, { hB = { c.x + f * 8, c.y - 110 }, hF = { c.x + f * 14, c.y - 100 }, head = { -4, -12 } })
		local J = rotJ(pz(o), c.x, c.y - 37, f * 2.5 * PI * u, f * 120 * u, dy)
		if t < self.land then
			return J
		end
		local L = lying(c.x + f * 120, c.y, f)
		local k = ez(sg(t, self.land, self.land + 0.18))
		local bounce = math.sin(PI * sg(t, self.land + 0.18, self.land + 0.4)) * 10
		local R = lerpJ(J, L, k)
		for _, q in R do
			q.y -= bounce
		end
		return R
	end,
	killer = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local wind = ez(sg(t, 0.5, 0.85))
		local hit = ez(sg(t, 0.85, 0.98))
		local rel = ez(sg(t, 1.6, 2.2))
		o.crouch = lrp(12 * wind, -6, hit) * (1 - rel)
		o.lean = lrp(-3 * wind, 5, hit) * (1 - rel)
		local nx, ny = neckOf(o)
		local low = { nx - 6 * f, ny + 28 }
		local up = { c.x - f * 4, c.y - 100 }
		local hand = { lrp(low[1], up[1], hit), lrp(low[2], up[2], hit) }
		if rel > 0 then
			hand = { lrp(hand[1], nx + 6 * f, rel), lrp(hand[2], ny + 22, rel) }
		end
		if wind > 0 then
			o.hF = hand
			o.hB = { nx + 8 * f, ny + 8 }
		end
		return pz(o)
	end,
	ev = {
		{
			0.92,
			function(c)
				local hx, hy = c.x, c.y - 76
				Fx.snd("punch", 0.6, 1.2)
				Fx.snd("boom", 1.6, 0.5)
				impact(c, hx, hy, 16)
				gush(c, hx, hy, -PI / 2 + c.f * 0.5, 0.8, 34, 650)
				c.hooks.wound(1, 0.5, 6)
			end,
		},
		{
			1.65,
			function(c)
				thud(c, c.x + c.f * 120)
				gush(c, c.x + c.f * 150, c.y - 6, -PI / 2, 1.2, 14, 260)
			end,
		},
	},
	cam = function(self, c, t)
		local up = (t > 0.92 and t < 1.7) and 70 or 0
		return c.x + c.f * (t > 0.92 and 40 or -10), c.y - 60 - up, 560
	end,
}

-- stomp: sweep the legs, then two heavy stomps
MOVES.stomp = {
	victim = function(self, c, t)
		local f = c.f
		if t < 0.58 then
			return pz(vDazed(c, t))
		end
		local fall = ez(sg(t, 0.58, 0.95))
		local stand = pz(vDazed(c, t, { hB = { c.x - f * 10, c.y - 60 }, hF = { c.x + f * 6, c.y - 72 } }))
		local J = rotJ(stand, c.x, c.y, f * PI / 2 * fall, 0, 0)
		local L = lying(c.x + f * 6, c.y, f)
		J = lerpJ(J, L, ez(sg(t, 0.85, 1.05)))
		-- jolt on each stomp
		for _, st in { 1.47, 2.25 } do
			local j = math.max(0, 1 - math.abs(t - st) * 9)
			if j > 0 then
				J[1].y -= 6 * j
				J[5].y -= 10 * j
				J[7].y -= 12 * j
				J[9].y -= 8 * j
				J[11].y -= 8 * j
				J[2].y += 3 * j
			end
		end
		return J
	end,
	killer = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local step = ez(sg(t, 0.9, 1.3)) * (1 - ez(sg(t, 2.5, 3.0)))
		o.x += f * 24 * step
		local H = { x = c.x + f * 22, y = c.y - 6 }
		local kick = math.sin(PI * sg(t, 0.45, 0.62))
		local lift = ez(sg(t, 1.0, 1.4))
		local st = ez(sg(t, 1.4, 1.47))
		local lift2 = math.sin(PI * sg(t, 1.95, 2.25))
		local back = ez(sg(t, 2.5, 3.0))
		local foot = { o.x + 9 * f, o.y }
		if kick > 0 then
			foot = { o.x + (9 + 22 * kick) * f, o.y - 14 * kick }
		end
		if lift > 0 then
			foot = { lrp(o.x + 9 * f, H.x, lift), lrp(o.y, o.y - 44, lift) }
			o.lean, o.crouch = -4 * lift, -2 * lift
		end
		if st > 0 then
			foot = { H.x, lrp(o.y - 44, H.y, st) }
			o.lean, o.crouch = lrp(-4, 3, st), lrp(-2, 6, st)
		end
		if t > 1.47 then
			foot = { H.x, c.y - 4 - lift2 * 30 }
			o.lean, o.crouch = 3 - lift2 * 6, 6 - lift2 * 7
		end
		if back > 0 then
			foot = { lrp(H.x, o.x + 9 * f, back), c.y - math.sin(back * PI) * 10 }
			o.lean, o.crouch = 3 * (1 - back), 6 * (1 - back)
		end
		o.fF = foot
		local nx, ny = neckOf(o)
		o.hB, o.hF = { nx - 12 * f, ny + 14 }, { nx + 10 * f, ny + 16 }
		return pz(o)
	end,
	ev = {
		{
			0.55,
			function(c)
				Fx.snd("punch", 0.9)
				View.addShake(6)
			end,
		},
		{
			0.95,
			function(c)
				thud(c, c.x + c.f * 6)
			end,
		},
		{
			1.47,
			function(c)
				local x = c.x + c.f * 22
				Fx.snd("crush", 0.7, 1.2)
				Fx.snd("boom", 0.8, 0.6)
				impact(c, x, c.y - 8, 24, "#ffdddd")
				gush(c, x, c.y - 8, -PI / 2, 1.4, 36, 600)
				c.hooks.wound(1, 0.4, 6)
			end,
		},
		{
			2.25,
			function(c)
				local x = c.x + c.f * 22
				Fx.snd("crush", 0.6, 1.1)
				impact(c, x, c.y - 8, 16)
				gush(c, x, c.y - 8, -PI / 2, 1.2, 24, 480)
				c.hooks.wound(2, 0.3, 5)
			end,
		},
	},
	cam = function(self, c, t)
		return c.x, c.y - 40, 520
	end,
}

-- slash: raise the blade, one clean diagonal cut, they drop to their knees and fall
MOVES.slash = {
	victim = function(self, c, t)
		local f = c.f
		if t < 0.94 then
			return pz(vDazed(c, t))
		end
		local stag = ez(sg(t, 0.94, 1.25))
		local kneel = ez(sg(t, 1.25, 1.65))
		local o = vKneel(c, t, kneel)
		o.x += f * 10 * stag
		o.lean = -6 * stag * (1 - kneel) + 4 * kneel
		local nx, ny = neckOf(o)
		o.hF = { nx - f * 6, ny + 14 } -- clutching the cut
		o.hB = { nx - f * 2, ny + 22 }
		local J = pz(o)
		local top = ez(sg(t, 1.85, 2.25))
		if top > 0 then
			J = rotJ(J, o.x, c.y, -f * PI / 2 * top, 0, 0)
			J = lerpJ(J, lying(o.x - f * 6, c.y, -f), ez(sg(t, 2.15, 2.35)))
		end
		return J
	end,
	killer = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local up = ez(sg(t, 0.5, 0.85))
		local cut = ez(sg(t, 0.85, 0.98))
		local flick = ez(sg(t, 1.8, 2.3))
		o.crouch = 8 * cut * (1 - flick)
		o.lean = (6 * cut - 2 * up) * (1 - flick)
		local nx, ny = neckOf(o)
		local hA = { nx - 6 * f, ny - 20 }
		local hB = { nx + 22 * f, ny + 24 }
		local hand = { lrp(lrp(nx + 6 * f, hA[1], up), hB[1], cut), lrp(lrp(ny + 22, hA[2], up), hB[2], cut) }
		local ang = lrp(lrp(0.4, -2.3, up), 1.0, cut)
		if flick > 0 then
			hand = { lrp(hand[1], nx + 10 * f, flick), lrp(hand[2], ny + 20, flick) }
			ang = lrp(1.0, 0.5 + math.sin(flick * PI) * 2.6, flick)
		end
		o.hF = hand
		o.hB = { nx - 8 * f, ny + 16 }
		local J = pz(o)
		local a = aW(f, ang)
		local len = c.wlen or 46
		local bx, by = J[7].x, J[7].y
		return J, { blade = { bx, by, bx + math.cos(a) * len, by + math.sin(a) * len, a } }
	end,
	ev = {
		{
			0.6,
			function(c)
				Fx.snd("whoosh", 0.7)
			end,
		},
		{
			0.92,
			function(c)
				Fx.snd("slash", 0.8, 1.3)
				local f = c.f
				-- a spray along the cut, from shoulder down to hip
				for i = 0, 3 do
					local k = i / 3
					gush(c, c.x - f * 2 + f * 6 * k, c.y - 62 + 26 * k, -PI / 2 + f * 0.9, 0.6, 12, 420)
				end
				impact(c, c.x, c.y - 50, 14, c.kHex)
				Fx.line(c.x - f * 20, c.y - 80, c.x + f * 26, c.y - 22, "#ffffff", 5, 0.18, 0.7)
				c.hooks.wound(2, 0.3, 7)
				c.hooks.wound(2, 0.7, 6)
			end,
		},
		{
			2.3,
			function(c)
				thud(c, c.x)
				gush(c, c.x - c.f * 30, c.y - 6, -PI / 2, 1, 14, 240)
			end,
		},
	},
	tick = function(self, c, t, dt)
		if t > 1.0 and t < 2.3 and math.random() < dt * 22 then
			Fx.blood(c.x + c.f * 4, c.y - 50 + (t > 1.6 and 16 or 0), c.f * 0.3, 0.6, c.vCol, 2, 140)
		end
	end,
	cam = function(self, c, t)
		return c.x - c.f * 20, c.y - 52, 540
	end,
}

-- execute: on their knees, the gun comes up, one shot
MOVES.execute = {
	victim = function(self, c, t)
		local f = c.f
		local kneel = ez(sg(t, 0.3, 0.8))
		local o = vKneel(c, t, kneel)
		local nx, ny = neckOf(o)
		o.hB, o.hF = { nx + 4 * -f, ny + 26 }, { nx + 10 * -f, ny + 24 }
		if t < 1.5 then
			return pz(o)
		end
		local snap = ez(sg(t, 1.5, 1.58))
		o.head = { lrp(1, -9, snap), lrp(-12.6, -9, snap) }
		o.lean = lrp(o.lean, -8, snap)
		local J = pz(o)
		local fall = ez(sg(t, 1.55, 1.95))
		J = rotJ(J, c.x, c.y, f * PI / 2 * fall, 0, 0)
		return lerpJ(J, lying(c.x + f * 8, c.y, f), ez(sg(t, 1.85, 2.05)))
	end,
	killer = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local raise = ez(sg(t, 0.55, 1.15))
		local rec = math.max(0, 1 - (t - 1.5) * 6) * (t >= 1.5 and 1 or 0)
		local lower = ez(sg(t, 2.1, 2.6))
		local nx, ny = neckOf(o)
		local sx, sy = nx, ny + 3
		local hx, hy = c.x, c.y - 62 + 19 * ez(sg(t, 0.3, 0.8))
		local aim = math.atan2(hy - sy, hx - sx)
		local down = aW(f, 1.2)
		local a = lrp(down, aim, raise * (1 - lower)) - f * rec * 0.5
		o.hF = { sx + math.cos(a) * 25, sy + math.sin(a) * 25 }
		o.hB = raise > 0.5 and { sx + math.cos(a) * 21, sy + math.sin(a) * 21 + 3 } or nil
		o.lean = -rec * 3
		local J = pz(o)
		return J, { grip = { J[7].x, J[7].y }, aim = a }
	end,
	ev = {
		{
			1.5,
			function(c)
				local f = c.f
				local hx, hy = c.x, c.y - 43
				Fx.snd("shotBig", 0.8, 1.3)
				Fx.light(hx - f * 40, hy, 22, "#ffd27a", 0.1, 6)
				Fx.line(hx - f * 48, hy, hx + f * 900, hy + 40, "#fff2b0", 4, 0.12, 0.6)
				impact(c, hx, hy, 18, "#ffd27a")
				gush(c, hx, hy, f > 0 and 0.15 or PI - 0.15, 0.5, 40, 800)
				c.hooks.wound(1, 0.5, 7)
				c.hooks.splat(hx + f * 60, c.y)
			end,
		},
		{
			1.95,
			function(c)
				thud(c, c.x + c.f * 20)
			end,
		},
	},
	cam = function(self, c, t)
		return c.x - c.f * 30, c.y - 46, 560
	end,
}

-- suplex: grab them round the waist and throw them back over your head
MOVES.suplex = {
	victim = function(self, c, t)
		local f = c.f
		local kx = c.kx
		if t < 0.8 then
			return pz(vDazed(c, t))
		end
		local u = ez(sg(t, 0.8, 1.4))
		local p0 = { c.x, c.y - 37 }
		local p1 = { kx, c.y - 160 }
		local p2 = { kx - f * 36, c.y - 64 }
		local hx = (1 - u) ^ 2 * p0[1] + 2 * (1 - u) * u * p1[1] + u * u * p2[1]
		local hy = (1 - u) ^ 2 * p0[2] + 2 * (1 - u) * u * p1[2] + u * u * p2[2]
		local o = vDazed(c, t, { hB = { c.x + f * 10, c.y - 90 }, hF = { c.x - f * 6, c.y - 96 } })
		local J = rotJ(pz(o), c.x, c.y - 37, -f * PI * u, hx - c.x, hy - (c.y - 37))
		if t < 1.4 then
			return J
		end
		return lerpJ(J, lying(kx - f * 50, c.y, -f), ez(sg(t, 1.45, 1.8)))
	end,
	killer = function(self, c, t)
		local f = c.f
		local o = kBase(c, t)
		local grab = ez(sg(t, 0.5, 0.8))
		local arch = ez(sg(t, 0.8, 1.4)) * (1 - ez(sg(t, 2.0, 2.6)))
		o.crouch = 8 * grab + 8 * arch
		o.lean = -16 * arch
		o.head = { -4 * arch, -13 }
		local nx, ny = neckOf(o)
		if grab > 0 and t < 1.5 then
			local V = self:victim(c, t)
			local tx, ty = V[3].x, V[3].y - 4
			o.hF = { lrp(nx + 4 * f, tx, grab), lrp(ny + 25, ty, grab) }
			o.hB = { lrp(nx - 3 * f, tx - f * 4, grab), lrp(ny + 25, ty + 4, grab) }
		end
		return pz(o)
	end,
	ev = {
		{
			0.8,
			function(c)
				Fx.snd("whoosh", 0.6, 1.2)
			end,
		},
		{
			1.4,
			function(c)
				local x = c.kx - c.f * 36
				Fx.snd("crush", 0.6, 1.3)
				Fx.snd("boom", 0.7, 0.7)
				impact(c, x, c.y - 4, 26)
				Fx.dust(x, c.y - 2, 18)
				gush(c, x, c.y - 6, -PI / 2, 1.3, 30, 520)
				c.hooks.wound(1, 0.5, 6)
			end,
		},
	},
	cam = function(self, c, t)
		return (c.x + c.kx) / 2, c.y - 70, 560
	end,
}

---------------------------------------------------------------- running one
local cur = nil

-- c: v, k, fin, x, y, f, kx0, ky0, mi, vCol, kHex, wlen, hooks {wound, flash, splat, done}
function Cine.start(c)
	local def = CM.LIST[c.mi] or CM.LIST[1]
	c.def = def
	c.move = MOVES[def.id]
	c.kx = c.x - c.f * def.off
	c.t = 0
	c.evI = 1
	cur = c
	Fx.snd("slash", 0.6, 0.6)
end

function Cine.active()
	return cur
end

function Cine.stop()
	cur = nil
end

-- advances the cutscene; returns victim pose, killer pose, killer weapon pose, camera override
function Cine.update(dt)
	local c = cur
	if not c then
		return nil
	end
	c.t += dt
	local t = math.min(c.t, c.def.dur)
	local M = c.move
	while M.ev[c.evI] and M.ev[c.evI][1] <= t do
		M.ev[c.evI][2](c)
		c.evI += 1
	end
	if M.tick then
		M:tick(c, t, dt)
	end
	local V = M:victim(c, t)
	local K, kw = M:killer(c, t)
	local cx, cy, w = M:cam(c, t)
	local out = math.clamp((c.def.dur - t) / 0.45, 0, 1)
	if c.t >= c.def.dur then
		cur = nil
		c.hooks.done(V, c)
		return nil
	end
	return V, K, kw, { x = cx, y = cy, w = lrp(1100, w, out), k = t < 0.3 and 7 or 4.5 }
end

return Cine

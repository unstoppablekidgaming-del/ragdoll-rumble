--!nocheck
-- Ragdoll Rumble simulation core: shared state, constants, math helpers, effect events.
-- The game runs in the web version's units: pixels, y grows downward, time in seconds.
local Core = {}

Core.GRAV, Core.JUMP, Core.PGRAV, Core.STEP = 2400, 900, 0.6, 1 / 120
Core.TAU = math.pi * 2
Core.BONES = { { 0, 1 }, { 1, 2 }, { 1, 3 }, { 3, 4 }, { 1, 5 }, { 5, 6 }, { 2, 7 }, { 7, 8 }, { 2, 9 }, { 9, 10 } }

-- late-bound functions shared between modules (fills in as modules load)
Core.F = {}

Core.G = {
	state = "menu",
	t = 0,
	map = nil,
	players = {},
	projs = {},
	items = {},
	props = {},
	rags = {},
	events = {},
	feed = {},
	mode = "versus",
	settings = { hp = 100, cpu = 1, crate = 1, gore = "extreme" },
	isClient = false,
	crateT = 2,
	cd = 0,
	tgts = {},
}

---------------------------------------------------------------- math
function Core.rand(a: number, b: number): number
	return a + math.random() * (b - a)
end
function Core.randi(a: number, b: number): number
	return math.random(a, b)
end
function Core.chance(p: number): boolean
	return math.random() < p
end
function Core.pick(t)
	return t[math.random(1, #t)]
end
function Core.clamp(v, a, b)
	if v < a then
		return a
	elseif v > b then
		return b
	end
	return v
end
function Core.lerp(a, b, t)
	return a + (b - a) * t
end
function Core.sgn(v)
	return v < 0 and -1 or v > 0 and 1 or 0
end
function Core.approach(v, t, d)
	if v < t then
		return math.min(t, v + d)
	end
	return math.max(t, v - d)
end
function Core.easeOut(t)
	return 1 - (1 - t) ^ 3
end
function Core.hypot(x, y)
	return math.sqrt(x * x + y * y)
end
function Core.angDiff(a, b)
	local d = (b - a) % Core.TAU
	if d > math.pi then
		d -= Core.TAU
	end
	if d < -math.pi then
		d += Core.TAU
	end
	return d
end

-- segment vs axis-aligned rectangle: returns t (0..1) and the surface normal, or nil
function Core.segRect(x1, y1, x2, y2, rx, ry, rw, rh)
	local dx, dy = x2 - x1, y2 - y1
	local tmin, tmax, nx, ny = 0, 1, 0, 0
	if math.abs(dx) < 1e-9 then
		if x1 < rx or x1 > rx + rw then
			return nil
		end
	else
		local t1, t2, n = (rx - x1) / dx, (rx + rw - x1) / dx, -1
		if t1 > t2 then
			t1, t2, n = t2, t1, 1
		end
		if t1 > tmin then
			tmin, nx, ny = t1, n, 0
		end
		if t2 < tmax then
			tmax = t2
		end
		if tmin > tmax then
			return nil
		end
	end
	if math.abs(dy) < 1e-9 then
		if y1 < ry or y1 > ry + rh then
			return nil
		end
	else
		local t1, t2, n = (ry - y1) / dy, (ry + rh - y1) / dy, -1
		if t1 > t2 then
			t1, t2, n = t2, t1, 1
		end
		if t1 > tmin then
			tmin, nx, ny = t1, 0, n
		end
		if t2 < tmax then
			tmax = t2
		end
		if tmin > tmax then
			return nil
		end
	end
	if nx == 0 and ny == 0 then
		local l = Core.hypot(dx, dy)
		if l == 0 then
			l = 1
		end
		nx, ny = -dx / l, -dy / l
	end
	return { t = tmin, nx = nx, ny = ny }
end

function Core.segCircle(x1, y1, x2, y2, cx, cy, r)
	local dx, dy, fx, fy = x2 - x1, y2 - y1, x1 - cx, y1 - cy
	local a, b, c = dx * dx + dy * dy, 2 * (fx * dx + fy * dy), fx * fx + fy * fy - r * r
	if c < 0 then
		return 0
	end
	if a < 1e-9 then
		return nil
	end
	local disc = b * b - 4 * a * c
	if disc < 0 then
		return nil
	end
	local t = (-b - math.sqrt(disc)) / (2 * a)
	if t >= 0 and t <= 1 then
		return t
	end
	return nil
end

function Core.ptSegDist(px, py, x1, y1, x2, y2)
	local dx, dy = x2 - x1, y2 - y1
	local l = dx * dx + dy * dy
	local t = l > 0 and ((px - x1) * dx + (py - y1) * dy) / l or 0
	t = Core.clamp(t, 0, 1)
	return Core.hypot(px - (x1 + dx * t), py - (y1 + dy * t))
end

-- two-bone IK for knees and elbows
function Core.ik2(ax, ay, bx, by, l1, l2, bend, out)
	local dx, dy = bx - ax, by - ay
	local d = Core.hypot(dx, dy)
	local mx = l1 + l2 - 0.3
	if d > mx then
		bx, by = ax + dx / d * mx, ay + dy / d * mx
		dx, dy, d = bx - ax, by - ay, mx
	end
	if d < 0.01 then
		d = 0.01
	end
	local a = math.atan2(dy, dx)
	local c = Core.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)
	local ang = a - bend * math.acos(c)
	out.kx, out.ky, out.fx, out.fy = ax + math.cos(ang) * l1, ay + math.sin(ang) * l1, bx, by
end

function Core.hex(h: string): Color3
	if typeof(h) ~= "string" then
		return Color3.new(1, 1, 1)
	end
	if h:sub(1, 3) == "rgb" then
		local n = {}
		for v in h:gmatch("[%d%.]+") do
			table.insert(n, tonumber(v))
		end
		return Color3.fromRGB(n[1] or 255, n[2] or 255, n[3] or 255)
	end
	h = h:gsub("#", "")
	if #h == 3 then
		h = h:sub(1, 1):rep(2) .. h:sub(2, 2):rep(2) .. h:sub(3, 3):rep(2)
	end
	return Color3.fromRGB(tonumber(h:sub(1, 2), 16) or 255, tonumber(h:sub(3, 4), 16) or 255, tonumber(h:sub(5, 6), 16) or 255)
end

-- a set keyed by object (Luau has no Set)
function Core.set()
	return {}
end

---------------------------------------------------------------- effect events
-- The simulation never draws anything. It records what happened; the server forwards the list
-- to every screen, which turns it into sparks, blood, sounds and shakes.
function Core.ev(kind: string, ...)
	local G = Core.G
	if G.isClient then
		return
	end
	-- Roblox stops reading an array at its first nil, so holes become false
	local n = select("#", ...)
	local e = { kind, ... }
	for i = 2, n + 1 do
		if e[i] == nil then
			e[i] = false
		end
	end
	table.insert(G.events, e)
	if #G.events > 400 then
		table.remove(G.events, 1)
	end
end

return Core

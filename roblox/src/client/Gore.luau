--!nocheck
-- Gore pieces drawn each frame from a pool of parts: torn stumps, spines, guts, jaws, hearts and the
-- special heads of the finishers. Blood is the colour of the fighter it came from; flesh and bone are not.
local Gfx = require(script.Parent.Gfx)
local Fighters = require(script.Parent.Fighters)

local S = Gfx.S
local put = Fighters.put
local HIDE = CFrame.new(0, -5000, 0)
local Gore = {}

local folder = Gfx.folder("Gore")
local pools = { S = {}, Y = {}, B = {} }
local used = { S = 0, Y = 0, B = 0 }

local FLESH = Color3.fromRGB(138, 13, 24)
local DEEP = Color3.fromRGB(58, 3, 8)
local BONE = Color3.fromRGB(234, 223, 207)
local PINK = Color3.fromRGB(180, 84, 94)
Gore.FLESH, Gore.DEEP, Gore.BONE, Gore.PINK = FLESH, DEEP, BONE, PINK

local function get(kind)
	used[kind] += 1
	local p = pools[kind][used[kind]]
	if not p then
		p = Gfx.part(kind, "#ffffff", folder)
		pools[kind][used[kind]] = p
	end
	return p
end

function Gore.begin()
	used.S, used.Y, used.B = 0, 0, 0
end

function Gore.finish()
	for kind, list in pools do
		for i = used[kind] + 1, #list do
			if list[i].CFrame.Y > -4000 then
				put(list[i], HIDE)
			end
		end
	end
end

local function setP(p, col, size)
	if p.Color ~= col then
		p.Color = col
	end
	if p.Size ~= size then
		p.Size = size
	end
end

-- a ball (r in web pixels)
function Gore.ball(x, y, r, col, z, sx, sy)
	local p = get("S")
	setP(p, col, Vector3.new(r * 2 * (sx or 1) * S, r * 2 * (sy or 1) * S, r * 2 * S))
	put(p, CFrame.new(x * S, -y * S, z or 0.3))
end

-- a rounded rod from one point to another
function Gore.seg(x1, y1, x2, y2, w, col, z)
	local p = get("Y")
	local cf, len = Gfx.segCF(x1, y1, x2, y2, z or 0.3)
	setP(p, col, Vector3.new(math.max(0.05, len), w * S, w * S))
	put(p, cf)
end

-- a box centred on (x, y), turned by ang (web radians)
function Gore.box(x, y, w, h, ang, col, z)
	local p = get("B")
	setP(p, col, Vector3.new(w * S, h * S, math.max(w, h) * 0.6 * S))
	put(p, Gfx.cf(x, y, z or 0.3, ang or 0))
end

-- the torn end of a limb: ragged flesh, a dark core and a bit of bone; bc = the fighter's blood colour
function Gore.stump(x, y, ux, uy, s, bc, z)
	s = s or 1
	z = z or 0.35
	Gore.ball(x, y, 4.6 * s, bc and Gfx.darken(bc, 0.35) or FLESH, z)
	for j = 0, 3 do
		local a = j * 1.6
		Gore.ball(x + math.cos(a) * 3.6 * s, y + math.sin(a) * 3.6 * s, 1.7 * s, FLESH, z + 0.02)
	end
	Gore.ball(x, y, 2.4 * s, DEEP, z + 0.05)
	Gore.ball(x + ux * 1.6 * s, y + uy * 1.6 * s, 1.5 * s, BONE, z + 0.08)
end

---------------------------------------------------------------- swinging chains (spines, guts)
local CHAINS = {}
local nChains = 0
function Gore.chain(key, n, len, ax, ay, dx, dy)
	local c = CHAINS[key]
	if c and c.n == n then
		return c
	end
	local l = math.max(0.001, math.sqrt(dx * dx + dy * dy))
	c = { n = n, len = len, p = {} }
	for i = 0, n - 1 do
		local x, y = ax + dx / l * len * i, ay + dy / l * len * i
		table.insert(c.p, { x = x, y = y, px = x, py = y })
	end
	CHAINS[key] = c
	nChains += 1
	if nChains > 40 then
		CHAINS, nChains = { [key] = c }, 1
	end
	return c
end
function Gore.dropChain(key)
	CHAINS[key] = nil
end

function Gore.chainStep(c, ax, ay, dt, solidAt)
	local P = c.p
	local g = 900 * dt * dt
	P[1].x, P[1].y, P[1].px, P[1].py = ax, ay, ax, ay
	for i = 2, #P do
		local q = P[i]
		local vx, vy = (q.x - q.px) * 0.985, (q.y - q.py) * 0.985
		q.px, q.py = q.x, q.y
		q.x += vx
		q.y += vy + g
	end
	for _ = 1, 6 do
		for i = 2, #P do
			local a, b = P[i - 1], P[i]
			local dx, dy = b.x - a.x, b.y - a.y
			local d = math.max(0.001, math.sqrt(dx * dx + dy * dy))
			local k = (d - c.len) / d
			if i == 2 then
				b.x -= dx * k
				b.y -= dy * k
			else
				a.x += dx * k * 0.5
				a.y += dy * k * 0.5
				b.x -= dx * k * 0.5
				b.y -= dy * k * 0.5
			end
		end
		if solidAt then
			for i = 2, #P do
				local s = solidAt(P[i].x, P[i].y, true)
				if s then
					P[i].y = s.y - 0.5
					P[i].px += (P[i].x - P[i].px) * 0.4
				end
			end
		end
	end
end

-- a real spine: vertebrae growing toward the lower back, blood clinging near the skull
function Gore.drawSpine(P, bc)
	local n = #P
	local coat = bc and Gfx.darken(bc, 0.3) or FLESH
	for i = 1, math.min(n, 6) - 1 do
		Gore.seg(P[i].x, P[i].y, P[i + 1].x, P[i + 1].y, 6, coat, 0.28)
	end
	for i = 1, n - 1 do
		local a, b = P[i], P[i + 1]
		local k = (i - 1) / (n - 1)
		local w = (2.4 + (4.6 - 2.4) * math.min(1, k * 1.3)) * (i > n - 3 and 0.75 or 1)
		local mx, my = (a.x + b.x) / 2, (a.y + b.y) / 2
		local an = math.atan2(b.y - a.y, b.x - a.x)
		local L = math.sqrt((b.x - a.x) ^ 2 + (b.y - a.y) ^ 2)
		Gore.box(mx, my, L * 0.8, w * 2, an, BONE, 0.34)
		-- processes sticking out to both sides
		local px, py = -math.sin(an), math.cos(an)
		Gore.seg(
			mx + px * w,
			my + py * w,
			mx + px * (w + 3 + k * 2) - math.cos(an) * L * 0.25,
			my + py * (w + 3 + k * 2) - math.sin(an) * L * 0.25,
			1.5,
			BONE,
			0.33
		)
		Gore.seg(
			mx - px * w,
			my - py * w,
			mx - px * (w + 3 + k * 2) - math.cos(an) * L * 0.25,
			my - py * (w + 3 + k * 2) - math.sin(an) * L * 0.25,
			1.5,
			BONE,
			0.33
		)
		Gore.ball(a.x, a.y, w * 0.8, PINK, 0.32, 0.4, 1)
	end
	for j = 0, 4 do
		local an = j * 1.3
		Gore.ball(P[1].x + math.cos(an) * 3.5, P[1].y + math.sin(an) * 2.5, 2.2, coat, 0.36)
	end
end

function Gore.drawGuts(P, off)
	for i = 1, #P - 1 do
		local a, b = P[i], P[i + 1]
		local wob = math.sin(i * 1.7 + off) * 2
		Gore.seg(a.x, a.y, b.x + wob, b.y, 5.2, PINK, 0.26)
		Gore.ball(b.x + wob, b.y, 2.8, Color3.fromRGB(150, 60, 70), 0.27)
	end
end

---------------------------------------------------------------- heads, jaws, hearts
local HR = 10.6
-- mode: full (with eye), squash (flattened), nojaw (upper head only), top (a ragged ring of upper jaw)
function Gore.head(mode, hx, hy, ang, col, face, bc, t)
	if mode == "squash" then
		Gore.ball(hx, hy + 2, 15, col, 0.3, 1, 0.28)
		Gore.ball(hx + 2, hy + 1, 9, bc and Gfx.darken(bc, 0.35) or FLESH, 0.4, 1, 0.3)
		return
	end
	local c, s = math.cos(ang), math.sin(ang)
	local function pt(lx, ly)
		return hx + lx * c - ly * s, hy + lx * s + ly * c
	end
	if mode == "top" then
		local x, y = pt(0, 1.5)
		Gore.box(x, y, HR * 2, 3.5, ang, col, 0.3)
		Gore.box(x, y + 1, HR * 1.8, 1.6, ang, FLESH, 0.33)
		for k = -2, 2 do
			local tx, ty = pt(k * 2.4 * face, 3)
			Gore.box(tx, ty, 1.4, 1.8, ang, BONE, 0.35)
		end
		return
	end
	if mode == "nojaw" then
		local x, y = pt(0, -3)
		Gore.ball(x, y, HR, col, 0.3, 1, 0.72)
		local mx, my = pt(0, 2.5)
		Gore.ball(mx, my, HR * 0.8, DEEP, 0.34, 1, 0.3)
		for k = 0, 3 do
			local tx, ty = pt((k * 2.1) * face, 2.4)
			Gore.box(tx, ty, 1.4, 2, ang, BONE, 0.37)
		end
		local sw = math.sin((t or 0) * 7) * 2.5
		local ax, ay = pt(2 * face, 3)
		local bx, by = pt(2 * face + sw * 1.5, 12)
		Gore.seg(ax, ay, bx, by, 2.6, Color3.fromRGB(208, 106, 120), 0.36) -- the tongue
		return
	end
	Gore.ball(hx, hy, HR, col, 0.3)
	local ex, ey = pt(4.5 * face, -1.5)
	Gore.box(ex, ey, 2.6, 5, ang, Color3.fromRGB(21, 21, 28), 0.3 + HR * S * 0.95)
end

function Gore.jaw(x, y, ang, col, face, whole)
	local c, s = math.cos(ang), math.sin(ang)
	local function pt(lx, ly)
		return x + lx * c - ly * s, y + lx * s + ly * c
	end
	local jx, jy = pt(0, 5)
	Gore.ball(jx, jy, HR, col, 0.32, 1, 0.45)
	if whole then
		return
	end
	local fx, fy = pt(0, 1.5)
	Gore.box(fx, fy, HR * 1.8, 2.4, ang, FLESH, 0.36)
	for k = 0, 3 do
		local tx, ty = pt(k * 2.1 * face, -0.2)
		Gore.box(tx, ty, 1.4, 1.8, ang, BONE, 0.38)
	end
end

function Gore.heart(x, y, sc, sx, sy)
	sc = sc or 1
	local w, h = 8 * sc * (sx or 1), 8 * sc * (sy or 1)
	Gore.ball(x - w * 0.35, y - h * 0.25, w * 0.55, Color3.fromRGB(154, 22, 34), 0.4)
	Gore.ball(x + w * 0.35, y - h * 0.25, w * 0.55, Color3.fromRGB(154, 22, 34), 0.4)
	Gore.ball(x, y + h * 0.15, w * 0.6, Color3.fromRGB(120, 14, 26), 0.41, 0.9, 1.1)
	Gore.seg(x - 2 * sc, y - h * 0.8, x - 2 * sc, y - h * 0.3, 2.2 * sc, Color3.fromRGB(216, 160, 160), 0.39)
	Gore.seg(x + 1.5 * sc, y - h * 0.85, x + 1.5 * sc, y - h * 0.3, 2.6 * sc, Color3.fromRGB(216, 160, 160), 0.39)
end

-- the wound left in a chest
function Gore.hole(x, y, bc)
	Gore.ball(x, y, 4.6, Color3.fromRGB(94, 7, 16), 0.36)
	for j = 0, 5 do
		local an = j * 1.05
		Gore.ball(x + math.cos(an) * 4.2, y + math.sin(an) * 4.2, 1.5, bc and Gfx.darken(bc, 0.3) or FLESH, 0.37)
	end
	Gore.ball(x, y, 2.4, Color3.fromRGB(26, 2, 4), 0.4)
end

return Gore

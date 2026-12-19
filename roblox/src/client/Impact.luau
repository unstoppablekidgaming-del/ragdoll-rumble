--!nocheck
-- Impact frames: a split second of black-and-white comic ink on big hits and kills, built like the
-- web version. The scene goes to hard ink (colour correction), the camera punches in, and a flat layer
-- of triangle parts right in front of the stage draws the ink: tapered speed lines, dry-brush streaks,
-- a jagged ink star with flung droplets, a white glow core and god rays. The fighters are re-inked on
-- top (white bodies, black outline) through their highlights, so they read on every frame.
-- Each frame of the sequence is ink, inv (inverted), smear (zoom streaks) or burn (the fighter's colour
-- bursting through). Settings: 2 = full, 1 = soft (kills only, shorter), 0 = off.
local Lighting = game:GetService("Lighting")

local Gfx = require(script.Parent.Gfx)

local Impact = {}
Impact.level = 2
-- set by Main: returns the Highlight of every fighter (and fresh corpse) to re-ink during a frame
Impact.highlights = function()
	return {}
end

local DUR = { hit = 0.12, kill = 0.3, final = 0.56, boss = 0.5 }
local SEQ = {
	hit = { "ink", "inv" },
	kill = { "smear", "inv", "ink", "inv", "ink" },
	final = { "smear", "ink", "inv", "ink", "inv", "ink", "inv", "burn", "burn" },
	boss = { "smear", "inv", "ink", "inv", "ink", "inv", "burn", "burn" },
	soft = { "ink", "ink", "ink" },
}
local INK = Color3.fromRGB(5, 5, 5)
local PAPER = Color3.fromRGB(242, 242, 242)
local TAU = math.pi * 2
local HIDE = CFrame.new(0, -6000, 0)
local PLANE_Z = 3.2 -- just in front of the platforms (their front face is at z = 2.25)

local cc = Instance.new("ColorCorrectionEffect")
cc.Name = "RRImpact"
cc.Enabled = false
cc.Parent = Lighting

---------------------------------------------------------------- part pools
local folder = Gfx.folder("ImpactInk")
local pools = { W = {}, B = {}, Y = {} }
local used = { W = 0, B = 0, Y = 0 }
local SIZES = { W = 760, B = 380, Y = 8 }
for kind, n in SIZES do
	for i = 1, n do
		local p = Gfx.part(kind, "#000000", folder)
		p.CFrame = HIDE
		p.Material = Enum.Material.SmoothPlastic
		pools[kind][i] = p
	end
end
local live = {} -- parts placed this frame: { part, local CFrame }
local liveParts, liveCF = {}, {}

local function take(kind, col, transp)
	used[kind] += 1
	local p = pools[kind][used[kind]]
	if not p then
		return nil
	end
	p.Color = col
	-- white ink glows so lighting cannot grey it; black stays flat
	p.Material = (col.R + col.G + col.B > 1.2) and Enum.Material.Neon or Enum.Material.SmoothPlastic
	p.Transparency = transp or 0
	return p
end

---------------------------------------------------------------- layer space
-- shapes are given in screen pixels; L maps them onto the plane in front of the stage
local L = { k = 0.05, w = 1280, h = 720 }
local function lp(x, y, dz)
	return Vector3.new((x - L.w / 2) * L.k, -(y - L.h / 2) * L.k, dz)
end

local function place(p, cf)
	table.insert(live, { p, cf })
end

local function tri(a, b, c, col, transp, dz)
	a, b, c = lp(a[1], a[2], dz), lp(b[1], b[2], dz), lp(c[1], c[2], dz)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local cr = ac:Cross(ab)
	if cr.Magnitude < 1e-7 or bc.Magnitude < 1e-5 then
		return
	end
	local right = cr.Unit
	local up = bc:Cross(right).Unit
	local back = bc.Unit
	local height = math.max(math.abs(ab:Dot(up)), 0.002)
	local w1 = take("W", col, transp)
	local w2 = take("W", col, transp)
	if not (w1 and w2) then
		return
	end
	w1.Size = Vector3.new(0.02, height, math.max(math.abs(ab:Dot(back)), 0.002))
	place(w1, CFrame.fromMatrix((a + b) / 2, right, up, back))
	w2.Size = Vector3.new(0.02, height, math.max(math.abs(ac:Dot(back)), 0.002))
	place(w2, CFrame.fromMatrix((a + c) / 2, -right, up, -back))
end

-- a straight stroke from (x1, y1) to (x2, y2), w pixels wide
local function stroke(x1, y1, x2, y2, w, col, transp, dz)
	local p = take("B", col, transp)
	if not p then
		return
	end
	local len = math.sqrt((x2 - x1) ^ 2 + (y2 - y1) ^ 2)
	p.Size = Vector3.new(math.max(len * L.k, 0.002), math.max(w * L.k, 0.002), 0.02)
	place(p, CFrame.new(lp((x1 + x2) / 2, (y1 + y2) / 2, dz)) * CFrame.Angles(0, 0, -math.atan2(y2 - y1, x2 - x1)))
end

local function disc(x, y, r, col, transp, dz)
	local p = take("Y", col, transp)
	if not p then
		return
	end
	p.Size = Vector3.new(0.02, r * 2 * L.k, r * 2 * L.k)
	place(p, CFrame.new(lp(x, y, dz)) * CFrame.Angles(0, math.pi / 2, 0))
end

---------------------------------------------------------------- the ink (ported from the web renderer)
local function rng(seed)
	local s = seed % 2147483646 + 1
	return function()
		s = (s * 16807) % 2147483647
		return s / 2147483647
	end
end

local function speedLines(r, sx, sy, col, n, r0, wMax, dz)
	local R = math.sqrt(L.w * L.w + L.h * L.h) * 1.3
	for _ = 1, n do
		local a, w, d0 = r() * TAU, 0.0015 + r() * r() * wMax, r0 * (0.55 + r() * 1.3)
		tri(
			{ sx + math.cos(a) * d0, sy + math.sin(a) * d0 },
			{ sx + math.cos(a - w) * R, sy + math.sin(a - w) * R },
			{ sx + math.cos(a + w) * R, sy + math.sin(a + w) * R },
			col,
			0,
			dz
		)
	end
end

-- dry-brush streaks: bundles of thin broken lines like a stiff brush dragged outward
local function brushStreaks(r, sx, sy, col, n, r0, sc, dz)
	for _ = 1, n do
		local a, d0, len = r() * TAU, r0 * (0.8 + r() * 1.6), (120 + r() * 700) * sc
		local hairs, spread = 2 + math.floor(r() * 3), 0.004 + r() * 0.02
		for k = 0, hairs - 1 do
			local aa = a + (k / hairs - 0.5) * spread
			local d = d0 + r() * 40 * sc
			local s1 = d + len * (0.5 + r() * 0.5)
			local w = 0.8 + r() * 3.2
			while d < s1 do
				local seg = (60 + r() * 160) * sc
				local e = math.min(s1, d + seg)
				if r() > 0.22 then
					stroke(sx + math.cos(aa) * d, sy + math.sin(aa) * d, sx + math.cos(aa) * e, sy + math.sin(aa) * e, w, col, 0, dz)
				end
				d = e
			end
		end
	end
end

-- jagged ink explosion behind the victim + flung droplets
local function inkBurst(r, sx, sy, col, size, dz)
	local n = 30 + math.floor(r() * 12)
	local pts = {}
	for i = 0, n * 2 - 1 do
		local a = i / (n * 2) * TAU + r() * 0.05
		local out = i % 2 == 0
		local rad = out and size * (0.55 + r() * r() * 1.4) or size * (0.18 + r() * 0.2)
		pts[i + 1] = { sx + math.cos(a) * rad, sy + math.sin(a) * rad * 0.86 }
	end
	for i = 1, #pts do
		tri({ sx, sy }, pts[i], pts[i % #pts + 1], col, 0, dz)
	end
	for _ = 1, 40 do
		local a, d, s = r() * TAU, size * (0.5 + r() * 1.5), 2 + r() * r() * 16
		local x, y = sx + math.cos(a) * d, sy + math.sin(a) * d * 0.86
		local l = s * (1.5 + r() * 3)
		stroke(x - math.cos(a) * l, y - math.sin(a) * l, x + math.cos(a) * l, y + math.sin(a) * l, s * 1.2, col, 0, dz)
	end
end

local function glowCore(sx, sy, rad, dz)
	disc(sx, sy, rad * 1.0, PAPER, 0.78, dz)
	disc(sx, sy, rad * 0.7, PAPER, 0.5, dz + 0.01)
	disc(sx, sy, rad * 0.42, PAPER, 0.05, dz + 0.02)
end

local function godRays(r, sx, sy, dz)
	for _ = 1, 9 do
		local a, w, Ln = -math.pi / 2 + (r() - 0.5) * 1.6, 0.02 + r() * 0.06, 1600
		tri({ sx, sy }, { sx + math.cos(a - w) * Ln, sy + math.sin(a - w) * Ln }, { sx + math.cos(a + w) * Ln, sy + math.sin(a + w) * Ln }, PAPER, 0.55, dz)
	end
end

---------------------------------------------------------------- fighters re-inked on top
local saved = {}
local function inkFighters(on)
	if on then
		for _, h in Impact.highlights() do
			if h and h.Parent and not saved[h] then
				saved[h] = { h.FillColor, h.FillTransparency, h.OutlineColor, h.OutlineTransparency, h.DepthMode }
				h.FillColor = Color3.new(1, 1, 1)
				h.FillTransparency = 0
				h.OutlineColor = INK
				h.OutlineTransparency = 0
				h.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop
			end
		end
	else
		for h, s in saved do
			if h.Parent then
				h.FillColor, h.FillTransparency, h.OutlineColor, h.OutlineTransparency, h.DepthMode = s[1], s[2], s[3], s[4], s[5]
			end
		end
		saved = {}
	end
end

---------------------------------------------------------------- one frame of the sequence
local state = nil
local cool = 0
local baseFov = nil

local function clearLayer()
	for _, e in live do
		e[1].CFrame = HIDE
	end
	live = {}
	used.W, used.B, used.Y = 0, 0, 0
end

local function layout(st, f)
	clearLayer()
	local cam = workspace.CurrentCamera
	local vp = cam.ViewportSize
	local r = rng(state.seed + f * 131)
	-- punch in (the web version zooms the frozen scene 1.35-1.65x)
	local Z = state.kind == "hit" and 1.22 or 1.38
	local zoom = st == "smear" and Z * 0.9 or st == "burn" and Z * (0.95 + f * 0.01) or Z * (1 + (f % 2) * 0.07)
	cam.FieldOfView = baseFov / zoom
	-- the flat ink plane in front of the stage, in screen pixels
	local D = cam.CFrame.Position.Z - PLANE_Z
	L.w, L.h = vp.X, vp.Y
	L.k = 2 * D * math.tan(math.rad(cam.FieldOfView / 2)) / math.max(1, vp.Y)
	local p = cam:WorldToViewportPoint(Vector3.new(state.x * Gfx.S, -state.y * Gfx.S, 0))
	local jit = st == "burn" and 0 or 14
	-- pull the centre toward the middle of the screen, like the web version
	local sx = p.X + (vp.X / 2 - p.X) * 0.45 + (r() - 0.5) * jit
	local sy = p.Y + (vp.Y * 0.52 - p.Y) * 0.45 + (r() - 0.5) * jit
	local sc = vp.Y / 720 * zoom
	local inv = st == "inv"
	local ink = inv and PAPER or INK
	-- 1) the scene pushed to hard black and white
	cc.Enabled = true
	cc.TintColor = Color3.new(1, 1, 1)
	if inv then
		cc.Saturation, cc.Contrast, cc.Brightness = -1, 3, -0.55
	elseif st == "burn" then
		cc.Saturation, cc.Contrast, cc.Brightness = -0.35, 2.2, 0.05
	else
		cc.Saturation, cc.Contrast, cc.Brightness = -1, 3, 0.25
	end
	local wash = take("B", inv and INK or PAPER, inv and 0.35 or (st == "burn" and 0.7 or 0.8))
	if wash then
		wash.Size = Vector3.new(vp.X * 1.2 * L.k, vp.Y * 1.2 * L.k, 0.02)
		place(wash, CFrame.new(lp(vp.X / 2, vp.Y / 2, 0)))
	end
	-- 2) light first (so the ink burst cuts through it), then speed lines, brush streaks, ink burst
	local r0 = 110 * sc
	if inv then
		godRays(r, sx, sy, 0.03)
	end
	glowCore(sx, sy, (inv and 170 or st == "smear" and 210 or 130) * sc, 0.06)
	if st ~= "burn" then
		speedLines(r, sx, sy, ink, st == "smear" and 170 or 120, r0 * 1.3, st == "smear" and 0.008 or 0.024, 0.1)
		brushStreaks(r, sx, sy, ink, st == "smear" and 40 or 28, r0, sc, 0.12)
		if st ~= "smear" then
			inkBurst(r, sx, sy, INK, 135 * sc * (1 + (f % 3) * 0.14), 0.14)
		end
	else
		brushStreaks(r, sx, sy, INK, 22, r0 * 1.6, sc, 0.12)
		inkBurst(rng(state.seed + 7), sx, sy, state.col, 200 * sc, 0.14)
		inkBurst(r, sx, sy, INK, 115 * sc, 0.16)
	end
	-- 3) fighters re-inked on top
	inkFighters(true)
end

-- keep the plane glued to the camera while it eases
local function follow()
	local cam = workspace.CurrentCamera
	local D = cam.CFrame.Position.Z - PLANE_Z
	local cf = cam.CFrame * CFrame.new(0, 0, -D)
	local n = #live
	for i = 1, n do
		liveParts[i] = live[i][1]
		liveCF[i] = cf * live[i][2]
	end
	for i = n + 1, #liveParts do
		liveParts[i] = nil
		liveCF[i] = nil
	end
	workspace:BulkMoveTo(liveParts, liveCF, Enum.BulkMoveMode.FireCFrameChanged)
end

local function stop()
	if state then
		state = nil
		clearLayer()
		inkFighters(false)
		cc.Enabled = false
		if baseFov then
			workspace.CurrentCamera.FieldOfView = baseFov
		end
	end
end

-- kind: "hit", "kill", "final" or "boss". (x, y) in game units, col = the fighter's colour.
function Impact.fire(x, y, col, kind)
	if Impact.level <= 0 then
		return
	end
	local soft = Impact.level == 1
	if soft and kind == "hit" then
		return
	end
	local dur = DUR[kind] * (soft and 0.5 or 1)
	if state and state.dur - state.t > dur then
		return
	end
	if kind == "hit" and cool > 0 then
		return
	end
	cool = 0.7
	if not state then
		baseFov = workspace.CurrentCamera.FieldOfView
	end
	state = { t = 0, dur = dur, kind = soft and "soft" or kind, x = x, y = y, col = col or Color3.new(1, 0.2, 0.2), seed = math.random(1, 1e6), f = -1 }
end

function Impact.update(dt)
	cool = math.max(0, cool - dt)
	if not state then
		return
	end
	state.t += dt
	if state.t >= state.dur or Impact.level <= 0 then
		stop()
		return
	end
	local seq = SEQ[state.kind] or SEQ.kill
	local f = math.min(#seq - 1, math.floor(state.t / state.dur * #seq))
	if f ~= state.f then
		state.f = f
		local ok, err = pcall(layout, seq[f + 1], f)
		if not ok then
			warn("impact", err)
			stop()
			return
		end
	end
end

-- after the camera has moved this frame
function Impact.late()
	if state and #live > 0 then
		follow()
	end
end

Impact.stop = stop
Impact.active = function()
	return state ~= nil
end

return Impact

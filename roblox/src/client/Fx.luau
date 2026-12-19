--!nocheck
-- Particles, blood (in each fighter's own colour, never body chunks), splats and pools, rings, text pops,
-- tracers, lightning, explosions, sounds and the finishers.
local RS = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local Gfx = require(script.Parent.Gfx)
local Fighters = require(script.Parent.Fighters)
local Core = require(RS.Shared.Sim.Core)
local World = require(RS.Shared.Sim.World)

local G = Core.G
local S = Gfx.S
local put = Fighters.put
local rand, pick, TAU = Core.rand, Core.pick, Core.TAU
local HIDE = CFrame.new(0, -5000, 0)

local Fx = {}
Fx.gore = 1 -- 0 off, 1 low, 2 medium, 3 high
Fx.GOREK = { [0] = 0, 0.6, 1.1, 1.8 } -- Off, Low, Medium, High
Fx.volume = 1
local folder = Gfx.folder("Fx")
local decalFolder = Gfx.folder("Decals")
local guiFolder = Gfx.folder("Pops")

---------------------------------------------------------------- particle pool
local MAX = 700
-- performance mode lowers the particle cap
Fx.detail = 2 -- effects detail: 0 low, 1 medium, 2 high
Fx.chunks = 1 -- body chunks on kills (limbs blown off, bits flying)
local function capFor()
	local c = ({ 220, 450, 700 })[(Fx.detail or 2) + 1] or 700
	return Fx.perf and math.min(c, 260) or c
end
function Fx.setPerf(on)
	Fx.perf = on
	MAX = capFor()
end
function Fx.setDetail(lvl)
	Fx.detail = lvl
	MAX = capFor()
end
local pool = {}
local parts = {}
local live = {}
local function getPart(kind)
	local list = pool[kind]
	if not list then
		list = {}
		pool[kind] = list
	end
	local p = table.remove(list)
	if p then
		return p
	end
	if kind == "ball" then
		p = Gfx.part("S", "#ffffff", folder)
	elseif kind == "neon" then
		p = Gfx.part("N", "#ffffff", folder)
	elseif kind == "nball" then
		p = Gfx.part("S", "#ffffff", folder, Enum.Material.Neon)
	else
		p = Gfx.part("B", "#ffffff", folder)
	end
	return p
end
local function release(q)
	q.p.Transparency = 0
	put(q.p, HIDE)
	table.insert(pool[q.kind], q.p)
end

-- add a particle: x, y in web px; v in px/s; o = {k=kind, g=gravity, dr=drag, grow, sz, col, life, z, blood, vr, fade, stretch}
function Fx.part(x, y, vx, vy, life, sz, col, o)
	o = o or {}
	if #live >= MAX then
		release(table.remove(live, 1))
	end
	local kind = o.kind or "ball"
	local p = getPart(kind)
	p.Color = typeof(col) == "Color3" and col or Gfx.col(col)
	local q = {
		p = p,
		kind = kind,
		x = x,
		y = y,
		vx = vx,
		vy = vy,
		life = life,
		t = life,
		sz = sz,
		g = o.g or 0,
		dr = o.dr or 0,
		grow = o.grow or 0,
		z = o.z or 0.6,
		blood = o.blood,
		vr = o.vr or 0,
		rot = o.rot or 0,
		fade = o.fade ~= false,
		stretch = o.stretch,
		home = o.home,
		pull = o.pull,
		cx = o.cx,
		cy = o.cy,
		orbit = o.orbit,
		land = o.land,
		delay = o.delay or 0,
		thin = o.thin,
	}
	table.insert(live, q)
	return q
end

function Fx.sparks(x, y, ang, spread, n, col, s0, s1, life)
	for _ = 1, n do
		local a = ang + rand(-spread, spread)
		local s = rand(s0 or 200, s1 or 700)
		Fx.part(x, y, math.cos(a) * s, math.sin(a) * s, (life or 0.3) * rand(0.6, 1.2), rand(2, 3.5), col, { kind = "neon", g = 900, dr = 3, stretch = true })
	end
end

function Fx.smoke(x, y, n, col, sz, life)
	for _ = 1, n do
		local q = Fx.part(
			x + rand(-8, 8),
			y + rand(-8, 8),
			rand(-40, 40),
			rand(-90, -20),
			(life or 1) * rand(0.7, 1.3),
			(sz or 14) * rand(0.6, 1.3),
			col or "#555555",
			{ kind = "ball", dr = 1.5, grow = (sz or 14) * 1.4, z = -0.2 }
		)
		q.p.Transparency = 0.4
	end
end

function Fx.dust(x, y, n)
	for _ = 1, n do
		local q = Fx.part(x, y - 2, rand(-180, 180), rand(-90, -10), rand(0.3, 0.6), rand(4, 8), "#dddddd", { kind = "ball", dr = 4, grow = 14 })
		q.p.Transparency = 0.35
	end
end

function Fx.debris(x, y, n, col, sz, spd)
	sz, spd = sz or 6, spd or 500
	for _ = 1, n do
		Fx.part(
			x + rand(-10, 10),
			y + rand(-10, 10),
			rand(-spd, spd),
			rand(-spd * 1.2, spd * 0.2),
			rand(0.7, 1.4),
			rand(sz * 0.5, sz * 1.4),
			col,
			{ kind = "block", g = 1800, vr = rand(-15, 15), land = true }
		)
	end
end

function Fx.fire(x, y, n)
	for _ = 1, n or 6 do
		Fx.part(
			x + rand(-10, 10),
			y + rand(-10, 10),
			rand(-60, 60),
			rand(-220, -80),
			rand(0.25, 0.5),
			rand(6, 12),
			pick({ "#ffb347", "#ff6a1a", "#ffe27a" }),
			{ kind = "nball", grow = -14 }
		)
	end
end

---------------------------------------------------------------- rings and text (billboards)
local function billboard(x, y, w, h)
	local a = Instance.new("Part")
	a.Anchored, a.CanCollide, a.CanQuery, a.CanTouch, a.Transparency = true, false, false, false, 1
	a.Size = Vector3.new(0.1, 0.1, 0.1)
	a.CFrame = CFrame.new(x * S, -y * S, 2)
	a.Parent = guiFolder
	local bb = Instance.new("BillboardGui")
	bb.AlwaysOnTop = true
	bb.LightInfluence = 0
	bb.Size = UDim2.new(w * S, 0, h * S, 0)
	bb.Adornee = a
	bb.Parent = a
	return a, bb
end

local anims = {}
function Fx.ring(x, y, r, col, life, w)
	local a, bb = billboard(x, y, 2, 2)
	local fr = Instance.new("Frame")
	fr.AnchorPoint = Vector2.new(0.5, 0.5)
	fr.Position = UDim2.fromScale(0.5, 0.5)
	fr.Size = UDim2.fromScale(1, 1)
	fr.BackgroundTransparency = 1
	local uc = Instance.new("UICorner")
	uc.CornerRadius = UDim.new(0.5, 0)
	uc.Parent = fr
	local st = Instance.new("UIStroke")
	st.Color = typeof(col) == "Color3" and col or Gfx.col(col or "#ffffff")
	st.Thickness = w or 4
	st.Parent = fr
	fr.Parent = bb
	table.insert(anims, { kind = "ring", a = a, bb = bb, st = st, r = r, t = 0, life = life or 0.35, w = w or 4 })
end

function Fx.pop(x, y, text, col, size)
	local a, bb = billboard(x, y, 400, 60)
	bb.Size = UDim2.fromOffset(400, 60)
	local tl = Instance.new("TextLabel")
	tl.Size = UDim2.fromScale(1, 1)
	tl.BackgroundTransparency = 1
	tl.Font = Enum.Font.GothamBlack
	tl.Text = text
	tl.TextColor3 = Gfx.col(col or "#ffffff")
	tl.TextSize = size or 26
	tl.TextStrokeTransparency = 0.2
	tl.Parent = bb
	table.insert(anims, { kind = "pop", a = a, tl = tl, x = x, y = y, t = 0, life = 1.1 })
end

---------------------------------------------------------------- stretched one-shot lines (tracers, beams, lightning)
local lines = {}
function Fx.line(x1, y1, x2, y2, col, w, life, z)
	local p = getPart("neon")
	p.Color = Gfx.col(col or "#ffd96a")
	local cf, len = Gfx.segCF(x1, y1, x2, y2, z or 0.5)
	p.Size = Vector3.new(math.max(0.05, len), (w or 4) * S, (w or 4) * S)
	put(p, cf)
	table.insert(lines, { p = p, t = life or 0.12, life = life or 0.12 })
end

function Fx.jagged(x1, y1, x2, y2, n, amp, col, w, life)
	local dx, dy = x2 - x1, y2 - y1
	local l = math.max(1, math.sqrt(dx * dx + dy * dy))
	local nx, ny = -dy / l, dx / l
	local px, py = x1, y1
	for i = 1, n do
		local k = i / n
		local o = i == n and 0 or rand(-amp, amp) * math.sin(k * math.pi)
		local qx, qy = x1 + dx * k + nx * o, y1 + dy * k + ny * o
		Fx.line(px, py, qx, qy, col, w, life)
		px, py = qx, qy
	end
end

---------------------------------------------------------------- blood: drops, splats on platforms, pools, drips
local decals = {}
local MAXDECALS = 260
function Fx.splat(x, y, r, col, onWall)
	if (Fx.GOREK[Fx.gore] or 0) == 0 then
		return
	end
	local p = Gfx.part("Y", "#000000", decalFolder)
	p.Color = col
	p.Material = Enum.Material.SmoothPlastic
	local d = r * 2 * S
	if onWall then
		p.Size = Vector3.new(0.08, d * rand(0.8, 1.6), d)
		p.CFrame = CFrame.new(x * S, -y * S, 0.95) * CFrame.Angles(0, math.pi / 2, 0)
	else
		-- flat smear along the platform top, seen edge-on as a thin stain with a tiny drip
		p.Size = Vector3.new(r * rand(1.2, 2.6) * S, 1.6 * S, 1.2)
		p.Shape = Enum.PartType.Block
		p.CFrame = CFrame.new(x * S, -(y - 0.6) * S, 0.1)
	end
	table.insert(decals, p)
	if #decals > MAXDECALS then
		table.remove(decals, 1):Destroy()
	end
end

function Fx.clearDecals()
	decalFolder:ClearAllChildren()
	decals = {}
	Fx.pools = {}
end

-- a spray of droplets in the victim's colour
function Fx.blood(x, y, dx, dy, col, n, speed)
	if (Fx.GOREK[Fx.gore] or 0) == 0 then
		return
	end
	n = math.max(1, math.floor(n * (Fx.GOREK[Fx.gore] or 0.35)))
	local dark = Gfx.darken(col, 0.25)
	local base = math.atan2(dy, dx)
	for _ = 1, n do
		local a = base + rand(-0.6, 0.6)
		local s = rand(0.3, 1) * (speed or 600)
		Fx.part(
			x,
			y,
			math.cos(a) * s + rand(-60, 60),
			math.sin(a) * s - rand(60, 220),
			rand(0.6, 1.4),
			rand(2.2, 4.8),
			dark,
			{ kind = "ball", g = 1500, dr = 0.6, blood = dark }
		)
	end
	-- a short mist
	for _ = 1, math.floor(n / 3) do
		local q = Fx.part(x, y, rand(-80, 80) + dx * 0.1, rand(-80, 40), rand(0.25, 0.45), rand(5, 9), dark, { kind = "ball", dr = 3, grow = 12 })
		q.p.Transparency = 0.45
	end
end

-- dying bodies leave a slowly spreading pool under them
Fx.pools = {}
function Fx.pool(x, y, col)
	if (Fx.gore or 0) < 2 then
		return
	end
	local p = Gfx.part("B", "#000000", decalFolder)
	p.Color = Gfx.darken(col, 0.35)
	p.Size = Vector3.new(4 * S, 2 * S, 1.4)
	p.CFrame = CFrame.new(x * S, -(y - 0.8) * S, 0.05)
	table.insert(Fx.pools, { p = p, x = x, y = y, w = 4, max = rand(40, 70) * (Fx.GOREK[Fx.gore] or 0.35) })
	table.insert(decals, p)
end

---------------------------------------------------------------- sounds
-- The game's own synthesized sounds (roblox/sounds, uploaded when publishing) are used when their asset IDs
-- exist; until then it falls back to Roblox's built-in files below.
local OWN = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("SoundIds"))
local SND = {
	jump = { "rbxasset://sounds/action_jump.mp3", 0.35 },
	land = { "rbxasset://sounds/action_jump_land.mp3", 0.5 },
	punch = { "rbxasset://sounds/swordlunge.wav", 0.5, 1.4 },
	whoosh = { "rbxasset://sounds/swordslash.wav", 0.25, 1.3 },
	slash = { "rbxasset://sounds/swordslash.wav", 0.5 },
	clang = { "rbxasset://sounds/unsheath.wav", 0.5, 1.2 },
	shatter = { "rbxasset://sounds/glassbreak.wav", 0.5 },
	pickup = { "rbxasset://sounds/electronicpingshort.wav", 0.4 },
	tick = { "rbxasset://sounds/clickfast.wav", 0.5 },
	boom = { "rbxasset://sounds/collide.wav", 0.9, 0.6 },
	crate = { "rbxasset://sounds/snap.wav", 0.6 },
	saw = { "rbxasset://sounds/swordslash.wav", 0.6, 0.6 },
	crush = { "rbxasset://sounds/collide.wav", 0.9, 0.5 },
	shot = { "rbxasset://sounds/paintball.wav", 0.45 },
	shotBig = { "rbxasset://sounds/Rocket shot.wav", 0.5, 1.3 },
	rocket = { "rbxasset://sounds/Rocket shot.wav", 0.5 },
	flame = { "rbxasset://sounds/Rocket whoosh 01.wav", 0.15, 1.6 },
	splat = { "rbxasset://sounds/splat.wav", 0.5 },
	hurt = { "rbxasset://sounds/uuhhh.mp3", 0.35, 1.2 },
	die = { "rbxasset://sounds/uuhhh.mp3", 0.6 },
	freeze = { "rbxasset://sounds/glassbreak.wav", 0.3, 1.6 },
	bounce = { "rbxasset://sounds/action_jump.mp3", 0.5, 0.7 },
	hole = { "rbxasset://sounds/Rocket whoosh 01.wav", 0.6, 0.5 },
	zap = { "rbxasset://sounds/electronicpingshort.wav", 0.5, 0.6 },
	button = { "rbxasset://sounds/button.wav", 0.5 },
	win = { "rbxasset://sounds/electronicpingshort.wav", 0.6, 0.8 },
	go = { "rbxasset://sounds/electronicpingshort.wav", 0.7, 1.2 },
	parry = { "rbxasset://sounds/unsheath.wav", 0.7, 1.6 },
	coin = { "rbxasset://sounds/electronicpingshort.wav", 0.4, 1.5 },
}
SND.punchHeavy = SND.punchHeavy or { "rbxasset://sounds/swordlunge.wav", 0.7, 0.9 }
SND.drop = SND.drop or { "rbxasset://sounds/electronicpingshort.wav", 0.4, 0.6 }
SND.kc = SND.kc or { "rbxasset://sounds/Rocket whoosh 01.wav", 0.5, 0.4 }
for name, d in SND do
	if OWN[name] then
		-- own sounds are mixed to the same level, so they share one volume curve
		SND[name] = { OWN[name], math.min(1, d[2] * 1.3), 1 }
	end
end
local sndPool = {}
local sndFolder = Instance.new("Folder")
sndFolder.Name = "RRSounds"
sndFolder.Parent = SoundService
function Fx.snd(name, pitch, vol)
	local d = SND[name]
	if not d or Fx.volume <= 0 then
		return
	end
	local list = sndPool[name]
	if not list then
		list = {}
		sndPool[name] = list
	end
	local s = nil
	for _, c in list do
		if not c.IsPlaying then
			s = c
			break
		end
	end
	if not s then
		if #list >= 6 then
			s = list[1]
		else
			s = Instance.new("Sound")
			s.SoundId = d[1]
			s.Parent = sndFolder
			table.insert(list, s)
		end
	end
	s.Volume = d[2] * (vol or 1) * Fx.volume
	s.PlaybackSpeed = (d[3] or 1) * (pitch or rand(0.92, 1.08))
	s.TimePosition = 0
	s:Play()
end

---------------------------------------------------------------- dynamic lights (muzzle flashes, explosions, impacts)
local lights = {}
local lightFree = {}
local lightFolder = Gfx.folder("Lights")
function Fx.light(x, y, range, col, life, bright)
	if #lights > 24 then
		return
	end
	local L = table.remove(lightFree)
	if not L then
		local a = Instance.new("Part")
		a.Anchored, a.CanCollide, a.CanQuery, a.CanTouch = true, false, false, false
		a.Transparency = 1
		a.Size = Vector3.new(0.1, 0.1, 0.1)
		a.Parent = lightFolder
		local pl = Instance.new("PointLight")
		pl.Shadows = false
		pl.Parent = a
		L = { a = a, pl = pl }
	end
	L.a.CFrame = CFrame.new(x * Gfx.S, -y * Gfx.S, 2)
	L.pl.Color = Gfx.col(col or "#ffd27a")
	L.pl.Range = range
	L.b0 = bright or 3
	L.pl.Brightness = L.b0
	L.pl.Enabled = true
	L.t, L.life = life or 0.15, life or 0.15
	table.insert(lights, L)
end
local function updateLights(dt)
	for i = #lights, 1, -1 do
		local L = lights[i]
		L.t -= dt
		if L.t <= 0 then
			L.pl.Enabled = false
			table.remove(lights, i)
			table.insert(lightFree, L)
		else
			L.pl.Brightness = L.b0 * (L.t / L.life)
		end
	end
end

---------------------------------------------------------------- explosions
function Fx.boom(x, y, R)
	Fx.light(x, y, math.clamp(R / 6, 14, 40), "#ffb347", 0.45, 6)
	Fx.ring(x, y, R * 1.3, "#ffe3a0", 0.32, 10)
	Fx.ring(x, y, R * 0.8, "#ffffff", 0.18, 4)
	for _ = 1, 22 do
		local a, s = rand(0, TAU), rand(50, 520)
		Fx.part(
			x,
			y,
			math.cos(a) * s,
			math.sin(a) * s,
			rand(0.3, 0.7),
			rand(14, 30),
			pick({ "#ffef9a", "#ffb347", "#ff6a1a", "#ff3d1a" }),
			{ kind = "nball", dr = 4, grow = -10 }
		)
	end
	for _ = 1, 14 do
		local a, s = rand(0, TAU), rand(30, 260)
		local q = Fx.part(
			x + math.cos(a) * 20,
			y + math.sin(a) * 20,
			math.cos(a) * s,
			math.sin(a) * s - 60,
			rand(1, 2.2),
			rand(18, 34),
			pick({ "#3a3a3a", "#555555", "#2a2525" }),
			{ kind = "ball", dr = 2.2, grow = 30, z = -0.3 }
		)
		q.p.Transparency = 0.3
	end
	Fx.sparks(x, y, 0, math.pi, 24, "#ffd27a", 300, 1300, 0.6)
	Fx.debris(x, y, 8, "#2b2b2b", 5, 600)
	local fl = Fx.part(x, y, 0, 0, 0.3, R * 1.1, "#fff3c0", { kind = "nball", grow = -R * 2.5 })
	fl.p.Transparency = 0.2
	Fx.splatScorch(x, y, R)
	Fx.snd("boom", rand(0.8, 1), math.min(1.5, R / 120))
	Fx.shake(math.max(8, R / 4.5))
end

function Fx.splatScorch(x, y, R)
	local s = World.solidAt(x, y + 20, true) or World.solidAt(x, y + 60, true)
	if s then
		local p = Gfx.part("B", "#1a1414", decalFolder)
		p.Size = Vector3.new(R * 0.9 * S, 2 * S, 1.3)
		p.Transparency = 0.25
		p.CFrame = CFrame.new(x * S, -(s.y - 0.5) * S, 0.08)
		table.insert(decals, p)
	end
end

Fx.shake = function() end -- set by Main

---------------------------------------------------------------- finishers (play on the round's last kill)
local function burst(x, y, n, sp, cols, o)
	o = o or {}
	for _ = 1, n do
		local a = rand(0, TAU)
		local s = sp * rand(0.4, 1)
		local col = type(cols) == "table" and pick(cols) or cols
		Fx.part(
			x,
			y,
			math.cos(a) * s,
			math.sin(a) * s + (o.up or 0),
			rand(o.l0 or 0.8, o.l1 or 1.6),
			rand(o.s0 or 4, o.s1 or 9),
			col,
			{ kind = o.kind or "nball", g = o.g or 600, dr = o.dr or 1, vr = rand(-12, 12), grow = o.grow }
		)
	end
end

local FIN = {}
FIN["Thunderclap"] = function(x, y)
	for i = 1, 4 do
		task.delay(i * 0.08, function()
			Fx.jagged(x + rand(-60, 60), y - 900, x + rand(-10, 10), y, 14, 40, "#9fe8ff", 6, 0.5)
		end)
	end
	Fx.ring(x, y + 30, 160, "#9fe8ff", 0.5, 8)
	burst(x, y, 40, 700, { "#bff4ff", "#ffffff" })
end
FIN["Firework Show"] = function(x, y)
	local cs = { "#ff4b4b", "#4dd0ff", "#ffd23a", "#7dff6a", "#ff6bd0" }
	for i = 0, 4 do
		task.delay(i * 0.22, function()
			local bx, by, c = x + rand(-260, 260), y - rand(220, 420), pick(cs)
			burst(bx, by, 60, 420, c, { g = 200, dr = 1.2 })
			Fx.ring(bx, by, 120, c, 0.4, 5)
			Fx.snd("boom", 1.6, 0.5)
		end)
	end
end
FIN["Black Hole"] = function(x, y)
	for _ = 1, 120 do
		local a, r = rand(0, TAU), rand(80, 260)
		Fx.part(
			x + math.cos(a) * r,
			y + math.sin(a) * r,
			0,
			0,
			rand(1, 1.8),
			rand(3, 6),
			pick({ "#b56bff", "#ff5ad8", "#6a4dff" }),
			{ kind = "nball", pull = 4, cx = x, cy = y, orbit = 5 }
		)
	end
	local core = Fx.part(x, y, 0, 0, 1.8, 40, "#05020a", { kind = "ball", grow = -10, fade = false })
	core.z = 1
	Fx.snd("hole", 0.5, 1)
end
FIN["Confetti Storm"] = function(x, y)
	burst(
		x,
		y - 40,
		160,
		620,
		{ "#ff4b4b", "#4dd0ff", "#ffd23a", "#7dff6a", "#ffffff" },
		{ kind = "block", g = 420, dr = 0.6, l0 = 1.6, l1 = 2.6, s0 = 5, s1 = 9, up = -200 }
	)
end
FIN["Spirit Rise"] = function(x, y, col)
	for _ = 1, 70 do
		local q =
			Fx.part(x + rand(-30, 30), y + rand(-60, 20), rand(-20, 20), rand(-260, -120), rand(1.4, 2.4), rand(4, 8), "#e8f4ff", { kind = "nball", dr = 0.3 })
		q.p.Transparency = 0.3
	end
	Fx.ghost = { x = x, y = y, col = col, t = 2.2 }
end
FIN["Ice Shatter"] = function(x, y)
	burst(x, y - 40, 90, 560, { "#bff4ff", "#7ad8ff", "#ffffff" }, { kind = "block", g = 900, dr = 0.6, s0 = 4, s1 = 8 })
	Fx.ring(x, y, 140, "#bff4ff", 0.4, 6)
	Fx.snd("shatter", 0.8, 1)
end
FIN["Inferno Pillar"] = function(x, y)
	for i = 1, 140 do
		Fx.part(
			x + math.cos(i) * 30,
			y + 20,
			rand(-30, 30),
			rand(-800, -300),
			rand(0.8, 1.6),
			rand(8, 16),
			pick({ "#ffef9a", "#ffb347", "#ff6a1a" }),
			{ kind = "nball", grow = -6, dr = 0.5 }
		)
	end
	Fx.smoke(x, y - 200, 12, "#2a2020", 30, 2)
end
FIN["Gold Rush"] = function(x, y)
	burst(x, y - 50, 90, 640, "#ffd23a", { kind = "block", g = 1200, dr = 0.7, l0 = 1.5, l1 = 2.4, s0 = 5, s1 = 7, up = -300 })
	Fx.snd("coin", 1, 1)
end
FIN["Orbital Strike"] = function(x, y)
	Fx.ring(x, y, 160, "#ff3355", 0.8, 4)
	task.delay(0.55, function()
		Fx.line(x, y - 1400, x, y, "#ff3355", 34, 0.6)
		Fx.line(x, y - 1400, x, y, "#ffffff", 12, 0.6)
		Fx.boom(x, y, 200)
	end)
end
FIN["Pixel Delete"] = function(x, y, col)
	for _ = 1, 140 do
		Fx.part(
			x + rand(-20, 20),
			y + rand(-50, 50),
			rand(-80, 80),
			rand(-200, -40),
			rand(1, 2),
			7,
			pick({ col, Color3.new(1, 1, 1), Color3.fromRGB(0, 255, 120) }),
			{ kind = "block", dr = 0.5 }
		)
	end
end
FIN["Galaxy Swirl"] = function(x, y)
	for arm = 0, 2 do
		for i = 0, 49 do
			local a, R = arm * TAU / 3 + i * 0.12, 20 + i * 5
			Fx.part(
				x + math.cos(a) * R,
				y - 50 + math.sin(a) * R * 0.4,
				0,
				0,
				rand(1.5, 2.2),
				rand(3, 6),
				pick({ "#b56bff", "#4dd0ff", "#ffffff", "#ff6bd0" }),
				{ kind = "nball", orbit = 3, cx = x, cy = y - 50 }
			)
		end
	end
end
FIN["Meteor"] = function(x, y)
	local sx, sy = x - 500, y - 900
	for i = 0, 19 do
		task.delay(i * 0.02, function()
			local q = Fx.part(
				sx + (x - sx) * i / 20,
				sy + (y - sy) * i / 20,
				0,
				0,
				0.6,
				26 - i * 0.6,
				pick({ "#ffb347", "#ff6a1a", "#ffef9a" }),
				{ kind = "nball", grow = -20 }
			)
			q.z = 1
		end)
	end
	task.delay(0.42, function()
		Fx.boom(x, y, 180)
	end)
end
FIN["Blood Geyser"] = function(x, y, col)
	for i = 0, 10 do
		task.delay(i * 0.06, function()
			Fx.blood(x, y + 10, rand(-0.15, 0.15), -1, col, 14, 1300)
		end)
	end
	Fx.snd("splat", 0.8, 1)
end
FIN["Paint Bomb"] = function(x, y, col, kcol)
	local c = kcol or col
	burst(x, y - 30, 100, 900, { c, c:Lerp(Color3.new(1, 1, 1), 0.3) }, { kind = "ball", g = 1300, dr = 0.3, s0 = 4, s1 = 9 })
	for _ = 1, 10 do
		Fx.splat(x + rand(-260, 260), y + rand(-10, 4), rand(10, 26), c, false)
	end
	Fx.snd("splat", 1, 1)
end
FIN["Spotlight"] = function(x, y, col)
	Fx.spot = { x = x, y = y, t = 2.4 }
	for _ = 1, 30 do
		Fx.part(x + rand(-40, 40), y - rand(300, 600), 0, rand(40, 120), rand(1.5, 2.4), rand(2, 4), "#fff6c0", { kind = "nball" })
	end
end
FIN["Disco Fever"] = function(x, y)
	local cs = { "#ff4b4b", "#4dd0ff", "#ffd23a", "#7dff6a", "#ff6bd0", "#b56bff" }
	local ball = Fx.part(x, y - 260, 0, 0, 2.6, 40, "#d8dce6", { kind = "ball", fade = false })
	ball.p.Material = Enum.Material.Glass
	for i = 0, 11 do
		task.delay(i * 0.18, function()
			local a = rand(0.3, math.pi - 0.3)
			Fx.line(x, y - 260, x + math.cos(a) * 600, y - 260 + math.sin(a) * 600, pick(cs), 10, 0.2, -0.2)
		end)
	end
	burst(x, y - 260, 50, 300, cs, { g = 200 })
end
FIN["Heartbreak"] = function(x, y)
	for _ = 1, 40 do
		local q = Fx.part(
			x + rand(-40, 40),
			y - 40 + rand(-20, 20),
			rand(-200, 200),
			rand(-400, -100),
			rand(1.2, 2),
			rand(6, 11),
			pick({ "#ff4b8a", "#ff2e6a", "#ffb3d0" }),
			{ kind = "nball", g = 250, dr = 0.5 }
		)
		q.rot = 0.785
	end
	Fx.pop(x, y - 140, "</3", "#ff4b8a", 40)
end
FIN["Tornado"] = function(x, y)
	for i = 0, 140 do
		local h = i * 4
		Fx.part(
			x + math.cos(i * 0.7) * (10 + h * 0.25),
			y - h * 0.8,
			0,
			-60,
			rand(1.2, 2),
			rand(4, 8),
			pick({ "#c8c8c8", "#9a9a9a", "#e8e8e8" }),
			{ kind = "ball", orbit = 6, cx = x, cy = y - h * 0.8 }
		)
	end
	Fx.snd("hole", 1.2, 0.8)
end
FIN["Rocket Ride"] = function(x, y)
	for i = 0, 30 do
		task.delay(i * 0.03, function()
			Fx.fire(x + rand(-6, 6), y - i * 40, 3)
			Fx.smoke(x, y - i * 40 + 30, 1, "#888888", 14, 1)
		end)
	end
	task.delay(1, function()
		burst(x, y - 1250, 70, 500, { "#ffd23a", "#ff4b4b", "#ffffff" }, { g = 300 })
	end)
	Fx.rocket = { t = 1, y0 = y }
	Fx.snd("rocket", 0.8, 1)
end
FIN["Shockwave"] = function(x, y)
	for i = 0, 3 do
		task.delay(i * 0.1, function()
			Fx.ring(x, y, 120 + i * 90, "#ffffff", 0.45, 10 - i * 2)
		end)
	end
	Fx.dust(x, y + 30, 30)
	Fx.shake(16)
end
FIN["Royal Decree"] = function(x, y)
	for _ = 1, 60 do
		Fx.part(
			x + rand(-300, 300),
			y - rand(400, 700),
			rand(-30, 30),
			rand(80, 200),
			rand(2, 3),
			rand(5, 8),
			pick({ "#ffd23a", "#ffffff", "#c8303a" }),
			{ kind = "block", vr = rand(-8, 8), dr = 0.3 }
		)
	end
	Fx.pop(x, y - 160, "BY ROYAL DECREE", "#ffd23a", 34)
	Fx.ring(x, y - 40, 180, "#ffd23a", 0.6, 8)
end

function Fx.finisher(name, x, y, col, kcol)
	local f = FIN[name]
	if f then
		f(x, y, col, kcol)
		Fx.shake(14)
		return true
	end
	return false
end

---------------------------------------------------------------- per-frame update
function Fx.update(dt, camZoom)
	updateLights(dt)
	for i = #live, 1, -1 do
		local q = live[i]
		if q.delay > 0 then
			q.delay -= dt
			put(q.p, HIDE)
			continue
		end
		q.t -= dt
		if q.t <= 0 then
			table.remove(live, i)
			release(q)
			continue
		end
		if q.pull and q.cx then
			local dx, dy = q.cx - q.x, q.cy - q.y
			q.vx += dx * q.pull * dt * 4
			q.vy += dy * q.pull * dt * 4
		end
		if q.orbit and q.cx then
			local dx, dy = q.x - q.cx, q.y - q.cy
			local a = q.orbit * dt
			q.x = q.cx + dx * math.cos(a) - dy * math.sin(a)
			q.y = q.cy + dx * math.sin(a) + dy * math.cos(a)
		end
		q.vy += q.g * dt
		if q.dr > 0 then
			local f = math.max(0, 1 - q.dr * dt)
			q.vx *= f
			q.vy *= f
		end
		local nx, ny = q.x + q.vx * dt, q.y + q.vy * dt
		-- blood drops land and stain what they hit
		if (q.blood or q.land) and q.vy > 0 and G.map then
			local s = World.solidAt(nx, ny, true)
			if s then
				if q.blood then
					local onWall = not s.oneway and q.y > s.y + 3
					Fx.splat(nx, onWall and ny or s.y, q.sz * rand(1.1, 2.2), q.blood, onWall)
					table.remove(live, i)
					release(q)
					continue
				else
					ny = s.y - 1
					q.vy *= -0.3
					q.vx *= 0.6
					q.vr *= 0.5
				end
			end
		end
		q.x, q.y = nx, ny
		q.rot += q.vr * dt
		if q.grow ~= 0 then
			q.sz = math.max(0.3, q.sz + q.grow * dt)
		end
		local d = q.sz * S
		local cf
		if q.stretch then
			local sp = math.sqrt(q.vx * q.vx + q.vy * q.vy)
			local L = math.max(q.sz, sp * 0.02)
			q.p.Size = Vector3.new(L * S, d * 0.6, d * 0.6)
			cf = Gfx.cf(q.x, q.y, q.z, math.atan2(q.vy, q.vx))
		else
			q.p.Size = Vector3.new(d, d, d)
			cf = Gfx.cf(q.x, q.y, q.z, q.rot)
		end
		if q.fade and q.t < q.life * 0.4 then
			q.p.Transparency = math.max(q.p.Transparency, 1 - q.t / (q.life * 0.4))
		end
		put(q.p, cf)
	end
	for i = #lines, 1, -1 do
		local L = lines[i]
		L.t -= dt
		if L.t <= 0 then
			table.remove(lines, i)
			L.p.Transparency = 0
			put(L.p, HIDE)
			table.insert(pool.neon, L.p)
		else
			L.p.Transparency = 1 - L.t / L.life
		end
	end
	for i = #anims, 1, -1 do
		local A = anims[i]
		A.t += dt
		local k = A.t / A.life
		if k >= 1 then
			A.a:Destroy()
			table.remove(anims, i)
		elseif A.kind == "ring" then
			local r = A.r * (0.2 + 0.8 * (1 - (1 - k) ^ 3))
			A.bb.Size = UDim2.new(r * 2 * S, 0, r * 2 * S, 0)
			A.st.Transparency = k
			A.st.Thickness = A.w * (1 - k * 0.6) * (camZoom or 1)
		elseif A.kind == "pop" then
			A.a.CFrame = CFrame.new(A.x * S, -(A.y - A.t * 50) * S, 2)
			A.tl.TextTransparency = k > 0.7 and (k - 0.7) / 0.3 or 0
			A.tl.TextStrokeTransparency = 0.2 + (k > 0.7 and (k - 0.7) / 0.3 or 0)
		end
	end
	-- pools spread
	for i = #Fx.pools, 1, -1 do
		local P = Fx.pools[i]
		if P.w < P.max then
			P.w += dt * 14
			P.p.Size = Vector3.new(P.w * S, 2 * S, 1.4)
		else
			table.remove(Fx.pools, i)
		end
	end
end

function Fx.clear()
	for _, q in live do
		release(q)
	end
	live = {}
	for _, A in anims do
		A.a:Destroy()
	end
	anims = {}
	Fx.clearDecals()
end

return Fx

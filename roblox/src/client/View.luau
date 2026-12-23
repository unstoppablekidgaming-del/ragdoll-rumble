--!nocheck
-- The stage: flat side-on camera, sky backdrop with parallax silhouettes, platforms, hazards and weather.
local RS = game:GetService("ReplicatedStorage")
local Gfx = require(script.Parent.Gfx)
local Fighters = require(script.Parent.Fighters)
local Core = require(RS.Shared.Sim.Core)
local World = require(RS.Shared.Sim.World)
local Themes = require(RS.Shared.Data.Themes)
local BgProps = require(script.Parent.BgProps)

local G = Core.G
local S = Gfx.S
local put = Fighters.put
local HIDE = CFrame.new(0, -5000, 0)
local FOV = 9

local View = {}
local cam = workspace.CurrentCamera
local stage = Gfx.folder("Stage")
local sky = Gfx.folder("Sky")
View.cam = { x = 900, y = 500, w = 1800, shake = 0, trauma = 0, zoomTo = nil, focus = nil, focusT = 0, punch = 0 }

-- a quick zoom-in kick on big hits (decays on its own)
function View.zoomPunch(k)
	View.cam.punch = math.min(0.08, View.cam.punch + k)
end

-- a shove of the camera in the direction of a blow; it springs straight back
function View.kick(x, y)
	local C, m = View.cam, math.min(1, View.shakeMul or 1)
	C.kx = math.clamp((C.kx or 0) + x * m, -26, 26)
	C.ky = math.clamp((C.ky or 0) + y * m, -26, 26)
end

---------------------------------------------------------------- palettes
local STYLE = {
	wood = { body = "#7a4e2c", lip = "#a8743e", mat = Enum.Material.WoodPlanks },
	metal = { body = "#4f5560", lip = "#7f8794", mat = Enum.Material.DiamondPlate },
	stone = { body = "#6e685c", lip = "#9c9686", mat = Enum.Material.Slate },
	rock = { body = "#4e463f", lip = "#6e655b", mat = Enum.Material.Rock },
	ice = { body = "#8fc4e0", lip = "#e2f6ff", mat = Enum.Material.Ice },
	grass = { body = "#5e4129", lip = "#58b83a", mat = Enum.Material.Ground, lipMat = Enum.Material.Grass },
	sand = { body = "#c8a466", lip = "#e2c48a", mat = Enum.Material.Sand },
	moon = { body = "#73737f", lip = "#a2a2b0", mat = Enum.Material.Basalt },
	building = { body = "#24222f", lip = "#46425a", mat = Enum.Material.Concrete },
	toy = { body = "#3d8cff", lip = "#ffd23a", mat = Enum.Material.SmoothPlastic },
	lim_carpet = { body = "#b9a65a", lip = "#cdbd78", mat = Enum.Material.Fabric },
	lim_tile = { body = "#cfe6ec", lip = "#f2fbff", mat = Enum.Material.CeramicTiles },
	lim_concrete = { body = "#7c7c78", lip = "#9a9a96", mat = Enum.Material.Concrete },
	lim_metal = { body = "#5c5c60", lip = "#8a8a90", mat = Enum.Material.Metal },
}

local function lighten(c, k)
	return c:Lerp(Color3.new(1, 1, 1), k)
end

---------------------------------------------------------------- camera
cam.CameraType = Enum.CameraType.Scriptable
cam.FieldOfView = FOV

function View.screenToWorld(px, py)
	local ray = cam:ViewportPointToRay(px, py)
	if math.abs(ray.Direction.Z) < 1e-6 then
		return 0, 0
	end
	local t = -ray.Origin.Z / ray.Direction.Z
	local p = ray.Origin + ray.Direction * t
	return p.X / S, -p.Y / S
end

function View.worldToScreen(x, y)
	local v, on = cam:WorldToViewportPoint(Vector3.new(x * S, -y * S, 0))
	return v.X, v.Y, on
end

function View.addShake(px)
	View.cam.trauma = math.min(1, View.cam.trauma + px / 30 * (View.shakeMul or 1))
end

-- frame the living fighters, like the web camera
function View.updateCamera(dt, fighters)
	local m = G.map
	if not m then
		return
	end
	local C = View.cam
	cam = workspace.CurrentCamera
	if cam.CameraType ~= Enum.CameraType.Scriptable then
		cam.CameraType = Enum.CameraType.Scriptable
		cam.FieldOfView = FOV
	end
	local vp = cam.ViewportSize
	local aspect = vp.X / math.max(1, vp.Y)
	local minx, maxx, miny, maxy, n = 1e9, -1e9, 1e9, -1e9, 0
	for _, p in fighters do
		local y = math.min(p.y, m.killY - 100)
		minx, maxx = math.min(minx, p.x), math.max(maxx, p.x)
		miny, maxy = math.min(miny, y - 80), math.max(maxy, y)
		n += 1
	end
	if n == 0 then
		minx, maxx, miny, maxy = 0, m.W, 0, m.H
	end
	local bw = math.max(maxx - minx + 720, 1100)
	local bh = math.max(maxy - miny + 540, 680)
	local fitW = math.max(m.W + 240, (m.H + 200) * aspect)
	local minW = math.min(fitW, math.max(1300, 800 * aspect))
	local w = math.clamp(math.max(bw, bh * aspect), minW, fitW)
	local cx, cy = (minx + maxx) / 2, (miny + maxy) / 2 - 30
	if C.focusT > 0 and C.focus then
		C.focusT -= dt
		local k = math.clamp(C.focusT / 0.4, 0, 1)
		cx = Core.lerp(cx, C.focus.x, 0.8 * k)
		cy = Core.lerp(cy, C.focus.y, 0.8 * k)
		w = Core.lerp(w, math.max(700, w / 1.9), k)
	end
	local hw, hh = w / 2, w / aspect / 2
	cx = (m.W + 240) > hw * 2 and math.clamp(cx, -120 + hw, m.W + 120 - hw) or m.W / 2
	cy = (m.H + 200) > hh * 2 and math.clamp(cy, -100 + hh, m.H + 100 - hh) or m.H / 2
	local O = View.override -- kill cam / finisher close-ups
	if O then
		cx, cy, w = O.x, O.y, O.w
	end
	if View.menuMode then
		-- behind the main menu: slide the fight to the right of the menu column
		cx -= hw * 0.32
	end
	local k = 1 - math.exp(-dt * (View.snap and 60 or (O and O.k) or 4))
	View.snap = false
	C.x = Core.lerp(C.x, cx, k)
	C.y = Core.lerp(C.y, cy, k)
	C.w = Core.lerp(C.w, w, k)
	C.trauma = math.max(0, C.trauma - dt * 1.7)
	C.punch = C.punch * math.exp(-dt * 9)
	local wDraw = C.w * (1 - C.punch)
	local sh = C.trauma * C.trauma * 22
	local ox, oy = (math.noise(os.clock() * 25, 1) * 2) * sh, (math.noise(os.clock() * 25, 7) * 2) * sh
	local kf = math.exp(-dt * 14)
	C.kx, C.ky = (C.kx or 0) * kf, (C.ky or 0) * kf
	ox += C.kx
	oy += C.ky
	local hS = wDraw / aspect * S
	local dist = (hS / 2) / math.tan(math.rad(FOV / 2))
	C.dist = dist
	cam.CFrame = CFrame.new((C.x + ox) * S, -(C.y + oy) * S, dist)
	-- the fight stays sharp, the scenery behind it goes soft (only the background layers sit far back)
	if not View.dof then
		local L = game:GetService("Lighting")
		local d = L:FindFirstChild("RRDepth") or Instance.new("DepthOfFieldEffect")
		d.Name = "RRDepth"
		d.NearIntensity = 0
		d.FarIntensity = 0.28
		d.Parent = L
		View.dof = d
	end
	View.dof.Enabled = not View.perf and View.real ~= false
	View.dof.FocusDistance = dist
	View.dof.InFocusRadius = 30
	View.dof.FarIntensity = View.override and 0.55 or 0.28
	cam.Focus = CFrame.new(C.x * S, -C.y * S, 0)
	View.updateSky(aspect)
end

---------------------------------------------------------------- sky backdrop
local back, grad, sun, layers = nil, nil, nil, {}
local weatherPart = nil

local function buildSky(theme)
	sky:ClearAllChildren()
	layers = {}
	back = Gfx.part("B", "#ffffff", sky)
	back.Size = Vector3.new(400, 300, 1)
	local sg = Instance.new("SurfaceGui")
	sg.Face = Enum.NormalId.Back
	sg.LightInfluence = 0
	sg.CanvasSize = Vector2.new(200, 150)
	sg.Parent = back
	local fr = Instance.new("Frame")
	fr.Size = UDim2.fromScale(1, 1)
	fr.BorderSizePixel = 0
	fr.BackgroundColor3 = Color3.new(1, 1, 1)
	fr.Parent = sg
	grad = Instance.new("UIGradient")
	local s = theme.sky or { "#30304a", "#60608a", "#a0a0c0" }
	grad.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0, Gfx.col(s[1])),
		ColorSequenceKeypoint.new(0.55, Gfx.col(s[2])),
		ColorSequenceKeypoint.new(1, Gfx.col(s[3])),
	})
	grad.Rotation = 90
	grad.Parent = fr
	-- the sun / moon
	if theme.sun then
		sun = Gfx.part("N", theme.sun.c, sky)
		sun.Shape = Enum.PartType.Ball
		local d = theme.sun.r * 2 * S * 1.6
		sun.Size = Vector3.new(d, d, d)
		sun:SetAttribute("fx", theme.sun.x)
		sun:SetAttribute("fy", theme.sun.y)
		local halo = Gfx.part("N", theme.sun.glow or theme.sun.c, sky)
		halo.Shape = Enum.PartType.Ball
		halo.Transparency = 0.8
		halo.Size = Vector3.new(d * 2, d * 2, d * 2)
		halo.Name = "Halo"
	else
		sun = nil
	end
	-- two silhouette rows that drift slower than the stage
	local fog = Gfx.col(theme.fog or "#707090")
	local skyLow = Gfx.col(s[3])
	local W = (G.map and G.map.W or 2000) + 1600
	local city = theme.plat == "building" or theme.plat == "metal" or string.sub(theme.plat or "", 1, 4) == "lim_"
	for row = 1, 2 do
		local par = row == 1 and 0.55 or 0.3
		local col = skyLow:Lerp(fog, row == 1 and 0.35 or 0.15):Lerp(Color3.new(0, 0, 0), row == 1 and 0.35 or 0.15)
		local x = -800
		local L = { par = par, parts = {} }
		while x < W do
			local w = city and math.random(80, 220) or math.random(200, 420)
			local h = city and math.random(150, 520) * (row == 1 and 0.8 or 1.2) or math.random(120, 380)
			local p = Gfx.part(city and "B" or "S", "#000000", sky)
			p.Color = col
			p.Material = Enum.Material.SmoothPlastic
			if city then
				p.Size = Vector3.new(w * S, h * S, 1)
			else
				p.Size = Vector3.new(w * 1.6 * S, h * 2 * S, 1)
			end
			table.insert(L.parts, { p = p, x = x + w / 2, h = h, city = city })
			-- lit windows on buildings
			if city and row == 1 and math.random() < 0.7 then
				for _ = 1, math.random(2, 6) do
					local wnd = Gfx.part("N", theme.light or "#ffe08a", sky)
					wnd.Transparency = 0.35
					wnd.Size = Vector3.new(6 * S, 8 * S, 0.2)
					table.insert(
						L.parts,
						{ p = wnd, x = x + math.random(10, math.max(11, w - 10)), h = math.random(20, math.floor(h - 20)), wnd = true, base = h }
					)
				end
			end
			x += w + (city and math.random(10, 60) or math.random(-60, 40))
		end
		table.insert(layers, L)
	end
end

function View.updateSky(aspect)
	if not back or not G.map then
		return
	end
	local C = View.cam
	local d = C.dist or 300
	local function scaleAt(z)
		return (d - z) / d
	end
	local wS, hS = C.w * S, C.w / aspect * S
	-- the sky sits far behind the scenery props (which stand up to about one camera distance back)
	local zBack, zSun = -3.4 * d, -3.2 * d
	local k = scaleAt(zBack)
	put(back, CFrame.new(C.x * S, -C.y * S, zBack))
	local want = Vector3.new(wS * k * 1.3, hS * k * 1.3, 1)
	if (back.Size - want).Magnitude > 1 then
		back.Size = want
	end
	if sun then
		local ks = scaleAt(zSun)
		if not sun:GetAttribute("d0") then
			sun:SetAttribute("d0", sun.Size.X)
		end
		local sunW = sun:GetAttribute("d0") * ks
		if math.abs(sun.Size.X - sunW) > sunW * 0.04 then
			sun.Size = Vector3.new(sunW, sunW, sunW)
			local halo = sky:FindFirstChild("Halo")
			if halo then
				halo.Size = Vector3.new(sunW * 2, sunW * 2, sunW * 2)
			end
		end
		local sx = (C.x - C.w / 2 + C.w * (sun:GetAttribute("fx") or 0.7)) * S
		local sy = -(C.y - C.w / aspect / 2 + C.w / aspect * (sun:GetAttribute("fy") or 0.2)) * S
		local pos = CFrame.new(Vector3.new(C.x * S, -C.y * S, 0):Lerp(Vector3.new(sx, sy, 0), 1) * Vector3.new(1, 1, 0) + Vector3.new(0, 0, -100))
		pos = CFrame.new((pos.X - C.x * S) * ks + C.x * S, (pos.Y + C.y * S) * ks - C.y * S, zSun)
		put(sun, pos)
		local halo = sky:FindFirstChild("Halo")
		if halo then
			put(halo, pos * CFrame.new(0, 0, -2))
		end
	end
	BgProps.update(C)
	local floorY = G.map.H + 120
	for li, L in layers do
		local z = (li == 1 and -2.2 or -2.8) * d
		local ks = scaleAt(z)
		-- sizes follow the depth (only when the zoom has really changed)
		local grow = math.abs((L.k or 0) - ks) > ks * 0.04
		if grow then
			L.k = ks
		end
		for _, q in L.parts do
			if grow then
				q.size0 = q.size0 or q.p.Size
				q.p.Size = Vector3.new(q.size0.X * ks, q.size0.Y * ks, q.size0.Z)
			end
			-- parallax: these drift with the camera at par
			local x = q.x + C.x * (1 - L.par) - G.map.W / 2 * (1 - L.par)
			local base = floorY - (G.map.H * 0.15) * (li - 1)
			local y = q.wnd and (base - q.h) or (base - (q.city and q.h / 2 or 0))
			local wx = (x * S - C.x * S) * ks + C.x * S
			local wy = (-y * S + C.y * S) * ks - C.y * S
			put(q.p, CFrame.new(wx, wy, z + (q.wnd and 1 or 0)))
		end
	end
end

local function buildWeather(theme)
	if weatherPart then
		weatherPart:Destroy()
		weatherPart = nil
	end
	local w = theme.weather
	if not w or w == "none" or w == "birds" then
		return
	end
	weatherPart = Gfx.part("B", "#ffffff", stage)
	weatherPart.Transparency = 1
	local e = Instance.new("ParticleEmitter")
	e.LightInfluence = 0
	e.Rate = 60
	e.Lifetime = NumberRange.new(3, 5)
	e.Speed = NumberRange.new(20, 30)
	e.EmissionDirection = Enum.NormalId.Bottom
	e.SpreadAngle = Vector2.new(5, 5)
	e.Size = NumberSequence.new(0.15)
	e.Color = ColorSequence.new(Color3.new(1, 1, 1))
	e.Transparency = NumberSequence.new(0.3)
	if w == "rain" or w == "heavyrain" then
		e.Rate = w == "heavyrain" and 260 or 140
		e.Speed = NumberRange.new(60, 80)
		e.Squash = NumberSequence.new(-3)
		e.Size = NumberSequence.new(0.12)
		e.Color = ColorSequence.new(Color3.fromRGB(170, 190, 230))
		e.Transparency = NumberSequence.new(0.45)
		e.Lifetime = NumberRange.new(1.2, 1.6)
	elseif w == "snow" then
		e.Rate = 90
		e.Speed = NumberRange.new(6, 10)
		e.SpreadAngle = Vector2.new(25, 25)
		e.Size = NumberSequence.new(0.25)
		e.Lifetime = NumberRange.new(6, 9)
	elseif w == "embers" or w == "sparks" then
		e.EmissionDirection = Enum.NormalId.Top
		e.Rate = 40
		e.Speed = NumberRange.new(6, 14)
		e.SpreadAngle = Vector2.new(30, 30)
		e.Color = ColorSequence.new(Color3.fromRGB(255, 150, 60))
		e.LightEmission = 1
		e.Size = NumberSequence.new(0.18)
	elseif w == "leaves" then
		e.Rate = 25
		e.Speed = NumberRange.new(5, 10)
		e.SpreadAngle = Vector2.new(40, 40)
		e.Color = ColorSequence.new(Color3.fromRGB(200, 120, 50), Color3.fromRGB(120, 170, 60))
		e.Size = NumberSequence.new(0.35)
		e.Rotation = NumberRange.new(0, 360)
		e.RotSpeed = NumberRange.new(-90, 90)
		e.Lifetime = NumberRange.new(6, 9)
	elseif w == "dust" then
		e.Rate = 20
		e.Speed = NumberRange.new(2, 5)
		e.SpreadAngle = Vector2.new(180, 180)
		e.Color = ColorSequence.new(Color3.fromRGB(230, 210, 170))
		e.Transparency = NumberSequence.new(0.6)
		e.Size = NumberSequence.new(0.2)
	elseif w == "confetti" then
		e.Rate = 30
		e.Speed = NumberRange.new(6, 12)
		e.SpreadAngle = Vector2.new(30, 30)
		e.Color = ColorSequence.new(Color3.fromRGB(255, 80, 80), Color3.fromRGB(80, 200, 255))
		e.Size = NumberSequence.new(0.25)
		e.Rotation = NumberRange.new(0, 360)
		e.RotSpeed = NumberRange.new(-200, 200)
	end
	e.Parent = weatherPart
	weatherPart:SetAttribute("up", w == "embers" or w == "sparks")
end

function View.updateWeather()
	if not weatherPart or not G.map then
		return
	end
	local C = View.cam
	local up = weatherPart:GetAttribute("up")
	local m = G.map
	weatherPart.Size = Vector3.new(m.W * S * 1.5, 1, 4)
	local y = up and (m.H + 50) or (C.y - C.w * 0.5)
	put(weatherPart, CFrame.new(m.W / 2 * S, -y * S, 1))
end

---------------------------------------------------------------- platforms and hazards
local platParts = {} -- [plat index] = {body, lip, ...}
local haz = {}

local function platLook(theme, s)
	local st = STYLE[s.style or theme.plat] or STYLE.stone
	local body, lip, mat, lipMat = Gfx.col(st.body), Gfx.col(st.lip), st.mat, st.lipMat or st.mat
	if s.mat == "ice" then
		body, lip, mat, lipMat = Gfx.col("#8fc4e0"), Gfx.col("#e2f6ff"), Enum.Material.Ice, Enum.Material.Ice
	end
	if s.oneway then
		body, lip, mat = Gfx.col(st.body):Lerp(Gfx.col("#7a4e2c"), 0.5), lighten(Gfx.col(st.lip), 0.1), st.mat
	end
	if s.crumble then
		body, lip = Gfx.col("#5f6b57"), Gfx.col("#879479")
	end
	if s.loose then
		body, lip, mat = Gfx.col("#8a5a32"), Gfx.col("#b07a46"), Enum.Material.WoodPlanks
	end
	if (s.hp or 0) > 0 then
		body, lip, mat = Gfx.col("#9a6a3a"), Gfx.col("#c08a50"), Enum.Material.WoodPlanks
	end
	if s.heat then
		body, lip = Gfx.col("#4a3a36"), Gfx.col("#6a4a40")
	end
	if s.spiky then
		body, lip = Gfx.col("#2a2a30"), Gfx.col("#4a4a52")
	end
	-- MINIMAL stage look: flat, untextured blocks
	if View.look == 0 then
		mat, lipMat = Enum.Material.SmoothPlastic, Enum.Material.SmoothPlastic
	end
	return body, lip, mat, lipMat
end

local function makePlat(theme, s)
	local P = {}
	local body, lip, mat, lipMat = platLook(theme, s)
	local h = math.min(s.h, math.max(40, G.map.killY - s.y + 300))
	P.h = h
	local depth = s.oneway and 2.2 or 4.5
	P.body = Gfx.part("B", "#ffffff", stage, mat)
	P.body.Color = body
	P.body.Size = Vector3.new(s.w * S, h * S, depth)
	P.depth = depth
	local lh = s.oneway and math.min(5, s.h) or math.min(9, h)
	P.lip = Gfx.part("B", "#ffffff", stage, lipMat)
	P.lip.Color = lip
	P.lip.Size = Vector3.new(s.w * S, lh * S, depth + 0.1)
	P.lh = lh
	-- soft drop shadow on the backdrop and a bright top edge, so platforms pop off the sky
	P.shadow = Gfx.part("B", "#000000", stage)
	P.shadow.Size = Vector3.new(s.w * S, h * S, 0.2)
	P.shadow.Transparency = 0.72
	P.edge = Gfx.part("B", "#ffffff", stage, Enum.Material.SmoothPlastic)
	P.edge.Color = lighten(P.lip.Color, 0.45)
	P.edge.Size = Vector3.new(s.w * S, 1.6 * S, depth + 0.16)
	P.edge.Transparency = s.bouncy and 1 or 0.15
	if s.bouncy then
		P.lip.Material = Enum.Material.Neon
		P.lip.Color = Gfx.col("#7dff6a")
	elseif s.conv then
		P.lip.Material = Enum.Material.Neon
		P.lip.Color = Gfx.col("#3ad0ff")
	end
	if s.spiky then
		-- big steel spikes all down both sides and one under the bottom, so the spire reads as deadly
		-- (a cube turned 45 degrees and half sunk into the pillar shows as a clean triangle)
		P.spikes = {}
		local a = 26 * S
		local function spike(lx, ly, dx, dy)
			local q = Gfx.part("B", "#d4d8e0", stage, Enum.Material.Metal)
			q.Size = Vector3.new(a, a, 4 * S)
			table.insert(P.spikes, { p = q, lx = lx, ly = ly })
			-- a blood-red point
			local tip = Gfx.part("B", "#c41e2a", stage, Enum.Material.Neon)
			tip.Size = Vector3.new(a * 0.3, a * 0.3, 4.4 * S)
			table.insert(P.spikes, { p = tip, lx = lx + dx * 13, ly = ly + dy * 13, tip = true })
		end
		local hgt = math.min(s.h, 1200)
		for y = 14, hgt - 10, 26 do
			spike(0, y, -1, 0)
			spike(s.w, y, 1, 0)
		end
		spike(s.w / 2, hgt, 0, 1)
		-- red and black danger bands on the pillar itself
		P.bands = {}
		for y = 20, hgt - 20, 60 do
			local b = Gfx.part("B", "#b3141f", stage, Enum.Material.SmoothPlastic)
			b.Size = Vector3.new(s.w * S + 0.02, 18 * S, 0.1)
			table.insert(P.bands, { p = b, ly = y })
		end
	end
	if s.swing then
		P.rope = Gfx.part("B", "#3a2a1e", stage)
	end
	return P
end

local function placePlat(s, P)
	local m = G.map
	if not s.alive then
		put(P.body, HIDE)
		put(P.lip, HIDE)
		put(P.shadow, HIDE)
		put(P.edge, HIDE)
		if P.spikes then
			for _, q in P.spikes do
				put(q.p, HIDE)
			end
			for _, q in P.bands do
				put(q.p, HIDE)
			end
		end
		if P.rope then
			put(P.rope, HIDE)
		end
		return
	end
	local rot = s.rot or 0
	local shake = (s.crumbling or (s.crT or 0) > 0) and math.sin(os.clock() * 60) * 1.5 or 0
	local loadShake = s.loose and (s.load or 0) > 1.2 and math.sin(os.clock() * 50) * (s.load - 1.2) or 0
	local cx = s.x + s.w / 2 + shake + loadShake
	local base = CFrame.new(cx * S, -s.y * S, -P.depth / 2 - 0.6) * CFrame.Angles(0, 0, -rot)
	put(P.body, base * CFrame.new(0, -P.h / 2 * S, 0))
	put(P.lip, base * CFrame.new(0, -P.lh / 2 * S, 0.06))
	put(P.edge, base * CFrame.new(0, -0.8 * S, 0.09))
	put(P.shadow, CFrame.new((cx + 10) * S, -(s.y + 12) * S, -P.depth - 1.4) * CFrame.Angles(0, 0, -rot) * CFrame.new(0, -P.h / 2 * S, 0))
	if s.heat then
		local hot = s.hot or 0
		local c = hot == 2 and Gfx.col("#ff5a1a") or hot == 1 and Gfx.col("#c84a2a") or Gfx.col("#4a3a36")
		if P.body.Color ~= c then
			P.body.Color = c
			P.body.Material = hot == 2 and Enum.Material.Neon or Enum.Material.Slate
		end
	end
	if (s.hitFlash or 0) > 0 or (s.hpFrac and s.hpFrac < 1) then
		P.lip.Color = Gfx.col("#c08a50"):Lerp(Gfx.col("#3a2010"), 1 - (s.hpFrac or 1))
	end
	if P.spikes then
		local front = P.depth / 2 + 0.1
		for _, q in P.spikes do
			put(q.p, base * CFrame.new((q.lx - s.w / 2) * S, -q.ly * S, front + (q.tip and 0.05 or 0)) * CFrame.Angles(0, 0, math.pi / 4))
		end
		for _, q in P.bands do
			put(q.p, base * CFrame.new(0, -q.ly * S, P.depth / 2 + 0.02))
		end
	end
	if P.rope and s.swing then
		local W = s.swing
		local cf, len = Gfx.segCF(W.ax, W.ay, s.x + s.w / 2, s.y, -1)
		if math.abs(P.rope.Size.X - len) > 0.05 then
			P.rope.Size = Vector3.new(len, 3 * S, 3 * S)
		end
		put(P.rope, cf)
	end
end

local function buildHazards()
	haz = { saws = {}, lasers = {}, crushers = {}, balls = {}, geysers = {}, spikes = {} }
	local m = G.map
	for _, sw in m.saws do
		local d = Gfx.part("Y", "#b8bcc6", stage, Enum.Material.Metal)
		d.Size = Vector3.new(0.4, sw.r * 2 * S, sw.r * 2 * S)
		local hub = Gfx.part("Y", "#3a3d46", stage)
		hub.Size = Vector3.new(0.5, sw.r * 0.5 * S, sw.r * 0.5 * S)
		local teeth = {}
		for i = 1, 8 do
			local t = Gfx.part("W", "#e0e4ec", stage, Enum.Material.Metal)
			t.Size = Vector3.new(0.3, 10 * S, 10 * S)
			teeth[i] = t
		end
		local track = Gfx.part("B", "#2a2a30", stage)
		local cf, len = Gfx.segCF(sw.ax, sw.ay, sw.bx, sw.by, -1.2)
		track.Size = Vector3.new(len + 0.2, 4 * S, 0.2)
		put(track, cf)
		table.insert(haz.saws, { sw = sw, d = d, hub = hub, teeth = teeth })
	end
	if m.lava then
		haz.lava = Gfx.part("N", "#ff5a1a", stage)
		haz.lava.Size = Vector3.new((m.W + 3000) * S, 2000 * S, 6)
		haz.lavaTop = Gfx.part("N", "#ffd27a", stage)
		haz.lavaTop.Size = Vector3.new((m.W + 3000) * S, 8 * S, 6.2)
	end
	for _, sp in m.spikes do
		local n = math.max(1, math.floor(sp.w / 16))
		for i = 1, n do
			local w = Gfx.part("W", "#9aa0aa", stage, Enum.Material.Metal)
			w.Size = Vector3.new(1, 18 * S, 14 * S)
			put(w, CFrame.new((sp.x + (i - 0.5) * sp.w / n) * S, -(sp.y - 9) * S, 0.2) * CFrame.Angles(0, math.pi / 2, 0))
		end
	end
	for _, L in m.lasers do
		local em = Gfx.part("B", "#3a3d46", stage)
		em.Size = Vector3.new(22 * S, 22 * S, 1)
		put(em, CFrame.new(L.x * S, -L.y * S, 0.2))
		local beam = Gfx.part("N", "#ff2a4a", stage)
		table.insert(haz.lasers, { L = L, beam = beam })
	end
	for _, c in m.crushers do
		local b = Gfx.part("B", "#5a606b", stage, Enum.Material.DiamondPlate)
		b.Size = Vector3.new(c.w * S, 1400 * S, 3)
		local edge = Gfx.part("B", "#ffc81e", stage)
		edge.Size = Vector3.new(c.w * S, 12 * S, 3.1)
		table.insert(haz.crushers, { c = c, b = b, edge = edge })
	end
	for _, bl in m.balls do
		local ball = Gfx.part("S", "#2a2a30", stage, Enum.Material.Metal)
		ball.Size = Vector3.new(bl.r * 2 * S, bl.r * 2 * S, bl.r * 2 * S)
		local chain = Gfx.part("B", "#6a6e78", stage, Enum.Material.Metal)
		table.insert(haz.balls, { b = bl, ball = ball, chain = chain })
	end
	for _, g in m.geysers do
		local col = Gfx.part("N", "#ffb347", stage)
		col.Transparency = 0.2
		local vent = Gfx.part("B", "#3a2a26", stage)
		vent.Size = Vector3.new((g.w + 20) * S, 16 * S, 3)
		table.insert(haz.geysers, { g = g, col = col, vent = vent })
	end
end

function View.loadMap(def)
	stage:ClearAllChildren()
	weatherPart = nil
	platParts = {}
	local theme = Themes[def.theme] or Themes.city
	View.theme = theme
	for i, s in G.map.plats do
		platParts[i] = makePlat(theme, s)
	end
	buildHazards()
	buildSky(theme)
	if View.props ~= false then
		BgProps.build(def, theme, View.perf, View.cam and View.cam.dist)
	else
		BgProps.clear()
	end
	buildWeather(theme)
	local L = game:GetService("Lighting")
	L.Ambient = Gfx.col(theme.light or "#ffffff"):Lerp(Color3.new(0.6, 0.6, 0.65), 0.6)
	L.OutdoorAmbient = L.Ambient
	local cc = L:FindFirstChild("RRColor")
	if cc then
		cc.TintColor = Gfx.col(theme.light or "#ffffff"):Lerp(Color3.new(1, 1, 1), 0.75)
		cc.Saturation = def.liminal and -0.05 or 0.18
		cc.Contrast = def.liminal and 0.02 or 0.08
	end
	local bl = L:FindFirstChild("RRBloom")
	if bl then
		bl.Intensity = def.liminal and 0.3 or 0.55
	end
	View.snap = true
	-- static platforms only need placing once
	for i, s in G.map.plats do
		placePlat(s, platParts[i])
	end
end

function View.update(dt)
	local m = G.map
	if not m then
		return
	end
	for i, s in m.plats do
		if s.dyn then
			placePlat(s, platParts[i])
		end
	end
	for _, H in haz.saws do
		local sw = H.sw
		local base = CFrame.new(sw.x * S, -sw.y * S, 0.1)
		put(H.d, base * CFrame.Angles(0, math.pi / 2, 0) * CFrame.Angles(sw.rot, 0, 0))
		put(H.hub, base * CFrame.new(0, 0, 0.1) * CFrame.Angles(0, math.pi / 2, 0))
		for i, t in H.teeth do
			local a = sw.rot + i / #H.teeth * Core.TAU
			put(t, base * CFrame.Angles(0, 0, a) * CFrame.new(0, (sw.r + 3) * S, -0.05) * CFrame.Angles(0, math.pi / 2, 0))
		end
	end
	if haz.lava then
		local L = m.lava
		local wob = math.sin(os.clock() * 2) * 3
		put(haz.lava, CFrame.new(m.W / 2 * S, -(L.y + 1000 + wob) * S, 0.8))
		put(haz.lavaTop, CFrame.new(m.W / 2 * S, -(L.y + wob) * S, 0.85))
	end
	for _, H in haz.lasers do
		local L = H.L
		if L.state == 0 then
			put(H.beam, HIDE)
		else
			local cf, len = Gfx.segCF(L.x, L.y, L.ex, L.ey, 0.3)
			local th = (L.state == 2 and 8 or 2) * S
			if math.abs(H.beam.Size.X - len) > 0.05 or math.abs(H.beam.Size.Y - th) > 0.01 then
				H.beam.Size = Vector3.new(len, th, th)
			end
			H.beam.Transparency = L.state == 2 and 0 or 0.6
			put(H.beam, cf)
		end
	end
	for _, H in haz.crushers do
		local c = H.c
		put(H.b, CFrame.new((c.x + c.w / 2) * S, -(c.y - 700) * S, 0.3))
		put(H.edge, CFrame.new((c.x + c.w / 2) * S, -(c.y - 6) * S, 0.35))
	end
	for _, H in haz.balls do
		local b = H.b
		put(H.ball, CFrame.new(b.bx * S, -b.by * S, 0.3))
		local cf, len = Gfx.segCF(b.x, b.y, b.bx, b.by, 0.2)
		if math.abs(H.chain.Size.X - len) > 0.05 then
			H.chain.Size = Vector3.new(len, 4 * S, 4 * S)
		end
		put(H.chain, cf)
	end
	for _, H in haz.geysers do
		local g = H.g
		local base = m.lava and m.lava.y or m.killY
		put(H.vent, CFrame.new((g.x + g.w / 2) * S, -(base - 8) * S, 0.2))
		if g.state == 2 and g.h > 0.01 then
			local h = base - g.top
			local want = Vector3.new(g.w * S, h * S, 2)
			if (H.col.Size - want).Magnitude > 0.05 then
				H.col.Size = want
			end
			put(H.col, CFrame.new((g.x + g.w / 2) * S, -(g.top + h / 2) * S, 0.25))
		elseif g.state == 1 then
			local want = Vector3.new(g.w * 0.6 * S, 30 * S, 2)
			H.col.Size = want
			put(H.col, CFrame.new((g.x + g.w / 2 + math.sin(os.clock() * 30) * 3) * S, -(base - 20) * S, 0.25))
		else
			put(H.col, HIDE)
		end
	end
	View.updateWeather()
end

return View

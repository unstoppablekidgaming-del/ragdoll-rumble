--!nocheck
-- The kill cam: when a shot or hit decides the round, the server holds the hit back and every screen rides it
-- along its path into the victim: letterbox bars, a red REC dot, speed lines and a glowing slug.
-- Also draws the letterbox and vignette for finisher cutscenes (KillCam.bars).
local Players = game:GetService("Players")
local Gfx = require(script.Parent.Gfx)
local Fx = require(script.Parent.Fx)

local S = Gfx.S
local KC = {}

local gui = Instance.new("ScreenGui")
gui.Name = "RRKillCam"
gui.IgnoreGuiInset = true
gui.ResetOnSpawn = false
gui.DisplayOrder = 8
gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")

local function frame(props)
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	for k, v in props do
		f[k] = v
	end
	f.Parent = props.Parent or gui
	return f
end

-- vignette: four soft edges
local vig = frame({ Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Name = "Vig" })
for i, rot in { 0, 90, 180, 270 } do
	local e = frame({ Parent = vig, BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0 })
	if i % 2 == 1 then
		e.Size = UDim2.fromScale(1, 0.35)
		e.Position = i == 1 and UDim2.fromScale(0, 0) or UDim2.fromScale(0, 0.65)
	else
		e.Size = UDim2.fromScale(0.3, 1)
		e.Position = i == 2 and UDim2.fromScale(0.7, 0) or UDim2.fromScale(0, 0)
	end
	local g = Instance.new("UIGradient")
	g.Rotation = rot + 90
	g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0), NumberSequenceKeypoint.new(1, 1) })
	g.Parent = e
end
local top = frame({ BackgroundColor3 = Color3.new(0, 0, 0), Size = UDim2.fromScale(1, 0) })
local bot = frame({ BackgroundColor3 = Color3.new(0, 0, 0), Size = UDim2.fromScale(1, 0), AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0, 1) })
local dot = frame({
	Parent = top,
	BackgroundColor3 = Color3.fromRGB(255, 60, 60),
	Size = UDim2.fromOffset(12, 12),
	AnchorPoint = Vector2.new(0, 0.5),
	Position = UDim2.new(0, 26, 0.5, 0),
})
Instance.new("UICorner", dot).CornerRadius = UDim.new(1, 0)
local label = Instance.new("TextLabel")
label.BackgroundTransparency = 1
label.Font = Enum.Font.GothamBlack
label.TextColor3 = Color3.new(1, 1, 1)
label.TextSize = 20
label.TextXAlignment = Enum.TextXAlignment.Left
label.Text = "KILL CAM"
label.Size = UDim2.fromOffset(300, 30)
label.AnchorPoint = Vector2.new(0, 0.5)
label.Position = UDim2.new(0, 46, 0.5, 0)
label.Parent = top
local barBg = frame({
	Parent = top,
	BackgroundColor3 = Color3.new(1, 1, 1),
	BackgroundTransparency = 0.6,
	Size = UDim2.fromOffset(200, 4),
	AnchorPoint = Vector2.new(1, 0.5),
	Position = UDim2.new(1, -30, 0.5, 0),
})
local bar = frame({ Parent = barBg, BackgroundColor3 = Color3.new(1, 1, 1), Size = UDim2.fromScale(0, 1) })
local sub = Instance.new("TextLabel")
sub.BackgroundTransparency = 1
sub.Font = Enum.Font.GothamBold
sub.TextColor3 = Color3.new(1, 1, 1)
sub.TextTransparency = 0.25
sub.TextSize = 18
sub.Size = UDim2.fromScale(1, 1)
sub.Text = ""
sub.Parent = bot
local lines = {}
for i = 1, 22 do
	local l =
		frame({ BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(100, 2) })
	lines[i] = l
end

-- the slug and its glow live in the world
local slug, core = nil, nil
local function ensureSlug()
	if slug then
		return
	end
	slug = Gfx.part("S", "#ffe9a0", nil, Enum.Material.Neon)
	core = Gfx.part("S", "#ffffff", nil, Enum.Material.Neon)
	local L = Instance.new("PointLight")
	L.Range = 14
	L.Brightness = 4
	L.Parent = slug
end
local HIDE = CFrame.new(0, -1e4, 0)

local cur = nil
local barsA, barsWant, vigTint = 0, 0, Color3.new(0, 0, 0)

function KC.start(o)
	-- o: path {{x,y}...}, dur, col, melee, victimName, killerName, killerCol
	local P = o.path
	local cum = { 0 }
	for i = 2, #P do
		cum[i] = cum[i - 1] + math.sqrt((P[i][1] - P[i - 1][1]) ^ 2 + (P[i][2] - P[i - 1][2]) ^ 2)
	end
	o.cum, o.total, o.t = cum, math.max(1, cum[#cum]), 0
	cur = o
	ensureSlug()
	slug.Color = Gfx.col(o.col)
	slug.PointLight.Color = slug.Color
	sub.Text = (o.killerName or "") .. "  ›  " .. (o.victimName or "")
	sub.TextColor3 = o.killerCol or Color3.new(1, 1, 1)
	label.Text = "KILL CAM"
	Fx.snd("kc", 1, 1)
	Fx.snd("whoosh", 0.7, 0.9)
end

function KC.active()
	return cur ~= nil
end

local function posAt(k)
	local u = math.clamp(k.t / k.dur, 0, 1)
	local s = (k.melee and u * u * (3 - 2 * u) or 1 - (1 - u) ^ 1.6) * k.total
	local i = 2
	while i < #k.cum and k.cum[i] < s do
		i += 1
	end
	local a, b = k.path[i - 1], k.path[i]
	local seg = math.max(0.001, k.cum[i] - k.cum[i - 1])
	local f = math.clamp((s - k.cum[i - 1]) / seg, 0, 1)
	return a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, math.atan2(b[2] - a[2], b[1] - a[1]), i, u
end

-- letterbox for cutscenes; tint is the vignette colour
function KC.bars(on, tint)
	barsWant = on and 1 or 0
	vigTint = tint or Color3.new(0, 0, 0)
end

-- returns a camera override {x, y, w} while the kill cam runs
function KC.update(dt)
	local want = barsWant
	local ov = nil
	if cur then
		local k = cur
		k.t += dt
		if k.t >= k.dur then
			cur = nil
			slug.CFrame, core.CFrame = HIDE, HIDE
			Fx.snd("punch", 0.6, 1)
		else
			want = 1
			local x, y, ang, i, u = posAt(k)
			-- the trail behind it
			local P = k.path
			local px, py = P[1][1], P[1][2]
			for j = 2, i - 1 do
				Fx.line(px, py, P[j][1], P[j][2], k.col, 7, 0.03, 0.4)
				Fx.line(px, py, P[j][1], P[j][2], "#ffffff", 2.5, 0.03, 0.45)
				px, py = P[j][1], P[j][2]
			end
			Fx.line(px, py, x, y, k.col, 7, 0.03, 0.4)
			Fx.line(px, py, x, y, "#ffffff", 2.5, 0.03, 0.45)
			if k.melee then
				slug.Size = Vector3.new(44 * S, 9 * S, 9 * S)
				core.Size = Vector3.new(20 * S, 4 * S, 4 * S)
			else
				slug.Size = Vector3.new(26 * S, 8 * S, 8 * S)
				core.Size = Vector3.new(11 * S, 4 * S, 4 * S)
			end
			slug.CFrame = Gfx.cf(x, y, 0.6, ang)
			core.CFrame = Gfx.cf(x + math.cos(ang) * 4, y + math.sin(ang) * 4, 0.7, ang)
			if math.random() < 0.5 then
				Fx.part(
					x,
					y,
					-math.cos(ang) * 120 + math.random(-30, 30),
					-math.sin(ang) * 120 + math.random(-30, 30),
					0.25,
					2,
					k.col,
					{ kind = "ball", g = 0 }
				)
			end
			bar.Size = UDim2.fromScale(u, 1)
			dot.Visible = math.floor(os.clock() * 3) % 2 == 0
			-- speed lines streaming past
			local vp = workspace.CurrentCamera.ViewportSize
			local m = math.min(vp.X, vp.Y)
			for _, l in lines do
				local a = ang + math.pi + (math.random() - 0.5) * 1.4
				local d0 = m * (0.32 + math.random() * 0.2)
				local len = 90 + math.random() * 200
				local d = d0 + len / 2
				l.Position = UDim2.fromOffset(vp.X / 2 + math.cos(a) * d, vp.Y / 2 + math.sin(a) * d)
				l.Size = UDim2.fromOffset(len, 2)
				l.Rotation = math.deg(a)
				l.BackgroundTransparency = 0.78
			end
			-- close in near the end
			local w = 620 - 140 * u
			ov = { x = x, y = y, w = w, k = 14 }
		end
	end
	if not cur then
		for _, l in lines do
			l.BackgroundTransparency = 1
		end
	end
	local rate = want > barsA and 6 or 3
	barsA = math.clamp(barsA + (want - barsA) * math.min(1, dt * rate * 2), 0, 1)
	if want == 0 and barsA < 0.01 then
		barsA = 0
	end
	top.Size = UDim2.fromScale(1, 0.11 * barsA)
	bot.Size = UDim2.fromScale(1, 0.11 * barsA)
	label.Visible = cur ~= nil
	barBg.Visible = cur ~= nil
	dot.Visible = dot.Visible and cur ~= nil
	sub.Visible = cur ~= nil
	for _, e in vig:GetChildren() do
		if e:IsA("Frame") then
			e.BackgroundColor3 = vigTint
			e.BackgroundTransparency = 1 - (0.14 + 0.41 * barsA) -- always a faint cinematic edge
		end
	end
	vig.Visible = true
	return ov
end

return KC

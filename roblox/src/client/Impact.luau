--!nocheck
-- Impact frames: a split second of black-and-white comic ink on big hits and kills, like the web version.
-- Each frame of the sequence is ink (dark lines on light), inverted (washed white), smear (zoom streaks)
-- or burn (the fighter's colour bursting through). Settings: 2 = full, 1 = soft (kills only, shorter), 0 = off.
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")

local Gfx = require(script.Parent.Gfx)
local View = require(script.Parent.View)

local Impact = {}
Impact.level = 2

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

local gui = Instance.new("ScreenGui")
gui.Name = "RRImpact"
gui.IgnoreGuiInset = true
gui.ResetOnSpawn = false
gui.DisplayOrder = 12
gui.Enabled = false
gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")

local cc = Instance.new("ColorCorrectionEffect")
cc.Name = "RRImpact"
cc.Enabled = false
cc.Parent = Lighting

local function frame(props)
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	for k, v in props do
		f[k] = v
	end
	f.Parent = props.Parent or gui
	return f
end
local function round(f)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0.5, 0)
	c.Parent = f
end

local wash = frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = PAPER, BackgroundTransparency = 0.8, ZIndex = 1 })
local glowOuter = frame({ AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 0.55, ZIndex = 2 })
local glowCore = frame({ AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 0.1, ZIndex = 2 })
round(glowOuter)
round(glowCore)
local lines, spikes, scratches = {}, {}, {}
for i = 1, 70 do
	lines[i] = frame({ AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = INK, ZIndex = 3 })
end
local burst = frame({ AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = INK, ZIndex = 4 })
round(burst)
local burst2 = frame({ AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = INK, ZIndex = 5 })
round(burst2)
for i = 1, 22 do
	spikes[i] = frame({ AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = INK, ZIndex = 4 })
end
for i = 1, 5 do
	scratches[i] = frame({ AnchorPoint = Vector2.new(0, 0), BackgroundColor3 = INK, BackgroundTransparency = 0.5, ZIndex = 6 })
end
local vig = frame({ Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 7 })
local vs = Instance.new("UIStroke")
vs.Thickness = 70
vs.Color = INK
vs.Transparency = 0.35
vs.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
vs.Parent = vig

local state = nil
local cool = 0

local function rng(seed)
	local s = seed % 2147483646 + 1
	return function()
		s = (s * 16807) % 2147483647
		return s / 2147483647
	end
end

-- a burst of spikes around (sx, sy)
local function spikeRing(r, sx, sy, col, rad, n)
	for i, sp in spikes do
		if i > n then
			sp.Visible = false
		else
			local a = r() * 360
			sp.Visible = true
			sp.BackgroundColor3 = col
			sp.Position = UDim2.fromOffset(sx, sy)
			sp.Size = UDim2.fromOffset(rad * (0.7 + r() * 1.1), rad * (0.08 + r() * 0.16))
			sp.Rotation = a
		end
	end
end

local function layout(st, f)
	local cam = workspace.CurrentCamera
	local vp = cam.ViewportSize
	local r = rng(state.seed + f * 131)
	local p = cam:WorldToViewportPoint(Vector3.new(state.x * Gfx.S, -state.y * Gfx.S, 0))
	local jit = st == "burn" and 0 or 14
	-- pull the centre toward the middle of the screen, like the web version
	local sx = p.X + (vp.X / 2 - p.X) * 0.55 + (r() - 0.5) * jit
	local sy = p.Y + (vp.Y * 0.52 - p.Y) * 0.55 + (r() - 0.5) * jit
	local sc = vp.Y / 720 * (state.kind == "hit" and 1.1 or 1.35) * (1 + (f % 2) * 0.07)
	local inv = st == "inv"
	local ink = inv and PAPER or INK
	-- the scene itself goes to hard black and white
	cc.Enabled = true
	cc.Saturation = -1
	cc.TintColor = Color3.new(1, 1, 1)
	if inv then
		cc.Contrast, cc.Brightness = 2.6, 0.45
		wash.BackgroundColor3, wash.BackgroundTransparency = INK, 0.55
	elseif st == "burn" then
		cc.Contrast, cc.Brightness = 3, -0.1
		wash.BackgroundColor3, wash.BackgroundTransparency = PAPER, 0.7
	else
		cc.Contrast, cc.Brightness = 2.4, -0.15
		wash.BackgroundColor3, wash.BackgroundTransparency = PAPER, 0.8
	end
	-- light first, so the ink cuts through it
	local g = (inv and 170 or st == "smear" and 210 or 130) * sc
	glowOuter.Position, glowOuter.Size = UDim2.fromOffset(sx, sy), UDim2.fromOffset(g * 2.2, g * 2.2)
	glowCore.Position, glowCore.Size = UDim2.fromOffset(sx, sy), UDim2.fromOffset(g, g)
	-- speed lines
	local n = st == "smear" and 70 or (st == "burn" and 0 or 46)
	local r0 = 110 * sc * 1.3
	local far = math.sqrt(vp.X * vp.X + vp.Y * vp.Y)
	for i, ln in lines do
		if i > n then
			ln.Visible = false
		else
			local a = r() * math.pi * 2
			local d = r0 * (1 + r() * 0.6)
			ln.Visible = true
			ln.BackgroundColor3 = ink
			ln.Position = UDim2.fromOffset(sx + math.cos(a) * d, sy + math.sin(a) * d)
			ln.Size = UDim2.fromOffset(far, (st == "smear" and 1 or 1.5) + r() * (st == "smear" and 2 or 5) * sc)
			ln.Rotation = math.deg(a)
		end
	end
	-- ink burst (or the fighter's colour bursting through it)
	if st == "smear" then
		burst.Visible, burst2.Visible = false, false
		spikeRing(r, sx, sy, ink, 0, 0)
	elseif st == "burn" then
		local b = 200 * sc
		burst.Visible, burst2.Visible = true, true
		burst.BackgroundColor3 = state.col
		burst.Position, burst.Size = UDim2.fromOffset(sx, sy), UDim2.fromOffset(b, b)
		burst2.BackgroundColor3 = INK
		burst2.Position, burst2.Size = UDim2.fromOffset(sx, sy), UDim2.fromOffset(b * 0.55, b * 0.55)
		spikeRing(r, sx, sy, state.col, b, 22)
	else
		local b = 135 * sc * (1 + (f % 3) * 0.14)
		burst.Visible, burst2.Visible = true, false
		burst.BackgroundColor3 = INK
		burst.Position, burst.Size = UDim2.fromOffset(sx, sy), UDim2.fromOffset(b * 0.6, b * 0.6)
		spikeRing(r, sx, sy, INK, b, 16)
	end
	-- film scratches and a hard vignette
	for _, s in scratches do
		s.BackgroundColor3 = inv and PAPER or INK
		s.Position = UDim2.fromOffset(r() * vp.X, 0)
		s.Size = UDim2.new(0, 1 + r() * 2, 1, 0)
	end
	vs.Color = inv and PAPER or INK
end

local function stop()
	state = nil
	gui.Enabled = false
	cc.Enabled = false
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
	state = { t = 0, dur = dur, kind = soft and "soft" or kind, x = x, y = y, col = col or Color3.new(1, 0.2, 0.2), seed = math.random(1, 1e6), f = -1 }
	View.zoomPunch(kind == "hit" and 0.03 or 0.06)
	gui.Enabled = true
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
		layout(seq[f + 1], f)
	end
end

Impact.stop = stop

return Impact

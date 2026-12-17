-- Ragdoll Rumble effects, drawn on each player's own screen:
-- blood sprays, drips, floor splats, pools, stains on bodies, tracers, swing animations, popups, shake
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")
local Debris = game:GetService("Debris")
local CollectionService = game:GetService("CollectionService")

local Fx = {}
Fx.shake = 0
Fx.onFeed = nil :: ((string) -> ())?

local folder = Instance.new("Folder")
folder.Name = "LocalFx"
folder.Parent = workspace

local GRAV = Vector3.new(0, -110, 0)

---------------------------------------------------------------- sounds
local SOUNDS = {
	whoosh = "rbxasset://sounds/swordlunge.wav",
	slash = "rbxasset://sounds/swordslash.wav",
	thud = "rbxasset://sounds/collide.wav",
	gun = "rbxasset://sounds/paintball.wav",
	equip = "rbxasset://sounds/unsheath.wav",
}
local function sound(name: string, vol: number?, pitch: number?)
	local s = Instance.new("Sound")
	s.SoundId = SOUNDS[name]
	s.Volume = vol or 0.5
	s.PlaybackSpeed = (pitch or 1) * (0.94 + math.random() * 0.12)
	s.Parent = SoundService
	s:Play()
	Debris:AddItem(s, 3)
end

---------------------------------------------------------------- helpers
local function bare(p: BasePart)
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
end

local surfParams = RaycastParams.new()
surfParams.FilterType = Enum.RaycastFilterType.Include
local function refreshSurfaces()
	local arena = workspace:FindFirstChild("Arena")
	surfParams.FilterDescendantsInstances = arena and { arena } or {}
end

---------------------------------------------------------------- splats and pools
local splats: { BasePart } = {}
local MAX_SPLATS = 240

local function splat(pos: Vector3, normal: Vector3, color: Color3, size: number): Part
	-- grow a nearby splat instead of stacking a new one on top
	for i = #splats, math.max(1, #splats - 30), -1 do
		local s = splats[i]
		if s.Parent and (s.Position - pos).Magnitude < 0.5 and s.Size.Y < 5 then
			s.Size += Vector3.new(0, size * 0.25, size * 0.25)
			return s :: Part
		end
	end
	local p = Instance.new("Part")
	bare(p)
	p.Shape = Enum.PartType.Cylinder
	p.Color = color:Lerp(Color3.new(0, 0, 0), math.random() * 0.25)
	p.Reflectance = 0.12
	p.Size = Vector3.new(0.04, size, size * (0.7 + math.random() * 0.6))
	p.CFrame = CFrame.lookAt(pos + normal * 0.03, pos + normal * 2) * CFrame.Angles(0, math.rad(90), 0) * CFrame.Angles(math.random() * 6.28, 0, 0)
	p.Parent = folder
	table.insert(splats, p)
	if #splats > MAX_SPLATS then
		local old = table.remove(splats, 1)
		if old then
			old:Destroy()
		end
	end
	return p
end

---------------------------------------------------------------- flying drops
type Drop = { p: BasePart, pos: Vector3, vel: Vector3, life: number, color: Color3, size: number }
local drops: { Drop } = {}
local MAX_DROPS = 180

local function drop(pos: Vector3, vel: Vector3, color: Color3, size: number)
	local p = Instance.new("Part")
	bare(p)
	p.Shape = Enum.PartType.Ball
	p.Size = Vector3.new(size, size, size)
	p.Color = color
	p.Reflectance = 0.15
	p.Position = pos
	p.Parent = folder
	table.insert(drops, { p = p, pos = pos, vel = vel, life = 2.5, color = color, size = size })
	if #drops > MAX_DROPS then
		local d = table.remove(drops, 1)
		if d then
			d.p:Destroy()
		end
	end
end

local function mist(pos: Vector3, dir: Vector3, color: Color3, n: number)
	local a = Instance.new("Part")
	bare(a)
	a.Transparency = 1
	a.Size = Vector3.new(0.2, 0.2, 0.2)
	a.CFrame = CFrame.lookAt(pos, pos + dir)
	a.Parent = folder
	local e = Instance.new("ParticleEmitter")
	e.Texture = "rbxasset://textures/particles/smoke_main.dds"
	e.Color = ColorSequence.new(color)
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.5), NumberSequenceKeypoint.new(1, 1.8) })
	e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.35), NumberSequenceKeypoint.new(1, 1) })
	e.Lifetime = NumberRange.new(0.25, 0.5)
	e.Speed = NumberRange.new(4, 12)
	e.SpreadAngle = Vector2.new(30, 30)
	e.EmissionDirection = Enum.NormalId.Front
	e.Rate = 0
	e.LightInfluence = 1
	e.Parent = a
	e:Emit(n)
	Debris:AddItem(a, 1)
end

-- a stain that sticks to the body part nearest the hit
local function stain(model: Model?, pos: Vector3, color: Color3)
	if not model then
		return
	end
	local best, bd = nil, 3
	for _, p in model:GetChildren() do
		if p:IsA("BasePart") and p.Name ~= "HumanoidRootPart" and p.Transparency < 1 then
			local d = (p.Position - pos).Magnitude
			if d < bd then
				best, bd = p, d
			end
		end
	end
	if not best then
		return
	end
	local n = (best:GetAttribute("Stains") or 0) :: number
	if n >= 6 then
		return
	end
	best:SetAttribute("Stains", n + 1)
	local s = Instance.new("Part")
	s.Anchored = false
	s.CanCollide = false
	s.CanQuery = false
	s.CanTouch = false
	s.Massless = true
	s.CastShadow = false
	s.Shape = Enum.PartType.Ball
	s.Material = Enum.Material.SmoothPlastic
	s.Reflectance = 0.1
	s.Color = color
	local r = 0.45 + math.random() * 0.4
	s.Size = Vector3.new(r, r, r)
	local sz = best.Size * 0.5
	local lp = best.CFrame:PointToObjectSpace(pos)
	lp = Vector3.new(math.clamp(lp.X, -sz.X, sz.X), math.clamp(lp.Y, -sz.Y, sz.Y), math.clamp(lp.Z, -sz.Z, sz.Z) * 0.6)
	s.CFrame = best.CFrame * CFrame.new(lp)
	local w = Instance.new("WeldConstraint")
	w.Part0 = best
	w.Part1 = s
	w.Parent = s
	s.Parent = model
end

function Fx.blood(pos: Vector3, dir: Vector3, n: number, color: Color3?, model: Model?)
	local c = color or Color3.fromRGB(120, 0, 0)
	refreshSurfaces()
	for _ = 1, n do
		local spread = Vector3.new(math.random() - 0.5, math.random() - 0.3, 0) * 1.1
		local v = (dir + spread).Unit * (14 + math.random() * 26) + Vector3.new(0, 6, (math.random() - 0.5) * 12)
		drop(pos + Vector3.new(0, 0, (math.random() - 0.5) * 0.6), v, c, 0.18 + math.random() * 0.3)
	end
	mist(pos, dir, c, math.min(10, 3 + n))
	stain(model, pos, c)
end

-- a spreading pool under a body, and drips from it for a while
local function pool(model: Model, pos: Vector3, color: Color3)
	refreshSurfaces()
	local res = workspace:Raycast(pos + Vector3.new(0, 2, 0), Vector3.new(0, -25, 0), surfParams)
	if res then
		local p = splat(res.Position, res.Normal, color:Lerp(Color3.new(0, 0, 0), 0.2), 0.8)
		TweenService:Create(p, TweenInfo.new(5, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			Size = Vector3.new(0.05, 6 + math.random() * 3, 5 + math.random() * 3),
		}):Play()
	end
	task.spawn(function()
		for _ = 1, 24 do
			task.wait(0.22)
			local torso = (model:FindFirstChild("UpperTorso") or model:FindFirstChild("Torso") or model:FindFirstChild("Head")) :: BasePart?
			if not torso or not torso.Parent then
				return
			end
			drop(
				torso.Position + Vector3.new((math.random() - 0.5) * 1.2, -0.6, 0),
				Vector3.new(0, -2, (math.random() - 0.5) * 2),
				color,
				0.18 + math.random() * 0.12
			)
		end
	end)
end

---------------------------------------------------------------- swing animations (bend the joints for a moment)
local baseC0: { [Motor6D]: CFrame } = {}
local busy: { [Motor6D]: number } = {}

local function motor(model: Model, partName: string, name: string): Motor6D?
	local p = model:FindFirstChild(partName)
	local m = p and p:FindFirstChild(name)
	if m and m:IsA("Motor6D") then
		if not baseC0[m] then
			baseC0[m] = m.C0
		end
		return m
	end
	return nil
end

local function bend(m: Motor6D?, ang: CFrame, dur: number)
	if not m then
		return
	end
	local base = baseC0[m]
	busy[m] = os.clock() + dur
	local out = TweenService:Create(m, TweenInfo.new(dur * 0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { C0 = base * ang })
	out:Play()
	task.delay(dur * 0.4, function()
		if m.Parent then
			TweenService:Create(m, TweenInfo.new(dur * 0.6, Enum.EasingStyle.Quad, Enum.EasingDirection.InOut), { C0 = base }):Play()
		end
	end)
end

local jabSide: { [Model]: boolean } = {}
function Fx.swing(model: Model, move: string)
	if move == "jab" then
		jabSide[model] = not jabSide[model]
		local m = jabSide[model] and motor(model, "RightUpperArm", "RightShoulder") or motor(model, "LeftUpperArm", "LeftShoulder")
		bend(m, CFrame.Angles(math.rad(95), 0, 0), 0.22)
		sound("whoosh", 0.35, 1.3)
	elseif move == "kick" then
		bend(motor(model, "RightUpperLeg", "RightHip"), CFrame.Angles(math.rad(95), 0, 0), 0.35)
		sound("whoosh", 0.4, 0.9)
	elseif move == "upper" then
		bend(motor(model, "RightUpperArm", "RightShoulder"), CFrame.Angles(math.rad(165), 0, 0), 0.32)
		sound("whoosh", 0.4, 1.1)
	else
		-- weapon: wind up overhead then chop down to the front
		local m = motor(model, "RightUpperArm", "RightShoulder")
		if m then
			local base = baseC0[m]
			busy[m] = os.clock() + 0.4
			m.C0 = base * CFrame.Angles(math.rad(170), 0, 0)
			TweenService:Create(m, TweenInfo.new(0.14, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { C0 = base * CFrame.Angles(math.rad(40), 0, 0) })
				:Play()
			task.delay(0.2, function()
				if m.Parent then
					TweenService:Create(m, TweenInfo.new(0.2), { C0 = base }):Play()
				end
			end)
		end
		sound("slash", 0.45)
	end
end

-- standing poses: arm out while holding a gun, both arms up while blocking
local GUNS = { pistol = true, rifle = true, shotgun = true }
local function poses()
	local now = os.clock()
	for _, model in CollectionService:GetTagged("Fighter") do
		if model:IsA("Model") and model.Parent then
			local hum = model:FindFirstChildOfClass("Humanoid")
			local alive = hum and hum.Health > 0
			local gun = alive and GUNS[model:GetAttribute("Weapon") :: string? or ""]
			local block = alive and model:GetAttribute("Block")
			local r = motor(model, "RightUpperArm", "RightShoulder")
			local l = motor(model, "LeftUpperArm", "LeftShoulder")
			if r and (busy[r] or 0) < now then
				r.C0 = baseC0[r]
					* ((block and CFrame.Angles(math.rad(110), 0, math.rad(-35))) or (gun and CFrame.Angles(math.rad(90), 0, 0)) or CFrame.identity)
			end
			if l and (busy[l] or 0) < now then
				l.C0 = baseC0[l] * (block and CFrame.Angles(math.rad(110), 0, math.rad(35)) or CFrame.identity)
			end
		end
	end
end

---------------------------------------------------------------- tracers, popups, hit flashes
local function tracer(a: Vector3, b: Vector3)
	local len = (b - a).Magnitude
	if len < 0.1 then
		return
	end
	local p = Instance.new("Part")
	bare(p)
	p.Material = Enum.Material.Neon
	p.Color = Color3.fromRGB(255, 230, 150)
	p.Size = Vector3.new(0.14, 0.14, len)
	p.CFrame = CFrame.lookAt((a + b) / 2, b)
	p.Parent = folder
	TweenService:Create(p, TweenInfo.new(0.12), { Transparency = 1, Size = Vector3.new(0.04, 0.04, len) }):Play()
	Debris:AddItem(p, 0.15)
end

function Fx.text(pos: Vector3, text: string, color: Color3?)
	local a = Instance.new("Part")
	bare(a)
	a.Transparency = 1
	a.Size = Vector3.new(0.2, 0.2, 0.2)
	a.Position = pos
	a.Parent = folder
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(260, 44)
	bb.AlwaysOnTop = true
	bb.Parent = a
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBlack
	t.TextScaled = true
	t.Text = text
	t.TextColor3 = color or Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.2
	t.Parent = bb
	TweenService:Create(a, TweenInfo.new(1.1), { Position = pos + Vector3.new(0, 4, 0) }):Play()
	TweenService:Create(t, TweenInfo.new(1.1, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
	Debris:AddItem(a, 1.2)
end

local function flash(model: Model, col: Color3)
	local h = Instance.new("Highlight")
	h.FillColor = col
	h.FillTransparency = 0.45
	h.OutlineTransparency = 1
	h.DepthMode = Enum.HighlightDepthMode.Occluded
	h.Parent = model
	Debris:AddItem(h, 0.09)
end

---------------------------------------------------------------- events from the server
local me = game:GetService("Players").LocalPlayer
function Fx.handle(kind: string, ...)
	local args = { ... }
	if kind == "blood" then
		local pos: Vector3, dir: Vector3, n: number, color: Color3 = args[1], args[2], args[3], args[4]
		local model: Model? = nil
		for _, m in CollectionService:GetTagged("Fighter") do
			if m:IsA("Model") and m.PrimaryPart and (m:GetPivot().Position - pos).Magnitude < 4.5 then
				model = m
				break
			end
		end
		Fx.blood(pos, dir, n, color, model)
	elseif kind == "hit" then
		local model: Model, dmg: number = args[1], args[2]
		if model and model.Parent then
			flash(model, Color3.new(1, 1, 1))
			sound("thud", math.clamp(dmg / 25, 0.25, 0.8), 0.8)
			if model == me.Character then
				Fx.shake = math.max(Fx.shake, math.clamp(dmg / 30, 0.2, 1))
			else
				Fx.shake = math.max(Fx.shake, math.clamp(dmg / 70, 0.05, 0.4))
			end
		end
	elseif kind == "swing" then
		if args[1] and args[1].Parent then
			Fx.swing(args[1], args[2])
		end
	elseif kind == "shot" then
		local origin: Vector3, ends: { Vector3 }, weapon: string = args[2], args[3], args[4]
		for _, e in ends do
			tracer(origin, e)
		end
		local f = Instance.new("Part")
		bare(f)
		f.Shape = Enum.PartType.Ball
		f.Material = Enum.Material.Neon
		f.Color = Color3.fromRGB(255, 210, 120)
		f.Size = Vector3.new(1.1, 1.1, 1.1)
		f.Position = origin
		f.Parent = folder
		local l = Instance.new("PointLight")
		l.Color = Color3.fromRGB(255, 200, 120)
		l.Range = 14
		l.Brightness = 3
		l.Parent = f
		Debris:AddItem(f, 0.05)
		sound("gun", weapon == "shotgun" and 0.8 or 0.55, weapon == "shotgun" and 0.6 or weapon == "rifle" and 1.15 or 0.85)
		if args[1] == me.Character then
			Fx.shake = math.max(Fx.shake, weapon == "shotgun" and 0.45 or 0.12)
		end
	elseif kind == "text" then
		Fx.text(args[1], args[2], args[3])
	elseif kind == "block" then
		local model: Model = args[1]
		if model and model.Parent then
			flash(model, args[2] and Color3.fromRGB(120, 220, 255) or Color3.fromRGB(200, 200, 255))
			sound("slash", 0.3, args[2] and 1.6 or 1.3)
		end
	elseif kind == "death" then
		local model: Model, pos: Vector3, color: Color3 = args[1], args[2], args[3]
		Fx.blood(pos + Vector3.new(0, 1, 0), Vector3.new(0, 1, 0), 18, color, nil)
		if model then
			pool(model, pos, color)
		end
		Fx.shake = math.max(Fx.shake, 0.5)
	elseif kind == "equip" then
		sound("equip", 0.4)
	elseif kind == "feed" then
		if Fx.onFeed then
			Fx.onFeed(args[1])
		end
	elseif kind == "clear" then
		for _, d in drops do
			d.p:Destroy()
		end
		table.clear(drops)
		for _, s in splats do
			s:Destroy()
		end
		table.clear(splats)
		table.clear(baseC0)
		table.clear(busy)
		table.clear(jabSide)
	end
end

---------------------------------------------------------------- per-frame
RunService.RenderStepped:Connect(function(dt)
	dt = math.min(dt, 0.1)
	if #drops > 0 then
		refreshSurfaces()
	end
	for i = #drops, 1, -1 do
		local d = drops[i]
		d.vel += GRAV * dt
		local np = d.pos + d.vel * dt
		local res = workspace:Raycast(d.pos, np - d.pos, surfParams)
		d.life -= dt
		if res then
			splat(res.Position, res.Normal, d.color, d.size * (2.2 + math.random() * 2.5))
			d.p:Destroy()
			table.remove(drops, i)
		elseif d.life <= 0 then
			d.p:Destroy()
			table.remove(drops, i)
		else
			d.pos = np
			d.p.Position = np
		end
	end
	poses()
	Fx.shake = math.max(0, Fx.shake - dt * 2.5)
end)

return Fx

-- Ragdoll Rumble arenas: flat, side-view stages built from parts. Everything fights on the Z = 0 plane.
local Lighting = game:GetService("Lighting")

local Arenas = {}

local DEPTH = 14 -- how thick platforms are toward/away from the camera

local function part(parent: Instance, size: Vector3, pos: Vector3, color: Color3, props: { [string]: any }?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.Size = size
	p.Position = pos
	p.Color = color
	p.Material = Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if props then
		for k, v in props do
			(p :: any)[k] = v
		end
	end
	p.Parent = parent
	return p
end

-- a platform given by its left edge, right edge, top and thickness
local function slab(parent: Instance, x1: number, x2: number, top: number, thick: number, color: Color3, props: { [string]: any }?): Part
	return part(parent, Vector3.new(x2 - x1, thick, DEPTH), Vector3.new((x1 + x2) / 2, top - thick / 2, 0), color, props)
end

-- decoration far behind the fighting plane (no collisions, not hit by bullets)
local function backdrop(parent: Instance, size: Vector3, pos: Vector3, color: Color3, props: { [string]: any }?): Part
	local p = part(parent, size, pos, color, props)
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	return p
end

local function crate(parent: Instance, x: number, y: number, s: number)
	local c = part(parent, Vector3.new(s, s, s), Vector3.new(x, y + s / 2, 0), Color3.fromRGB(176, 122, 64), {
		Anchored = false,
		Material = Enum.Material.WoodPlanks,
	})
	c.Name = "Crate"
end

local function setSky(clock: number, ambient: Color3, outdoor: Color3, bright: number)
	Lighting.ClockTime = clock
	Lighting.Ambient = ambient
	Lighting.OutdoorAmbient = outdoor
	Lighting.Brightness = bright
end

export type Arena = {
	name: string,
	folder: Folder,
	spawns: { Vector3 },
	pickups: { Vector3 },
	killY: number,
}

local builders: { [string]: (Folder) -> (string, { Vector3 }, { Vector3 }, number) } = {}

builders.rooftops = function(f)
	local roof = Color3.fromRGB(70, 74, 88)
	slab(f, -60, -5, 0, 40, roof)
	slab(f, 5, 60, 0, 40, roof)
	slab(f, -3, 3, 4, 1.5, Color3.fromRGB(120, 90, 60)) -- stepping plank over the gap
	slab(f, -40, -20, 14, 2, Color3.fromRGB(95, 100, 118))
	slab(f, 20, 40, 14, 2, Color3.fromRGB(95, 100, 118))
	slab(f, -10, 10, 24, 2, Color3.fromRGB(95, 100, 118))
	part(f, Vector3.new(6, 5, 8), Vector3.new(-44, 2.5, 0), Color3.fromRGB(150, 154, 160)) -- air-con boxes
	part(f, Vector3.new(6, 6, 8), Vector3.new(46, 3, 0), Color3.fromRGB(150, 154, 160))
	-- city skyline behind
	local rng = Random.new(7)
	for x = -160, 160, 14 do
		local h = rng:NextNumber(30, 110)
		backdrop(f, Vector3.new(12, h, 10), Vector3.new(x, h / 2 - 40, -70), Color3.fromRGB(28, 30, 44))
		if rng:NextNumber() < 0.6 then
			backdrop(
				f,
				Vector3.new(2, 2, 0.4),
				Vector3.new(x + rng:NextNumber(-3, 3), rng:NextNumber(-30, h - 45), -64.8),
				Color3.fromRGB(255, 214, 120),
				{ Material = Enum.Material.Neon }
			)
		end
	end
	setSky(18.2, Color3.fromRGB(90, 70, 90), Color3.fromRGB(150, 110, 130), 1.6)
	return "Neon Rooftops",
		{
			Vector3.new(-50, 3, 0),
			Vector3.new(50, 3, 0),
			Vector3.new(-30, 17, 0),
			Vector3.new(30, 17, 0),
			Vector3.new(-20, 3, 0),
			Vector3.new(20, 3, 0),
			Vector3.new(0, 27, 0),
			Vector3.new(-12, 3, 0),
		},
		{ Vector3.new(-30, 17, 0), Vector3.new(30, 17, 0), Vector3.new(0, 27, 0), Vector3.new(-25, 3, 0), Vector3.new(25, 3, 0) },
		-30
end

builders.crateyard = function(f)
	slab(f, -62, 62, 0, 20, Color3.fromRGB(110, 96, 80), { Material = Enum.Material.Concrete })
	slab(f, -48, -24, 12, 2, Color3.fromRGB(80, 84, 92), { Material = Enum.Material.DiamondPlate })
	slab(f, 24, 48, 12, 2, Color3.fromRGB(80, 84, 92), { Material = Enum.Material.DiamondPlate })
	slab(f, -9, 9, 22, 2, Color3.fromRGB(80, 84, 92), { Material = Enum.Material.DiamondPlate })
	for _, x in { -30, -26, 26, 30, -4, 0, 4 } do
		crate(f, x, 0, 4)
	end
	crate(f, -28, 4, 4)
	crate(f, 28, 4, 4)
	crate(f, 0, 4, 4)
	-- desert hills and a big sun behind
	backdrop(f, Vector3.new(400, 60, 10), Vector3.new(0, -40, -120), Color3.fromRGB(190, 120, 80))
	backdrop(f, Vector3.new(90, 40, 10), Vector3.new(-80, -2, -110), Color3.fromRGB(160, 96, 70))
	backdrop(f, Vector3.new(70, 30, 10), Vector3.new(90, -6, -110), Color3.fromRGB(160, 96, 70))
	local sun = backdrop(
		f,
		Vector3.new(4, 60, 60),
		Vector3.new(-30, 50, -150),
		Color3.fromRGB(255, 226, 150),
		{ Material = Enum.Material.Neon, Shape = Enum.PartType.Cylinder }
	)
	sun.CFrame = CFrame.new(sun.Position) * CFrame.Angles(0, math.rad(90), 0)
	setSky(16.8, Color3.fromRGB(120, 100, 90), Color3.fromRGB(170, 140, 120), 2.4)
	return "Crate Yard",
		{
			Vector3.new(-50, 3, 0),
			Vector3.new(50, 3, 0),
			Vector3.new(-36, 15, 0),
			Vector3.new(36, 15, 0),
			Vector3.new(0, 25, 0),
			Vector3.new(-14, 3, 0),
			Vector3.new(14, 3, 0),
			Vector3.new(-40, 3, 0),
		},
		{ Vector3.new(-36, 15, 0), Vector3.new(36, 15, 0), Vector3.new(0, 25, 0), Vector3.new(-15, 3, 0), Vector3.new(15, 3, 0) },
		-30
end

builders.lava = function(f)
	local lava = part(f, Vector3.new(260, 2, 60), Vector3.new(0, -7, 0), Color3.fromRGB(255, 90, 20), { Material = Enum.Material.Neon, CanCollide = false })
	lava.Name = "Lava"
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 120, 40)
	glow.Range = 40
	glow.Brightness = 2
	glow.Parent = lava
	local rock = Color3.fromRGB(58, 50, 48)
	for _, p in { { -48, 4 }, { -24, 10 }, { 0, 2 }, { 24, 10 }, { 48, 4 } } do
		slab(f, p[1] - 6, p[1] + 6, p[2], p[2] + 12, rock, { Material = Enum.Material.Basalt })
	end
	slab(f, -42, -30, 19, 2, Color3.fromRGB(90, 70, 60), { Material = Enum.Material.Basalt })
	slab(f, 30, 42, 19, 2, Color3.fromRGB(90, 70, 60), { Material = Enum.Material.Basalt })
	slab(f, -7, 7, 27, 2, Color3.fromRGB(90, 70, 60), { Material = Enum.Material.Basalt })
	backdrop(f, Vector3.new(400, 160, 10), Vector3.new(0, 20, -110), Color3.fromRGB(40, 18, 16))
	setSky(0.5, Color3.fromRGB(120, 50, 30), Color3.fromRGB(140, 60, 40), 1)
	return "Lava Pillars",
		{
			Vector3.new(-48, 7, 0),
			Vector3.new(48, 7, 0),
			Vector3.new(-24, 13, 0),
			Vector3.new(24, 13, 0),
			Vector3.new(0, 5, 0),
			Vector3.new(-36, 22, 0),
			Vector3.new(36, 22, 0),
			Vector3.new(0, 30, 0),
		},
		{ Vector3.new(-36, 22, 0), Vector3.new(36, 22, 0), Vector3.new(0, 30, 0), Vector3.new(-24, 13, 0), Vector3.new(24, 13, 0) },
		-4
end

Arenas.order = { "rooftops", "crateyard", "lava" }

function Arenas.build(id: string): Arena
	local old = workspace:FindFirstChild("Arena")
	if old then
		old:Destroy()
	end
	local f = Instance.new("Folder")
	f.Name = "Arena"
	local name, spawns, pickups, killY = builders[id](f)
	f.Parent = workspace
	return { name = name, folder = f, spawns = spawns, pickups = pickups, killY = killY }
end

return Arenas

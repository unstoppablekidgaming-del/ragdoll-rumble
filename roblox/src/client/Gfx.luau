--!nocheck
-- Shared drawing helpers: the 2D plane (web pixels, y down) mapped onto Roblox studs at Z = 0.
local Gfx = {}

Gfx.S = 0.05 -- studs per web pixel
local S = Gfx.S

local root = Instance.new("Folder")
root.Name = "RagdollRumble"
root.Parent = workspace
Gfx.root = root

function Gfx.folder(name, parent)
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = parent or root
	return f
end

function Gfx.v3(x, y, z)
	return Vector3.new(x * S, -y * S, z or 0)
end

-- a CFrame at web point (x, y), turned by `ang` radians measured in web space (y down)
function Gfx.cf(x, y, z, ang)
	return CFrame.new(x * S, -y * S, z or 0) * CFrame.Angles(0, 0, -(ang or 0))
end

local hexCache = {}
function Gfx.col(h)
	if typeof(h) == "Color3" then
		return h
	end
	local c = hexCache[h]
	if c then
		return c
	end
	local s = tostring(h or "#ffffff"):gsub("#", "")
	if #s == 3 then
		s = s:sub(1, 1):rep(2) .. s:sub(2, 2):rep(2) .. s:sub(3, 3):rep(2)
	end
	c = Color3.fromRGB(tonumber(s:sub(1, 2), 16) or 255, tonumber(s:sub(3, 4), 16) or 255, tonumber(s:sub(5, 6), 16) or 255)
	hexCache[h] = c
	return c
end

function Gfx.part(shape, color, parent, material)
	local p
	if shape == "W" then
		p = Instance.new("WedgePart")
	else
		p = Instance.new("Part")
		if shape == "S" then
			p.Shape = Enum.PartType.Ball
		elseif shape == "Y" then
			p.Shape = Enum.PartType.Cylinder
		end
	end
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = material or (shape == "N" and Enum.Material.Neon or Enum.Material.SmoothPlastic)
	p.Color = Gfx.col(color or "#ffffff")
	p.Size = Vector3.new(0.2, 0.2, 0.2)
	p.Parent = parent or root
	return p
end

-- a stretched part between two web points (used for bones, beams, chains, tracers)
function Gfx.segCF(x1, y1, x2, y2, z)
	local dx, dy = x2 - x1, y2 - y1
	local len = math.sqrt(dx * dx + dy * dy)
	return Gfx.cf((x1 + x2) / 2, (y1 + y2) / 2, z, math.atan2(dy, dx)), len * S
end

-- hue helpers for animated paints
function Gfx.hsv(h, s, v)
	return Color3.fromHSV(h % 1, s, v)
end

function Gfx.darken(c, k)
	return c:Lerp(Color3.new(0, 0, 0), k)
end

-- the colour of an animated paint at time t
function Gfx.paintColor(paint, t, base)
	if not paint or not paint.anim then
		return base
	end
	local a = paint.anim
	if a == "rainbow" then
		return Gfx.hsv(t * 0.25, 0.85, 1)
	elseif a == "chrome" then
		local k = 0.5 + 0.5 * math.sin(t * 3)
		return Color3.fromRGB(150, 156, 168):Lerp(Color3.fromRGB(240, 244, 250), k)
	elseif a == "lava" then
		local k = 0.5 + 0.5 * math.sin(t * 5)
		return Color3.fromRGB(200, 40, 10):Lerp(Color3.fromRGB(255, 170, 40), k)
	elseif a == "sunset" then
		local k = 0.5 + 0.5 * math.sin(t * 1.5)
		return Color3.fromRGB(255, 90, 120):Lerp(Color3.fromRGB(255, 180, 60), k)
	elseif a == "aurora" then
		return Gfx.hsv(0.33 + 0.25 * (0.5 + 0.5 * math.sin(t * 1.2)), 0.7, 1)
	elseif a == "galaxy" then
		local k = 0.5 + 0.5 * math.sin(t * 2)
		return Color3.fromRGB(60, 30, 140):Lerp(Color3.fromRGB(190, 110, 255), k)
	elseif a == "plasma" then
		local k = 0.5 + 0.5 * math.sin(t * 6)
		return Color3.fromRGB(255, 40, 240):Lerp(Color3.fromRGB(40, 240, 255), k)
	end
	return base
end

return Gfx

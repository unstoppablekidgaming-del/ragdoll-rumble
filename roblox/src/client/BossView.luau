--!nocheck
-- Draws The Warden: a glowing core in a ring of spinning armour plates, with an eye that tracks you,
-- sweeping beams (thin warning line, then a full beam) and a dash warning line.
local Gfx = require(script.Parent.Gfx)

local BossView = {}
local S = Gfx.S
local PHASE_COL = { "#ff3d6a", "#ffb020", "#3ad0ff", "#b56bff" }
BossView.PHASE_COL = PHASE_COL

local folder = nil
local core, shell, eye, pupil, light, halo
local plates = {}
local beams = {}
local dashLine = nil
local NPLATE = 10

local function build()
	folder = Gfx.folder("Warden")
	shell = Gfx.part("S", "#1c1e28", folder, Enum.Material.Metal)
	shell.Size = Vector3.new(100 * S, 100 * S, 100 * S)
	core = Gfx.part("S", "#ff3d6a", folder, Enum.Material.Neon)
	core.Size = Vector3.new(60 * S, 60 * S, 60 * S)
	core.Transparency = 0.15
	halo = Gfx.part("S", "#ff3d6a", folder, Enum.Material.Neon)
	halo.Size = Vector3.new(150 * S, 150 * S, 4 * S)
	halo.Transparency = 0.85
	eye = Gfx.part("S", "#ffffff", folder, Enum.Material.Neon)
	eye.Size = Vector3.new(28 * S, 28 * S, 10 * S)
	pupil = Gfx.part("S", "#0a0a10", folder, Enum.Material.SmoothPlastic)
	pupil.Size = Vector3.new(13 * S, 13 * S, 6 * S)
	for i = 1, NPLATE do
		local p = Gfx.part("B", i % 2 == 0 and "#2a2d38" or "#4a4f5c", folder, Enum.Material.DiamondPlate)
		p.Size = Vector3.new(34 * S, 16 * S, 30 * S)
		plates[i] = p
	end
	light = Instance.new("PointLight")
	light.Range = 26
	light.Brightness = 3
	light.Shadows = false
	light.Parent = core
	dashLine = Gfx.part("N", "#b56bff", folder)
	dashLine.Transparency = 1
end

local function beamPart(i)
	local b = beams[i]
	if not b then
		b = { glow = Gfx.part("N", "#ffffff", folder), hot = Gfx.part("N", "#ffffff", folder) }
		beams[i] = b
	end
	return b
end

function BossView.hide()
	if folder then
		folder:Destroy()
		folder = nil
		plates, beams = {}, {}
	end
end

-- B: the Warden from the snapshot (or nil); tx, ty: where the eye looks; t: time
function BossView.draw(B, tx, ty, t)
	if not B then
		BossView.hide()
		return nil
	end
	if not folder then
		build()
	end
	local colHex = PHASE_COL[B.phase] or PHASE_COL[1]
	local c = Gfx.col(colHex)
	local x, y = B.x, B.y
	local hit = B.hit
	local pulse = 0.5 + 0.5 * math.sin(t * 6)
	local base = CFrame.new(x * S, -y * S, 0.4)
	shell.CFrame = base * CFrame.Angles(0, 0, -B.rot)
	shell.Color = hit and Color3.new(1, 1, 1) or Color3.fromRGB(28, 30, 40)
	core.CFrame = base * CFrame.new(0, 0, -1.6)
	core.Color = hit and Color3.new(1, 1, 1) or c
	core.Size = Vector3.new(1, 1, 1) * (56 + pulse * 8) * S
	halo.CFrame = base * CFrame.new(0, 0, 2.5)
	halo.Color = c
	halo.Size = Vector3.new((150 + pulse * 30) * S, (150 + pulse * 30) * S, 4 * S)
	halo.Transparency = B.alive and (0.82 - pulse * 0.08) or 0.95
	light.Color = c
	light.Brightness = B.alive and (2.5 + pulse * 2) or 1
	-- armour ring
	for i, p in plates do
		local a = B.rot * (i % 2 == 0 and 1.4 or -1) + (i - 1) / NPLATE * math.pi * 2
		local r = 52 + (B.alive and math.sin(t * 3 + i) * 3 or 0) + (B.alive and 0 or (1.5 - 0) * 10)
		p.CFrame = CFrame.new((x + math.cos(a) * r) * S, -(y + math.sin(a) * r) * S, 0.2) * CFrame.Angles(0, 0, -a + math.pi / 2)
		p.Color = hit and Color3.new(1, 1, 1) or (i % 2 == 0 and Color3.fromRGB(42, 45, 56) or Color3.fromRGB(74, 79, 92))
	end
	-- eye looks at its target
	local ex, ey = 0, 0
	if tx then
		local a = math.atan2(ty - y, tx - x)
		ex, ey = math.cos(a) * 14, math.sin(a) * 14
	end
	eye.CFrame = CFrame.new((x + ex * 0.5) * S, -(y + ey * 0.5) * S, -3.4)
	eye.Color = B.alive and Color3.new(1, 1, 1) or Color3.fromRGB(80, 80, 90)
	pupil.CFrame = CFrame.new((x + ex) * S, -(y + ey) * S, -3.9)
	-- beams
	local n = 0
	for i, be in B.beams or {} do
		n = i
		local bp = beamPart(i)
		local cf, len = Gfx.segCF(x, y, be.ex, be.ey, 0.1)
		if be.warn then
			bp.glow.Transparency = 0.5 + 0.3 * math.sin(t * 30)
			bp.glow.Color = c
			bp.glow.Size = Vector3.new(len, 4 * S, 4 * S)
			bp.glow.CFrame = cf
			bp.hot.Transparency = 1
		elseif be.live then
			bp.glow.Transparency = 0.35
			bp.glow.Color = c
			bp.glow.Size = Vector3.new(len, (34 + pulse * 8) * S, 10 * S)
			bp.glow.CFrame = cf
			bp.hot.Transparency = 0
			bp.hot.Color = Color3.new(1, 1, 1)
			bp.hot.Size = Vector3.new(len, 12 * S, 12 * S)
			bp.hot.CFrame = cf * CFrame.new(0, 0, -0.3)
		else
			bp.glow.Transparency = 1
			bp.hot.Transparency = 1
		end
	end
	for i = n + 1, #beams do
		beams[i].glow.Transparency = 1
		beams[i].hot.Transparency = 1
	end
	-- dash warning
	if B.warn then
		local cf, len = Gfx.segCF(x, y, B.tx, B.ty, 0.3)
		dashLine.CFrame = cf
		dashLine.Size = Vector3.new(len, 6 * S, 2 * S)
		dashLine.Color = c
		dashLine.Transparency = 0.35 + 0.35 * math.sin(t * 40)
	else
		dashLine.Transparency = 1
	end
	return colHex
end

return BossView

--!nocheck
-- Background props (the same pixel-art scenery as the web game, from shared/Data/BgProps):
-- each row of props is one welded assembly, so following the camera with parallax is a
-- single CFrame write per row per frame.
local RS = game:GetService("ReplicatedStorage")
local Gfx = require(script.Parent.Gfx)
local Core = require(RS.Shared.Sim.Core)
local Data = require(RS.Shared.Data.BgProps)

local G = Core.G
local S = Gfx.S
local THICK = 0.03
local CYL = CFrame.Angles(0, math.pi / 2, 0) -- cylinder axis along Z, so it faces the camera as a disc

local BgProps = {}
local rows = {}
local folder = Gfx.folder("BgProps")

local function mulberry(a)
	return function()
		a = (a + 0x6D2B79F5) % 4294967296
		local t = a
		t = bit32.bxor(t, bit32.rshift(t, 15)) * bit32.bor(t, 1) % 4294967296
		t = bit32.bxor(t, (t + bit32.bxor(t, bit32.rshift(t, 7)) * bit32.bor(t, 61) % 4294967296) % 4294967296)
		return bit32.bxor(t, bit32.rshift(t, 14)) / 4294967296
	end
end

local function pick(list, r)
	local t = 0
	for _, e in list do
		t += e[2]
	end
	local v = r() * t
	for _, e in list do
		v -= e[2]
		if v <= 0 then
			return e[1]
		end
	end
	return list[1][1]
end

local function colOf(c, pal, ai)
	if string.sub(c, 1, 1) == "#" then
		return c
	end
	local k, i = string.sub(c, 1, 1), tonumber(string.sub(c, 2, 2)) + 1
	if k == "A" then
		local A = pal.A[(ai % #pal.A) + 1]
		return A[i]
	end
	return (pal[k] or pal.S)[i]
end

-- the two wedges that make a flat triangle a -> b -> c (all at the same z)
local function triangle(a, b, c, color, parent)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local cr = ac:Cross(ab)
	if cr.Magnitude < 1e-6 or bc.Magnitude < 1e-6 then
		return {}
	end
	local right = cr.Unit
	local up = bc:Cross(right).Unit
	local back = bc.Unit
	local height = math.abs(ab:Dot(up))
	local out = {}
	local w1 = Gfx.part("W", "#ffffff", parent)
	w1.Color = color
	w1.Size = Vector3.new(THICK, math.max(height, 0.01), math.max(math.abs(ab:Dot(back)), 0.01))
	w1.CFrame = CFrame.fromMatrix((a + b) / 2, right, up, back)
	table.insert(out, w1)
	local w2 = Gfx.part("W", "#ffffff", parent)
	w2.Color = color
	w2.Size = Vector3.new(THICK, math.max(height, 0.01), math.max(math.abs(ac:Dot(back)), 0.01))
	w2.CFrame = CFrame.fromMatrix((a + c) / 2, -right, up, -back)
	table.insert(out, w2)
	return out
end

-- one row: props from x0 to x1 (web px) standing on `ground`, built at depth z
local function buildRow(o)
	local th, pal, r = o.th, o.th.pal, o.r
	local px, z, k = o.px, o.z, o.k
	local fog = Gfx.col(o.fog)
	local model = Instance.new("Model")
	model.Name = o.name
	model.Parent = folder
	local root = Gfx.part("B", "#000000", model)
	root.Name = "Root"
	root.Transparency = 1
	root.Size = Vector3.new(0.1, 0.1, 0.1)
	root.CFrame = CFrame.new(0, 0, z)
	model.PrimaryPart = root
	local parts = {}
	local zStep = 0
	-- web px (row space) to world, relative to the root at the origin
	local function W(x, y, dz)
		return Vector3.new(x * S * k, -y * S * k, z + dz)
	end
	local function tint(hex)
		return Gfx.col(hex):Lerp(fog, o.fogK)
	end
	if th.ground and o.groundOn then
		local g = th.ground
		local w = o.x1 - o.x0
		local body = Gfx.part("B", "#ffffff", model)
		body.Color = tint(g[2])
		body.Size = Vector3.new(w * S * k, 600 * S * k, 0.2)
		body.CFrame = CFrame.new(W(o.x0 + w / 2, o.ground + 300, -0.4))
		table.insert(parts, body)
		local top = Gfx.part("B", "#ffffff", model)
		top.Color = tint(th.snow and "#ffffff" or g[1])
		top.Size = Vector3.new(w * S * k, px * 2 * S * k, 0.2)
		top.CFrame = CFrame.new(W(o.x0 + w / 2, o.ground + px, -0.3))
		table.insert(parts, top)
		-- a few darker specks in the soil
		local x = o.x0
		while x < o.x1 do
			local sp = Gfx.part("B", "#ffffff", model)
			sp.Color = tint(g[3])
			local sw = px * (1 + math.floor(r() * 3))
			sp.Size = Vector3.new(sw * S * k, px * S * k, 0.05)
			sp.CFrame = CFrame.new(W(x + sw / 2, o.ground + px * (4 + math.floor(r() * 10)), -0.15))
			table.insert(parts, sp)
			x += px * (16 + math.floor(r() * 50))
		end
	end
	local lights = 0
	local x = o.x0 + r() * 60
	while x < o.x1 and #parts < (o.cap or 1e9) do
		local name = pick(o.list, r)
		local ai = math.floor(r() * 9)
		local shapes = Data.S[name]
		if shapes then
			local x0, x1 = 1e9, -1e9
			zStep = 0
			for _, s in shapes do
				local col = tint(colOf(s[#s], pal, ai))
				zStep += 0.035
				if s[1] == "r" then
					local p = Gfx.part("B", "#ffffff", model)
					p.Color = col
					p.Size = Vector3.new(math.max(s[4], 0.2) * px * S * k, math.max(s[5], 0.2) * px * S * k, THICK)
					p.CFrame = CFrame.new(W(x + (s[2] + s[4] / 2) * px, o.ground + (s[3] + s[5] / 2) * px, zStep))
					table.insert(parts, p)
					x0, x1 = math.min(x0, s[2]), math.max(x1, s[2] + s[4])
				elseif s[1] == "c" then
					local d = (s[4] * 2 + 1) * px * S * k
					local p = Gfx.part("Y", "#ffffff", model)
					p.Color = col
					p.Size = Vector3.new(THICK, d, d)
					p.CFrame = CFrame.new(W(x + (s[2] + 0.5) * px, o.ground + (s[3] + 0.5) * px, zStep)) * CYL
					table.insert(parts, p)
					x0, x1 = math.min(x0, s[2] - s[4]), math.max(x1, s[2] + s[4] + 1)
				else
					local a = W(x + s[2] * px, o.ground + s[3] * px, zStep)
					local b = W(x + s[4] * px, o.ground + s[5] * px, zStep)
					local c = W(x + s[6] * px, o.ground + s[7] * px, zStep)
					for _, p in triangle(a, b, c, col, model) do
						table.insert(parts, p)
					end
					x0 = math.min(x0, s[2], s[4], s[6])
					x1 = math.max(x1, s[2], s[4], s[6])
				end
			end
			local L = Data.LIGHT[name]
			if L and o.glow then
				local lc = Gfx.col(colOf(L[3], pal, ai))
				local n = Gfx.part("S", "#ffffff", model, Enum.Material.Neon)
				n.Color = lc
				n.Transparency = 0.25
				local d = px * 3 * S * k
				n.Size = Vector3.new(d, d, d)
				n.CFrame = CFrame.new(W(x + L[1] * px, o.ground + L[2] * px, zStep + 0.1))
				table.insert(parts, n)
				if lights < 10 then
					lights += 1
					local pl = Instance.new("PointLight")
					pl.Color = lc
					pl.Range = 10
					pl.Brightness = 1.4
					pl.Shadows = false
					pl.Parent = n
				end
			end
			local w = math.max(x1 - x0, 4) * px
			x += w * (o.dense and 0.55 or 0.8) + px * (4 + r() * 30)
		else
			x += 80
		end
	end
	-- weld everything to the root so the row moves as one assembly
	for _, p in parts do
		local wc = Instance.new("WeldConstraint")
		wc.Part0 = root
		wc.Part1 = p
		wc.Parent = p
		p.Massless = true
		p.Anchored = false
	end
	return { model = model, root = root, p = o.p, z = z, k = k, count = #parts + 1 }
end

function BgProps.clear()
	folder:ClearAllChildren()
	rows = {}
end

-- build the props for a map; perf mode keeps only the near row and no lights
function BgProps.build(def, theme, perf, dist)
	BgProps.clear()
	local th = Data.TH[def.theme]
	local m = G.map
	if not th or not m then
		return 0
	end
	local seed = 0
	for i = 1, #def.id do
		seed = (seed * 31 + string.byte(def.id, i)) % 2147483647
	end
	local r = mulberry(seed + 7)
	local d = dist or 300
	local function kAt(z)
		return (d - z) / d
	end
	local x0, x1 = -m.W * 0.45 - 300, m.W * 1.45 + 300
	local fog = theme.fog or "#8899aa"
	local count = 0
	local ok, err = pcall(function()
		if def.liminal then
			local fy = def.floorY or m.H * 0.8
			local row = buildRow({
				name = "Near",
				th = th,
				list = th.near,
				r = r,
				px = 3,
				z = -3,
				k = kAt(-3),
				p = 0.97,
				ground = fy,
				x0 = -200,
				x1 = m.W + 200,
				fog = fog,
				fogK = 0,
				glow = not perf,
			})
			table.insert(rows, row)
			count += row.count
			return
		end
		local B = m.H * 0.82
		if not perf and th.far then
			local row = buildRow({
				name = "Far",
				th = th,
				list = th.far,
				r = r,
				px = 3,
				z = -40,
				k = kAt(-40),
				p = 0.45,
				ground = B - 70,
				x0 = x0,
				x1 = x1,
				fog = fog,
				fogK = 0.38,
				dense = true,
				groundOn = true,
				glow = false,
			})
			table.insert(rows, row)
			count += row.count
		end
		local row = buildRow({
			name = "Near",
			th = th,
			list = th.near,
			r = r,
			px = 4,
			z = -20,
			k = kAt(-20),
			p = 0.72,
			ground = B + 25,
			x0 = x0,
			x1 = x1,
			fog = fog,
			fogK = 0.12,
			groundOn = true,
			glow = not perf,
		})
		table.insert(rows, row)
		count += row.count
	end)
	if not ok then
		warn("bg props", err)
	end
	return count
end

-- parallax: a row drifts with the camera at its own rate, like the web layers
function BgProps.update(C)
	local m = G.map
	if not m or #rows == 0 then
		return
	end
	local d = C.dist or 300
	for _, row in rows do
		local ks = (d - row.z) / d
		local q = 1 - row.p
		local ox = (C.x - m.W / 2) * q
		local oy = (C.y - m.H / 2) * q * 0.55
		-- the root is row-space (0, 0); children were built at scale row.k from it
		local wx = (ox * S - C.x * S) * ks + C.x * S
		local wy = (-oy * S + C.y * S) * ks - C.y * S
		row.root.CFrame = CFrame.new(wx, wy, 0)
	end
end

return BgProps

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
	local parts = {}
	local zStep = 0
	local step = o.step or 0.035
	-- web px to world. A row stands at a real depth behind the stage and is scaled up by k about the
	-- middle of the map, so with the camera there it looks like the web layer, and the camera's own
	-- perspective gives the parallax. Nothing moves per frame: every part stays anchored and static.
	local cx, cy = o.cx, o.cy
	local function W(x, y, dz)
		return Vector3.new((cx + (x - cx) * k) * S, -(cy + (y - cy) * k) * S, z + dz)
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
	local x = o.x0 + r() * 60
	local spans = o.spans -- optional {{a, b}, ...}: only stand props where there is floor
	while x < o.x1 and #parts < (o.cap or 1e9) do
		local name = pick(o.list, r)
		local ai = math.floor(r() * 9)
		local shapes = Data.S[name]
		local onFloor = true
		if spans and shapes then
			onFloor = false
			for _, sp in spans do
				if x - 16 * px >= sp[1] and x + 16 * px <= sp[2] then
					onFloor = true
				end
			end
		end
		if shapes and not onFloor then
			x += 40
		elseif shapes then
			local x0, x1 = 1e9, -1e9
			zStep = 0
			-- a row with a depth budget spreads each prop's shapes inside it
			step = o.maxStack and math.min(o.step or 0.035, o.maxStack / #shapes) or step
			for _, s in shapes do
				local col = tint(colOf(s[#s], pal, ai))
				zStep += step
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
			end
			local w = math.max(x1 - x0, 4) * px
			x += w * (o.dense and 0.55 or 0.8) + px * (4 + r() * 30)
		else
			x += 80
		end
	end
	return { model = model, p = o.p, z = z, k = k, count = #parts }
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
	-- the depth that drifts at parallax p (1 = with the stage) when the camera is d away
	local function zFor(p)
		return -(1 / p - 1) * d
	end
	local cx, cy = m.W / 2, m.H / 2
	-- the top of the lowest solid floor: the scenery ground never rises above it
	local lowTop = 0
	for _, s in m.plats do
		if not s.oneway and s.w >= 120 then
			lowTop = math.max(lowTop, s.y)
		end
	end
	local x0, x1 = -m.W * 0.45 - 300, m.W * 1.45 + 300
	local fog = theme.fog or "#8899aa"
	local count = 0
	local ok, err = pcall(function()
		if def.liminal then
			local fy = def.floorY or m.H * 0.8
			-- props are background: they stand just behind the floor, on its line, and only where
			-- there really is floor at that height (nothing floats over the gaps)
			local spans = {}
			for _, s in m.plats do
				if not s.oneway and s.w >= 100 and math.abs(s.y - fy) < 24 then
					table.insert(spans, { s.x + 20, s.x + s.w - 20 })
				end
			end
			if #spans == 0 then
				return
			end
			local row = buildRow({
				name = "Near",
				th = th,
				list = th.near,
				r = r,
				px = 3,
				z = -2.75, -- fully behind the floor block (its back face is at z = -2.25)
				k = 1,
				step = 0.008,
				maxStack = 0.4, -- every prop's shapes stay between z = -2.75 and -2.35, behind the floor

				cx = cx,
				cy = cy,
				spans = spans,
				p = 1,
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
				z = zFor(0.5),
				k = kAt(zFor(0.5)),
				cx = cx,
				cy = cy,
				p = 0.5,
				ground = math.max(B - 70, lowTop - 40),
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
			z = zFor(0.72),
			k = kAt(zFor(0.72)),
			cx = cx,
			cy = cy,
			p = 0.72,
			ground = math.max(B + 25, lowTop + 30),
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

-- kept for callers: the rows are static now, so there is nothing to do per frame
function BgProps.update(_C) end

return BgProps

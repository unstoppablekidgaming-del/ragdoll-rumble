--!nocheck
-- Weapon models built from blocks. Local x runs along the barrel/blade from the grip, y is down (web pixels).
local Gfx = require(script.Parent.Gfx)
local S = Gfx.S

local Weapons = {}

local DARK, MID, WOOD, STEEL = "#2a2d34", "#4a4f5a", "#7a4a26", "#c8ccd4"
local CAT = {
	pistol = { body = DARK, h = 6 },
	rifle = { body = "#3a3f48", h = 7 },
	shotgun = { body = MID, h = 7, wood = true },
	sniper = { body = "#2f3a2f", h = 6, scope = true },
	explosive = { body = "#4a5a2a", h = 10 },
	special = { body = "#3a3550", h = 8 },
	melee = { body = STEEL, h = 4 },
}

-- {shape, x0, x1, yCenter, height, colour, neon?}
local function spec(def)
	local c = CAT[def.cat] or CAT.pistol
	local L = math.max(def.len or 12, 8)
	local glow = def.glow or (def.cat == "special" and def.tracer) or nil
	local out = {}
	local function blk(x0, x1, y, h, col, neon, shape)
		table.insert(out, { shape or (neon and "N" or "B"), x0, x1, y, h, col })
	end
	if def.kind == "melee" then
		local id = def.id
		blk(-6, 12, 0, 4, id == "bat" and WOOD or "#3a2a1e")
		if id == "hammer" then
			blk(12, L - 12, 0, 4, WOOD)
			blk(L - 14, L, 0, 18, "#5a606b")
		elseif id == "spear" then
			blk(12, L - 14, 0, 3, WOOD)
			blk(L - 16, L, 0, 6, STEEL, false, "W")
		elseif id == "axe" then
			blk(12, L - 6, 0, 4, WOOD)
			blk(L - 18, L - 4, -6, 14, STEEL)
		elseif id == "scythe" then
			blk(12, L, 0, 3, WOOD)
			blk(L - 6, L, 12, 30, STEEL)
		elseif id == "bat" then
			blk(12, L, 0, 7, WOOD)
		else
			blk(10, 14, 0, 12, "#ffd23a")
			blk(14, L, 0, id == "katana" and 4 or 6, glow or STEEL, glow ~= nil)
		end
		return out
	end
	if def.kind == "throw" then
		table.insert(out, { "S", -5, 5, 0, 10, def.id == "mine" and "#c8303a" or "#3a5a2a" })
		return out
	end
	local h = c.h
	blk(-3, 3, 5, 9, DARK) -- grip
	blk(-6, L * 0.7, 0, h, c.body) -- body
	blk(L * 0.6, L, -1, math.max(3, h * 0.45), glow or MID, glow ~= nil) -- barrel
	if c.wood or def.cat == "rifle" or def.cat == "sniper" then
		blk(-16, -5, 2, h - 1, c.wood and WOOD or c.body) -- stock
	end
	if c.scope then
		blk(L * 0.15, L * 0.5, -6, 4, "#1b1b22")
	end
	if def.cat == "explosive" and def.kind == "gun" then
		blk(-8, L, -1, h, c.body)
		blk(L - 3, L + 1, -1, h + 3, "#2a3a1a")
	end
	if def.id == "minigun" then
		blk(L * 0.4, L + 4, -3, 2.5, STEEL)
		blk(L * 0.4, L + 4, 2, 2.5, STEEL)
	end
	if def.id == "uzis" then
		blk(-4, L, 8, 5, DARK)
	end
	if def.cat == "special" then
		blk(L * 0.2, L * 0.45, 0, h + 3, glow or "#6af0ff", true)
	end
	return out
end

function Weapons.new(def, parent)
	local m = { def = def, parts = {} }
	for _, s in spec(def) do
		local shape = s[1]
		local p = Gfx.part(shape == "N" and "N" or shape, s[6], parent)
		local len = (s[3] - s[2])
		if shape == "W" then
			p.Size = Vector3.new(0.3, s[5] * S, len * S)
		elseif shape == "S" then
			p.Size = Vector3.new(len * S, len * S, len * S)
		else
			p.Size = Vector3.new(len * S, s[5] * S, 0.3)
		end
		table.insert(m.parts, { p = p, cx = (s[2] + s[3]) / 2, cy = s[4], wedge = shape == "W" })
	end
	return m
end

-- put a weapon at web point (x, y) pointing at `ang`; flip mirrors it so it is never upside down;
-- spin turns it around the vertical axis (spinning pickups)
function Weapons.place(m, x, y, ang, flip, z, spin, out)
	local base = CFrame.new(x * S, -y * S, z or 0.4)
	if spin then
		base *= CFrame.Angles(0, spin, 0)
	end
	base *= CFrame.Angles(0, 0, -ang)
	local fy = flip and -1 or 1
	for _, q in m.parts do
		local cf = base * CFrame.new(q.cx * S, -q.cy * fy * S, 0)
		if q.wedge then
			cf *= CFrame.Angles(0, math.pi / 2, 0)
		end
		table.insert(out.parts, q.p)
		table.insert(out.cfs, cf)
	end
end

function Weapons.destroy(m)
	for _, q in m.parts do
		q.p:Destroy()
	end
	m.parts = {}
end

return Weapons

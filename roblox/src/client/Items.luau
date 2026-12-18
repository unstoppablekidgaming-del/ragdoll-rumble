--!nocheck
-- Weapon pickups (spinning around the vertical axis), parachute crates, projectiles and props.
local RS = game:GetService("ReplicatedStorage")
local Gfx = require(script.Parent.Gfx)
local Weapons = require(script.Parent.Weapons)
local Fighters = require(script.Parent.Fighters)
local Core = require(RS.Shared.Sim.Core)
local World = require(RS.Shared.Sim.World)

local S = Gfx.S
local put = Fighters.put
local batch = Fighters.batch
local Items = {}
local folder = Gfx.folder("Items")

---------------------------------------------------------------- pickups and crates
local views = {} -- [id] = view
local function crateView()
	local v = { crate = true }
	v.box = Gfx.part("B", "#a5703d", folder, Enum.Material.WoodPlanks)
	v.box.Size = Vector3.new(36 * S, 36 * S, 36 * S)
	v.band = Gfx.part("B", "#6b4423", folder)
	v.band.Size = Vector3.new(38 * S, 5 * S, 37 * S)
	v.mark = Gfx.part("B", "#ffd23a", folder, Enum.Material.Neon)
	v.mark.Size = Vector3.new(10 * S, 10 * S, 0.05)
	v.chute = Gfx.part("S", "#ff5a5a", folder, Enum.Material.Fabric)
	v.chute.Size = Vector3.new(70 * S, 34 * S, 40 * S)
	v.ropeL = Gfx.part("B", "#dddddd", folder)
	v.ropeR = Gfx.part("B", "#dddddd", folder)
	return v
end

function Items.sync(list, t)
	local seen = {}
	for _, it in list do
		seen[it.id] = true
		local v = views[it.id]
		local def = World.WEAPONS[it.weapon]
		if not v or (v.crate ~= (it.kind == "crate")) or (not v.crate and v.def ~= def) then
			if v then
				Items.drop(it.id)
			end
			if it.kind == "crate" then
				v = crateView()
			elseif def then
				v = { def = def, m = Weapons.new(def, folder) }
				v.glow = Gfx.part("Y", "#ffffff", folder, Enum.Material.Neon)
				v.glow.Size = Vector3.new(0.05, 46 * S, 46 * S)
				v.glow.Transparency = 0.85
			else
				continue
			end
			views[it.id] = v
		end
		v.it = it
	end
	for id in views do
		if not seen[id] then
			Items.drop(id)
		end
	end
end

function Items.drop(id)
	local v = views[id]
	if not v then
		return
	end
	if v.crate then
		for _, k in { "box", "band", "mark", "chute", "ropeL", "ropeR" } do
			v[k]:Destroy()
		end
	else
		Weapons.destroy(v.m)
		v.glow:Destroy()
	end
	views[id] = nil
end

function Items.draw(t)
	for _, v in views do
		local it = v.it
		if v.crate then
			local cf = Gfx.cf(it.x, it.y - 18, 0, it.rot)
			put(v.box, cf)
			put(v.band, cf)
			put(v.mark, cf * CFrame.new(0, 0, 18 * S + 0.03) * CFrame.Angles(0, 0, math.pi / 4))
			if it.chute then
				local sway = math.sin(t * 2 + it.id) * 0.15
				local top = CFrame.new(it.x * S, -(it.y - 95) * S, 0) * CFrame.Angles(0, 0, sway)
				put(v.chute, top)
				for side, r in { v.ropeL, v.ropeR } do
					local sx = side == 1 and -30 or 30
					local p = top * CFrame.new(sx * S, -6 * S, 0)
					local cf2, len = Gfx.segCF(p.X / S, -p.Y / S, it.x + sx * 0.4, it.y - 36, 0)
					r.Size = Vector3.new(len, 1.2 * S, 1.2 * S)
					put(r, cf2)
				end
			else
				put(v.chute, CFrame.new(0, -5000, 0))
				put(v.ropeL, CFrame.new(0, -5000, 0))
				put(v.ropeR, CFrame.new(0, -5000, 0))
			end
		else
			local bob = it.thrown and 0 or math.sin(t * 3 + it.id) * 3
			local spin = it.thrown and 0 or (t * 2.2 + it.id) % Core.TAU
			local ang = it.thrown and it.rot or 0
			Weapons.place(v.m, it.x, it.y - 12 + bob, ang, false, 0.2, spin, batch)
			if it.thrown or it.empty then
				put(v.glow, CFrame.new(0, -5000, 0))
			else
				v.glow.Color = Gfx.col(v.def.glow or "#ffffff")
				v.glow.Transparency = 0.8 + 0.1 * math.sin(t * 5 + it.id)
				put(v.glow, CFrame.new(it.x * S, -(it.y - 14) * S, -0.2) * CFrame.Angles(0, math.pi / 2, 0))
			end
			local fade = it.fade and (math.floor(t * 12) % 2 == 0) and 0.7 or 0
			for _, q in v.m.parts do
				q.p.Transparency = fade
			end
		end
	end
end

function Items.clear()
	for id in views do
		Items.drop(id)
	end
end

---------------------------------------------------------------- projectiles
-- codes match Combat.PTYPE
local PSTYLE = {
	[1] = { "N", "#ffe98a", 10, 3 }, -- bullet: a short streak
	[2] = { "S", "#3d5a2c", 14, 14 }, -- grenade
	[3] = { "S", "#38424f", 14, 14 }, -- nade
	[4] = { "S", "#ff6bd0", 16, 16 }, -- ball
	[5] = { "B", "#d8d8d8", 22, 8 }, -- rocket
	[6] = { "B", "#ff8a3a", 20, 8 }, -- seeker
	[7] = { "S", "#14001f", 28, 28 }, -- hole
	[8] = { "B", "#bff4ff", 16, 7 }, -- ice
	[9] = { "B", "#3a3a3a", 18, 8 }, -- mine
	[10] = { "S", "#ff8a1a", 18, 18 }, -- flame
	[11] = { "S", "#ff6a1a", 14, 14 }, -- fireball
	[12] = { "S", "#ffd23a", 32, 32 }, -- sunball
	[13] = { "S", "#7dd8ff", 18, 18 }, -- orb
	[14] = { "B", "#888888", 16, 8 }, -- thrown
}
local NEON = { [1] = true, [7] = false, [10] = true, [11] = true, [12] = true, [13] = true }
local pviews = {}
local smokeT = 0

function Items.drawProjs(list, dt, Fx)
	local seen = {}
	smokeT += dt
	local puff = smokeT > 0.03
	if puff then
		smokeT = 0
	end
	for _, b in list do
		seen[b.id] = true
		local v = pviews[b.id]
		local st = PSTYLE[b.code] or PSTYLE[1]
		if not v or v.code ~= b.code then
			if v then
				v.p:Destroy()
			end
			local mat = NEON[b.code] and Enum.Material.Neon or nil
			local p = Gfx.part(st[1] == "N" and "N" or st[1], st[2], folder, mat)
			p.Size = Vector3.new(st[3] * S, st[4] * S, st[4] * S)
			local def = World.WEAPONS[b.weapon]
			if def and def.tracer and (b.code == 1 or b.code == 13) then
				p.Color = Gfx.col(def.tracer)
			end
			if b.code == 13 and b.weapon == 0 then
				-- the Warden's orbs: bigger, in its phase colour, glowing
				p.Color = Gfx.col(Items.bossCol or "#ff3d6a")
				p.Shape = Enum.PartType.Ball
				p.Size = Vector3.new(22 * S, 22 * S, 22 * S)
				local L = Instance.new("PointLight")
				L.Color = p.Color
				L.Range = 6
				L.Brightness = 2
				L.Parent = p
			end
			v = { p = p, code = b.code }
			pviews[b.id] = v
		end
		local a = math.atan2(b.vy, b.vx)
		if b.code == 2 or b.code == 3 or b.code == 9 then
			a = (b.x * 0.05) % Core.TAU
		end
		local len = st[3]
		if b.code == 1 then
			local sp = math.sqrt(b.vx * b.vx + b.vy * b.vy)
			len = math.clamp(sp * 0.012, 8, 40)
			v.p.Size = Vector3.new(len * S, st[4] * S, st[4] * S)
		end
		put(v.p, Gfx.cf(b.x, b.y, 0.5, a))
		if Fx and puff then
			if b.code == 5 or b.code == 6 then
				Fx.smoke(b.x - math.cos(a) * 12, b.y - math.sin(a) * 12, 1, "#9a9a9a", 8, 0.6)
				Fx.part(b.x - math.cos(a) * 12, b.y - math.sin(a) * 12, 0, 0, 0.12, 8, "#ffb347", { kind = "nball", grow = -40 })
			elseif b.code == 11 or b.code == 12 or b.code == 10 then
				Fx.fire(b.x, b.y, 1)
			elseif b.code == 7 then
				Fx.part(b.x + math.random(-40, 40), b.y + math.random(-40, 40), 0, 0, 0.5, 4, "#b56bff", { kind = "nball", pull = 6, cx = b.x, cy = b.y })
			elseif (b.code == 2 or b.code == 3) and b.armed then
				Fx.part(b.x, b.y - 8, 0, -30, 0.2, 3, "#ff3333", { kind = "nball" })
			end
		end
	end
	for id, v in pviews do
		if not seen[id] then
			v.p:Destroy()
			pviews[id] = nil
		end
	end
end

function Items.clearProjs()
	for id, v in pviews do
		v.p:Destroy()
		pviews[id] = nil
	end
end

---------------------------------------------------------------- props (crates and barrels lying around the map)
local props = {}
function Items.loadProps(list)
	for _, v in props do
		v:Destroy()
	end
	props = {}
	for i, p in list do
		local barrel = p.kind == "barrel"
		local part = Gfx.part(barrel and "Y" or "B", barrel and "#c8303a" or "#a8743e", folder, barrel and Enum.Material.Metal or Enum.Material.WoodPlanks)
		if barrel then
			part.Size = Vector3.new(p.h * S, p.w * S, p.w * S)
		else
			part.Size = Vector3.new(p.w * S, p.h * S, p.w * S)
		end
		props[i] = part
		props[i]:SetAttribute("barrel", barrel)
		props[i]:SetAttribute("h", p.h)
	end
end

function Items.drawProps(list, t)
	for i, s in list do
		local part = props[i]
		if part then
			if not s.alive then
				put(part, CFrame.new(0, -5000, 0))
			else
				local h = part:GetAttribute("h") or 40
				local cf = Gfx.cf(s.x, s.y - h / 2, 0, s.rot)
				if part:GetAttribute("barrel") then
					cf *= CFrame.Angles(0, 0, math.pi / 2)
					if s.fuse then
						part.Color = math.floor(t * 10) % 2 == 0 and Color3.new(1, 1, 1) or Gfx.col("#c8303a")
					end
				end
				put(part, cf)
			end
		end
	end
end

return Items

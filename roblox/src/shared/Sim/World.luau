--!nocheck
-- Stages: loading, collision, props (crates/barrels), weapon pickups and every stage hazard.
local Core = require(script.Parent.Core)
local Data = script.Parent.Parent:WaitForChild("Data")
local Maps = require(Data.Maps)
local Weapons = require(Data.Weapons)

local G, F, ev = Core.G, Core.F, Core.ev
local GRAV, PGRAV = Core.GRAV, Core.PGRAV
local rand, clamp, lerp, sgn, approach, hypot, segRect, TAU = Core.rand, Core.clamp, Core.lerp, Core.sgn, Core.approach, Core.hypot, Core.segRect, Core.TAU

local World = {}
World.MAPS = Maps
local WBYID = {}
for _, w in Weapons do
	WBYID[w.id] = w
end
World.WBYID = WBYID
World.WEAPONS = Weapons

local function copy(t)
	local r = {}
	for k, v in t do
		r[k] = type(v) == "table" and copy(v) or v
	end
	return r
end
World.copy = copy

function World.mapById(id)
	for _, m in Maps do
		if m.id == id then
			return m
		end
	end
	return nil
end

---------------------------------------------------------------- loading
function World.loadMap(def)
	local m = {
		def = def,
		W = def.W,
		H = def.H,
		grav = def.grav or 1,
		killY = def.H + 260,
		t = 0,
		ht = 0,
		plats = {},
		saws = {},
		spikes = def.spikes or {},
		lava = nil,
		crushers = {},
		lasers = {},
		geysers = {},
		balls = {},
		strikes = {},
		windF = 0,
		wind = { state = 0, t = 5, dir = 1 },
		boltT = 3,
	}
	for i, p in def.plats do
		local s = copy(p)
		s.i = i
		s.ox, s.oy = s.x, s.y
		s.alive = true
		s.dx, s.dy = 0, 0
		s.hp = p.hp or 0
		s.maxhp = p.hp or 0
		s.crT = 0
		s.load = 0
		s.falling = false
		s.rot = 0
		if s.swing then
			s.swing.w = 0
		end
		s.dyn = (s.move or s.swing or s.loose or s.crumble or s.hp > 0 or s.heat) and true or false
		table.insert(m.plats, s)
	end
	for _, s in def.saws or {} do
		local c = copy(s)
		c.x, c.y, c.rot = s.ax, s.ay, 0
		table.insert(m.saws, c)
	end
	if def.lava then
		m.lava = copy(def.lava)
		m.lava.y = def.lava.base
		m.lava.k = 0
	end
	for _, c in def.crushers or {} do
		local x = copy(c)
		x.y, x.state = 300, 0
		table.insert(m.crushers, x)
	end
	for _, l in def.lasers or {} do
		local x = copy(l)
		x.state, x.ang, x.ex, x.ey = 0, l.a0 * math.pi, l.x, l.y
		table.insert(m.lasers, x)
	end
	for _, g in def.geysers or {} do
		local x = copy(g)
		x.state, x.h, x.top = 0, 0, 2000
		table.insert(m.geysers, x)
	end
	for _, b in def.balls or {} do
		local x = copy(b)
		x.bx, x.by, x.vx, x.vy, x.th, x.rot, x.cd = b.x, b.y + b.len, 0, 0, 0, 0, {}
		table.insert(m.balls, x)
	end
	return m
end

---------------------------------------------------------------- props (crates and barrels)
function World.makeProp(kind, x, y)
	local barrel = kind == "barrel"
	return {
		isProp = true,
		kind = kind,
		x = x,
		y = y,
		w = barrel and 32 or 40,
		h = barrel and 44 or 40,
		vx = 0,
		vy = 0,
		hp = barrel and 30 or 45,
		hp0 = barrel and 30 or 45,
		alive = true,
		rot = 0,
		vr = 0,
		fuse = 0,
		grounded = false,
	}
end

---------------------------------------------------------------- collision
local function landOn(a, s, isProp)
	local top = isProp and s.y - s.h or s.y
	a.y = top
	a.landV = a.vy
	if s.bouncy and a.vy > -50 then
		a.vy = -1500 * math.sqrt(G.map.grav * (a.isPlayer and PGRAV or 1))
		s.squish = 1
		ev("snd", "bounce", top and a.x, top)
		a.grounded = false
		a.ground = nil
		if a.isPlayer then
			a.bounced = 0.4
		end
		return
	end
	if a.vy > 0 then
		a.vy = 0
	end
	a.grounded = true
	a.ground = s
	if s.crumble and a.isPlayer and not (s.crT > 0) then
		s.crT = 0.0001
	end
end

function World.moveBody(a, dt, isPlayer)
	local m = G.map
	local gnd = a.ground
	if gnd and gnd.alive ~= false then
		a.x += gnd.dx or 0
		a.y += gnd.dy or 0
		if gnd.conv and (G.state ~= "countdown") then
			a.x += gnd.conv * dt
		end
	end
	local prevB, prevX, hw = a.y, a.x, a.w / 2
	a.x += a.vx * dt
	a.wall = 0
	local solids = m.plats
	for _, s in solids do
		if s.alive and not s.oneway then
			if a.x + hw > s.x and a.x - hw < s.x + s.w and a.y > s.y + 0.5 and a.y - a.h < s.y + s.h then
				-- already overlapping before this sideways move (sunk into a floor by a network correction,
				-- a moving platform, a spawn): get out the shortest way instead of being thrown to the far edge
				local wasIn = prevX + hw > s.x and prevX - hw < s.x + s.w
				local up, down = a.y - s.y, (s.y + s.h) - (a.y - a.h)
				local left, right = (a.x + hw) - s.x, (s.x + s.w) - (a.x - hw)
				if wasIn and up <= math.min(down, left, right) + 1 then
					a.y = s.y
					if a.vy > 0 then
						a.vy = 0
					end
					prevB = math.min(prevB, s.y)
				elseif wasIn and down <= math.min(left, right) then
					a.y = s.y + s.h + a.h
					if a.vy < 0 then
						a.vy = 0
					end
					prevB = math.max(prevB, a.y)
				elseif wasIn and left <= right then
					a.x = s.x - hw
					a.wall = 1
				elseif wasIn then
					a.x = s.x + s.w + hw
					a.wall = -1
				elseif prevX <= s.x + s.w / 2 then
					a.x = s.x - hw
					a.wall = 1
				else
					a.x = s.x + s.w + hw
					a.wall = -1
				end
				if a.vx * a.wall > 0 then
					a.vx = isPlayer and 0 or -a.vx * 0.25
				end
			end
		end
	end
	for _, s in G.props do
		if s ~= a and s.alive then
			local sx = s.x - s.w / 2
			if a.x + hw > sx and a.x - hw < sx + s.w and a.y > s.y - s.h + 0.5 and a.y - a.h < s.y then
				local side = prevX <= s.x and 1 or -1
				if isPlayer and a.vx * side > 0 then
					s.vx = a.vx * 0.8
					s.pushT = 0.12
					World.propWake(s)
				end
				a.x = side > 0 and sx - hw or sx + s.w + hw
				a.wall = isPlayer and 0 or side
				if a.vx * side > 0 then
					a.vx = isPlayer and a.vx * 0.8 or -a.vx * 0.2
				end
			end
		end
	end
	a.y += a.vy * dt
	a.grounded = false
	a.ground = nil
	for _, s in solids do
		if s.alive and a.x + hw > s.x and a.x - hw < s.x + s.w then
			local tol = 6 + math.abs(s.dy or 0)
			if s.oneway then
				if a.vy >= 0 and not ((a.dropT or 0) > 0) and prevB <= s.y + tol and a.y >= s.y then
					landOn(a, s)
				end
			elseif a.y > s.y and a.y - a.h < s.y + s.h then
				if prevB - a.h * 0.5 < s.y + s.h * 0.5 then
					landOn(a, s)
				else
					a.y = s.y + s.h + a.h
					if a.vy < 0 then
						a.vy = 0
					end
				end
			end
		end
	end
	for _, s in G.props do
		if s ~= a and s.alive then
			local sx, sy = s.x - s.w / 2, s.y - s.h
			if a.x + hw > sx and a.x - hw < sx + s.w and a.y > sy and a.y - a.h < s.y then
				if prevB - a.h * 0.5 < sy + s.h * 0.5 then
					landOn(a, s, true)
				else
					a.y = s.y + a.h
					if a.vy < 0 then
						a.vy = 0
					end
				end
			end
		end
	end
end

function World.solidAt(x, y, oneways)
	for _, s in G.map.plats do
		if s.alive and (not s.oneway or oneways) and x >= s.x and x <= s.x + s.w and y >= s.y and y <= s.y + s.h then
			return s
		end
	end
	return nil
end

function World.rayWalls(x, y, x2, y2, ignoreOneway)
	local best = nil
	for _, s in G.map.plats do
		if s.alive and not (ignoreOneway and s.oneway) then
			local r = segRect(x, y, x2, y2, s.x, s.y, s.w, s.oneway and s.h or math.min(s.h, 2000))
			if r and (not best or r.t < best.t) then
				best = r
				best.obj = s
				best.prop = false
			end
		end
	end
	for _, s in G.props do
		if s.alive then
			local r = segRect(x, y, x2, y2, s.x - s.w / 2, s.y - s.h, s.w, s.h)
			if r and (not best or r.t < best.t) then
				best = r
				best.obj = s
				best.prop = true
			end
		end
	end
	return best
end

function World.groundBelow(x, y, maxD)
	local best = nil
	for _, s in G.map.plats do
		if s.alive and x >= s.x + 2 and x <= s.x + s.w - 2 and s.y >= y - 4 and s.y - y < maxD and (not best or s.y < best.y) then
			best = s
		end
	end
	for _, s in G.props do
		if s.alive and math.abs(x - s.x) <= s.w / 2 then
			local t = s.y - s.h
			if t >= y - 4 and t - y < maxD and (not best or t < best.y) then
				best = { y = t, x = s.x - s.w / 2, w = s.w }
			end
		end
	end
	return best
end

-- one point of a ragdoll / body against the stage
function World.collidePt(p)
	for _, s in G.map.plats do
		if s.alive and p.x > s.x and p.x < s.x + s.w and p.y > s.y and p.y < s.y + s.h then
			if s.oneway then
				if p.py <= s.y + 3 then
					p.y = s.y
					p.px = lerp(p.px, p.x, 0.35)
				end
			else
				local dl, dr, dt2, db = p.x - s.x, s.x + s.w - p.x, p.y - s.y, s.y + s.h - p.y
				local mn = math.min(dl, dr, dt2, db)
				if mn == dt2 then
					local vy = p.y - p.py
					p.y = s.y
					p.px = math.abs(p.x - p.px) < 1.3 and p.x or lerp(p.px, p.x, 0.5)
					if s.bouncy then
						p.py = p.y + 14
					elseif vy > 0 then
						p.py = p.y + vy * 0.25
					end
				elseif mn == db then
					p.y = s.y + s.h
				elseif mn == dl then
					p.x = s.x
				else
					p.x = s.x + s.w
				end
				if (s.dx or 0) ~= 0 or (s.dy or 0) ~= 0 then
					p.x += s.dx
					p.y += s.dy
				end
			end
		end
	end
	for _, s in G.props do
		if s.alive then
			local L, Tp = s.x - s.w / 2, s.y - s.h
			if p.x > L and p.x < L + s.w and p.y > Tp and p.y < s.y then
				if p.py <= Tp + 4 then
					p.y = Tp
					p.px = lerp(p.px, p.x, 0.35)
				else
					p.x = p.x < s.x and L or L + s.w
				end
			end
		end
	end
end

function World.nearPlats(P)
	local x0, x1, y0, y1 = 1e9, -1e9, 1e9, -1e9
	for _, p in P do
		x0, x1, y0, y1 = math.min(x0, p.x), math.max(x1, p.x), math.min(y0, p.y), math.max(y1, p.y)
	end
	local out = {}
	for _, s in G.map.plats do
		if s.alive and s.x < x1 + 20 and s.x + s.w > x0 - 20 and s.y < y1 + 20 and s.y + math.min(s.h, 2000) > y0 - 20 then
			table.insert(out, s)
		end
	end
	for _, s in G.props do
		if s.alive then
			local L, T = s.x - s.w / 2, s.y - s.h
			if L < x1 + 20 and L + s.w > x0 - 20 and T < y1 + 20 and s.y > y0 - 20 then
				table.insert(out, { x = L, y = T, w = s.w, h = s.h, prop = s, alive = true })
			end
		end
	end
	return out
end

local TS = { 0.3, 0.55, 0.8 }
function World.collideBones(P, bones, near)
	if #near == 0 then
		return
	end
	for _, bn in bones do
		local A, B = P[bn[1] + 1], P[bn[2] + 1]
		for _, t in TS do
			local sx, sy = A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t
			for _, s in near do
				if not (sx <= s.x or sx >= s.x + s.w or sy <= s.y or sy >= s.y + s.h) then
					local dx, dy = 0, 0
					local skip = false
					if s.oneway then
						local py = A.py + (B.py - A.py) * t
						if py > s.y + 4 then
							skip = true
						else
							dy = s.y - sy
						end
					else
						local dl, dr, dt2, db = sx - s.x, s.x + s.w - sx, sy - s.y, s.y + s.h - sy
						local mn = math.min(dl, dr, dt2, db)
						if mn == dt2 then
							dy = -dt2
						elseif mn == db then
							dy = db
						elseif mn == dl then
							dx = -dl
						else
							dx = dr
						end
					end
					if not skip then
						local wa, wb = 1 - t, t
						local k = 1 / (wa * wa + wb * wb)
						A.x += dx * wa * k
						A.y += dy * wa * k
						B.x += dx * wb * k
						B.y += dy * wb * k
						if dy < 0 then
							local corner = not s.prop and (sx - s.x < 12 or s.x + s.w - sx < 12)
							local gr = corner and 0.85 or 0.55
							local slow = math.abs(A.x - A.px) + math.abs(B.x - B.px) < 2
							if slow then
								A.px = A.x
								B.px = B.x
							else
								A.px = lerp(A.px, A.x, gr)
								B.px = lerp(B.px, B.x, gr)
							end
							A.py = lerp(A.py, A.y, gr * 0.6)
							B.py = lerp(B.py, B.y, gr * 0.6)
						end
						break
					end
				end
			end
		end
	end
end

---------------------------------------------------------------- breaking things
function World.breakPlat(s)
	if s.loose then
		if s.falling then
			return
		end
		s.falling = true
		s.fvy = 0
		s.vr = rand(-1.6, 1.6)
		ev("debris", s.x + s.w / 2, s.y + 9, 6, "#a5703d")
		ev("snd", "crate", s.x, s.y)
		for _, o in G.map.plats do
			if o.loose and not o.falling and o ~= s and math.abs(o.y - s.y) < 4 and (math.abs(o.x - (s.x + s.w)) < 3 or math.abs(o.x + o.w - s.x) < 3) then
				o.load = math.max(o.load or 0, 1.3)
			end
		end
		return
	end
	s.alive = false
	s.broken = true
	ev("debris", s.x + s.w / 2, s.y + 8, 22, "#a5703d")
	ev("snd", "crate", s.x, s.y)
	ev("shake", 6)
end

function World.breakProp(p, owner)
	if not p.alive then
		return
	end
	p.alive = false
	if p.kind == "barrel" then
		F.explode(p.x, p.y - p.h / 2, 140, 85, owner, "Barrel")
	else
		ev("debris", p.x, p.y - p.h / 2, 14, "#a8743e")
		ev("snd", "crate", p.x, p.y)
	end
	G.propCheck = true
end
F.breakProp = World.breakProp
F.breakPlat = World.breakPlat

function World.hitObj(obj, isProp, dmg, x, y, vx, vy, owner)
	if G.isClient then
		return
	end
	if isProp then
		World.propWake(obj)
		obj.hp -= dmg
		obj.vx += vx * 0.04
		obj.vy += vy * 0.02 - 60
		obj.vr = (obj.vr or 0) + vx * 0.0015 + rand(-0.5, 0.5)
		if obj.hp <= 0 then
			World.breakProp(obj, owner)
		end
	elseif obj.hp > 0 and obj.alive then
		obj.hp -= dmg
		obj.hitFlash = 0.1
		if obj.hp <= 0 then
			World.breakPlat(obj)
		end
	end
end
F.hitObj = World.hitObj

function World.propWake(p)
	if not p.sleep then
		return
	end
	p.sleep = false
	p.vr = (p.vr ~= 0 and p.vr) or rand(-0.6, 0.6)
	G.propCheck = true
end

-- sleeping (map-built) crates fall once what holds them up is gone
local function propSupportCheck()
	G.propCheck = false
	for _ = 1, 40 do
		local changed = false
		for _, p in G.props do
			if p.alive and p.sleep then
				local held = false
				for _, s in G.map.plats do
					if s.alive and p.x > s.x - p.w / 2 + 2 and p.x < s.x + s.w + p.w / 2 - 2 and math.abs(p.y - s.y) < 4 then
						held = true
						break
					end
				end
				if not held then
					for _, q in G.props do
						if q ~= p and q.alive and math.abs(q.x - p.x) < (q.w + p.w) / 2 - 4 and math.abs((q.y - q.h) - p.y) < 4 then
							held = true
							break
						end
					end
				end
				if not held then
					p.sleep = false
					changed = true
				end
			end
		end
		if not changed then
			break
		end
	end
end

local function propPhysics(p, dt)
	local Q = math.pi / 2
	if not p.grounded then
		p.rot += p.vr * dt
		p.vr *= math.max(0, 1 - 0.4 * dt)
		if math.abs(p.vx) > 120 and math.abs(p.vr) < 1 then
			p.vr += p.vx * 0.01 * dt
		end
		return
	end
	local g = p.ground
	local x0, x1
	if g and g.w then
		if g.isProp then
			x0, x1 = g.x - g.w / 2, g.x + g.w / 2
		else
			x0, x1 = g.x, g.x + g.w
		end
	end
	if x0 and (p.x < x0 - 2 or p.x > x1 + 2) then
		local dir = p.x > x1 and 1 or -1
		p.vx = dir * math.max(math.abs(p.vx), 140)
		p.vr = approach(p.vr, dir * 7, 40 * dt)
		p.rot += p.vr * dt
		p.tipping = 0.25
		return
	end
	if (p.tipping or 0) > 0 then
		p.tipping -= dt
		p.rot += p.vr * dt
	end
	if math.abs(p.vx) > 260 and (p.pushT or 0) <= 0 then
		p.vr = approach(p.vr, p.vx / (p.w * 0.5), 30 * dt)
		p.rot += p.vr * dt
		return
	end
	local tgt = math.floor(p.rot / Q + 0.5) * Q
	p.rot = approach(p.rot, tgt, 7 * dt)
	p.vr *= math.max(0, 1 - 10 * dt)
end

function World.updateProps(dt)
	local m = G.map
	if G.propCheck then
		propSupportCheck()
	end
	for _, p in G.props do
		if p.alive then
			if p.sleep then
				if p.hp < p.hp0 or math.abs(p.vx) > 5 or math.abs(p.vy) > 5 then
					World.propWake(p)
				else
					p.vx, p.vy, p.grounded = 0, 0, true
					continue
				end
			end
			if p.fuse > 0 then
				p.fuse -= dt
				if p.fuse <= 0 then
					World.breakProp(p, nil)
					continue
				end
			end
			p.vy = math.min(p.vy + GRAV * m.grav * dt, 1600)
			p.pushT = (p.pushT or 0) - dt
			if p.grounded and p.pushT <= 0 then
				p.vx = approach(p.vx, 0, 1400 * dt)
			elseif not p.grounded then
				p.vx *= (1 - 0.3 * dt)
			end
			if m.windF ~= 0 then
				p.vx += m.windF * 0.4 * dt
			end
			World.moveBody(p, dt, false)
			propPhysics(p, dt)
			if p.y > m.killY + 200 then
				p.alive = false
			end
			if m.lava and p.y > m.lava.y + 10 then
				if p.kind == "barrel" then
					World.breakProp(p, nil)
				else
					p.alive = false
				end
			end
		end
	end
end

---------------------------------------------------------------- weapon pickups
local nextItemId = 0
function World.makeItem(kind, x, y, def, ammo, o)
	nextItemId += 1
	local it = {
		id = nextItemId,
		kind = kind,
		x = x,
		y = y,
		w = kind == "crate" and 36 or 30,
		h = kind == "crate" and 36 or 18,
		def = def,
		ammo = ammo,
		vx = 0,
		vy = 0,
		rot = 0,
		vr = 0,
		t = 0,
		chute = kind == "crate",
		thrown = false,
		owner = nil,
		dead = false,
		isPlayer = false,
	}
	if o then
		for k, v in o do
			it[k] = v
		end
	end
	return it
end

function World.weaponOn(w)
	local off = G.settings.wOff
	if off and off[w.id] then
		return false
	end
	if G.mode == "cage" then
		return w.cat == "melee"
	end
	return true
end

function World.spawnCrate(topY)
	local pool = {}
	for _, w in Weapons do
		if World.weaponOn(w) then
			table.insert(pool, w)
		end
	end
	if #pool == 0 then
		return
	end
	local m = G.map
	local list = {}
	for _, s in m.plats do
		if s.alive and not s.move and not s.swing and s.w >= 100 and not (m.lava and s.y > m.lava.base - 300) then
			table.insert(list, s)
		end
	end
	if #list == 0 then
		for _, s in m.plats do
			if s.alive then
				table.insert(list, s)
			end
		end
	end
	if #list == 0 then
		return
	end
	local tot = 0
	for _, s in list do
		tot += s.w
	end
	local r, s = rand(0, tot), list[1]
	for _, c in list do
		r -= c.w
		if r <= 0 then
			s = c
			break
		end
	end
	local x, def = rand(s.x + 24, s.x + s.w - 24), Core.pick(pool)
	local top = topY or -80
	-- weapons drop straight in from the sky (no supply crates), with a beam marking where
	table.insert(G.items, World.makeItem("gun", x, top, def, def.ammo, { vr = rand(-6, 6), t = 0.4, chute = false }))
	Core.ev("drop", x, s.y, def.id)
end

function World.updateItems(dt)
	local m = G.map
	for _, it in G.items do
		if it.dead then
			continue
		end
		it.t += dt
		it.vy += GRAV * m.grav * dt * (it.chute and 0.25 or 1)
		if it.chute then
			it.vy = math.min(it.vy, 170)
			it.rot = math.sin(it.t * 2.5) * 0.18
			it.vx = (m.windF or 0) * 0.15 + math.sin(it.t * 1.3) * 20
		else
			it.rot += it.vr * dt
			if it.grounded then
				it.vr *= 0.8
				it.vx = approach(it.vx, 0, 1200 * dt)
				if it.kind == "crate" then
					it.rot = approach(it.rot, 0, dt * 4)
				end
			end
		end
		local prevG = it.grounded
		World.moveBody(it, dt, false)
		if it.grounded and not prevG then
			if it.chute then
				it.chute = false
				ev("dust", it.x, it.y, 8)
				ev("snd", "crate", it.x, it.y)
			end
			if math.abs(it.landV or 0) > 300 and it.kind == "gun" then
				it.vy = -(it.landV or 0) * 0.3
				it.grounded = false
				it.ground = nil
			end
		end
		if it.thrown then
			local sp = hypot(it.vx, it.vy)
			if sp < 450 or it.grounded then
				it.thrown = false
			else
				for _, p in G.players do
					if p.alive and not (p == it.owner and it.t < 0.3) and math.abs(p.x - it.x) < 22 and it.y > p.y - p.h - 8 and it.y < p.y + 4 then
						p:hurt(24, it.vx * 0.45, -300, it.owner, "Thrown " .. it.def.name, { fx = it.x - it.vx * 0.01 })
						it.vx *= -0.3
						it.vy = -300
						it.thrown = false
						ev("snd", "punch", it.x, it.y)
						break
					end
				end
			end
		end
		if it.y > m.killY + 100 or (m.lava and it.y > m.lava.y + 20) then
			it.dead = true
			continue
		end
		if it.kind == "gun" and it.ammo <= 0 and it.def.kind ~= "melee" and it.t > 0.5 and not it.thrown then
			it.fade = (it.fade or 0) + dt
			if it.fade > 1.2 then
				it.dead = true
				continue
			end
		end
		if it.kind == "gun" and (it.thrown or it.t < 0.35 or (it.ammo <= 0 and it.def.kind ~= "melee")) then
			continue
		end
		for _, p in G.players do
			if p.alive and not p.weapon and math.abs(p.x - it.x) < (p.w + it.w) / 2 + 6 and it.y - it.h < p.y and it.y > p.y - p.h - 10 then
				p:give(it.def, it.ammo)
				it.dead = true
				if it.kind == "crate" then
					ev("debris", it.x, it.y - 18, 12, "#b98446")
					ev("spark", it.x, it.y - 18, -math.pi / 2, 1.5, 14, "#ffe27a")
				end
				break
			end
		end
	end
	local keep = {}
	for _, it in G.items do
		if not it.dead then
			table.insert(keep, it)
		end
	end
	G.items = keep
end

---------------------------------------------------------------- hazards
local function hzSafe(p)
	return G.state == "countdown" or p.spawnInv > 0
end
World.hzSafe = hzSafe

local function deadlyPlat(s)
	return s.spiky or (s.heat and s.hot == 2)
end

function World.ballPos(b, t)
	local th = b.amp * math.sin((t / b.period + (b.phase or 0)) * TAU)
	return { th = th, x = b.x + math.sin(th) * b.len, y = b.y + math.cos(th) * b.len }
end

local function updateSwing(s, dt)
	local W, m = s.swing, G.map
	W.w += -GRAV * m.grav / W.len * math.sin(W.th) * dt * 0.5
	for _, p in G.players do
		if p.alive and p.ground == s then
			W.w += (p.vx * 0.0022 + math.sin(W.th) * 0.2) * dt * 4 / W.len * 100
		end
	end
	W.w *= 1 - 0.35 * dt
	W.th = clamp(W.th + W.w * dt, -1, 1)
	local nx, ny = W.ax + math.sin(W.th) * W.len - s.w / 2, W.ay + math.cos(W.th) * W.len
	s.dx, s.dy = nx - s.x, ny - s.y
	s.x, s.y = nx, ny
end

function World.updateMap(dt)
	local m = G.map
	m.t += dt
	if G.state ~= "countdown" then
		m.ht += dt
	end
	local alive = {}
	for _, p in G.players do
		if p.alive then
			table.insert(alive, p)
		end
	end
	for _, s in m.plats do
		if s.swing then
			updateSwing(s, dt)
		end
		if s.move then
			local k = 0.5 - 0.5 * math.cos((m.t / s.move.period + (s.move.phase or 0)) * TAU)
			local nx, ny = s.ox + (s.move.dx or 0) * k, s.oy + (s.move.dy or 0) * k
			s.dx, s.dy = nx - s.x, ny - s.y
			s.x, s.y = nx, ny
		end
		if s.squish then
			s.squish = math.max(0, s.squish - dt * 3)
		end
		if s.hitFlash then
			s.hitFlash -= dt
		end
		if s.crumble and not G.isClient then
			if s.alive then
				if s.crT > 0 then
					s.crT += dt
					if s.crT > 0.8 then
						s.alive = false
						s.respawn = 5
						ev("debris", s.x + s.w / 2, s.y + 8, 18, "#6c7a63")
						ev("snd", "crate", s.x, s.y)
					end
				end
			else
				s.respawn -= dt
				if s.respawn <= 0 then
					local blocked = false
					for _, p in alive do
						if p.x + p.w / 2 > s.x and p.x - p.w / 2 < s.x + s.w and p.y > s.y and p.y - p.h < s.y + s.h then
							blocked = true
						end
					end
					if not blocked then
						s.alive = true
						s.crT = 0
					end
				end
			end
		end
		-- heated pillars and spike spires
		if s.alive and s.heat then
			local H = s.heat
			local ph = ((m.t / H.period) + (H.phase or 0)) % 1
			local live = G.state ~= "countdown" and m.ht > 2
			s.hot = not live and 0 or ph < 0.55 and 0 or ph < 0.72 and 1 or 2
		end
		if s.alive and deadlyPlat(s) then
			for _, p in alive do
				if not hzSafe(p) and p.x + p.w / 2 + 3 > s.x and p.x - p.w / 2 - 3 < s.x + s.w and p.y + 3 > s.y and p.y - p.h - 3 < s.y + s.h then
					local dir = sgn(p.x - (s.x + s.w / 2))
					if dir == 0 then
						dir = 1
					end
					p.spawnInv = 0
					if s.spiky then
						p:hurt(999, dir * 900, -500, nil, "Spike Spire")
					else
						p.burn = 3
						p:hurt(999, dir * 800, -700, nil, "Hot Pillar", { burn = true })
						ev("fire", p.x, p.y - 30)
					end
				end
			end
		end
		-- falling planks
		if s.loose and s.alive and not G.isClient then
			if s.falling then
				s.fvy += GRAV * m.grav * dt
				local d = s.fvy * dt
				s.y += d
				s.dy = d
				s.dx = 0
				s.rot += s.vr * dt
				if s.y > m.killY + 300 then
					s.alive = false
				end
			else
				local n = 0
				for _, p in alive do
					if p.grounded and p.ground == s then
						n += 1
					end
				end
				if G.state == "countdown" then
					n = 0
				end
				s.load = n > 0 and (s.load or 0) + dt * n or math.max(0, (s.load or 0) - dt * 0.25)
				if s.load > 2.8 then
					World.breakPlat(s)
				end
			end
		end
	end
	-- saws
	for _, sw in m.saws do
		local k = 0.5 - 0.5 * math.cos(m.t / sw.period * TAU)
		sw.x, sw.y = lerp(sw.ax, sw.bx, k), lerp(sw.ay, sw.by, k)
		sw.rot += dt * 22
		for _, p in alive do
			local d = math.min(hypot(p.x - sw.x, p.y - 20 - sw.y), hypot(p.x - sw.x, p.y - 50 - sw.y), hypot(p.x - sw.x, p.y - 70 - sw.y))
			if d < sw.r + 10 and not hzSafe(p) then
				local a = math.atan2(p.y - 40 - sw.y, p.x - sw.x)
				ev("spark", p.x, p.y - 40, a, 1, 30, "#ffe9a0")
				p.spawnInv = 0
				p:hurt(999, math.cos(a) * 900, math.sin(a) * 900 - 400, nil, "Saw Blade")
				ev("snd", "saw", p.x, p.y)
			end
		end
		for _, pr in G.props do
			if pr.alive and hypot(pr.x - sw.x, pr.y - 20 - sw.y) < sw.r + 18 then
				World.breakProp(pr, nil)
			end
		end
		for _, r in G.rags do
			for _, q in r.pts do
				local dx, dy = q.x - sw.x, q.y - sw.y
				local d = hypot(dx, dy)
				if d < sw.r and d > 0.01 then
					q.x, q.y = sw.x + dx / d * sw.r, sw.y + dy / d * sw.r
					q.px, q.py = q.x + dy / d * 6, q.y - dx / d * 6 + 2
					r.asleep = false
				end
			end
		end
	end
	-- lava
	if m.lava then
		local L = m.lava
		local ph = m.t / L.period * TAU - math.pi / 2
		local k = math.max(0, math.sin(ph))
		k = k * k * (3 - 2 * k)
		L.y = L.base - (L.base - L.peak) * k
		L.rising = L.base ~= L.peak and math.cos(ph) > 0 and math.sin(ph) > -0.2
		L.k = k
		for _, p in alive do
			if p.y > L.y + 6 and not hzSafe(p) then
				p.spawnInv = 0
				p.burn = 3
				p:hurt(999, 0, -900, nil, "Lava", { burn = true })
				ev("fire", p.x, L.y)
			end
		end
		for _, r in G.rags do
			for _, q in r.pts do
				if q.y > L.y + 4 then
					q.py = q.y - (q.y - q.py) * 0.3 + 0.4
					r.asleep = false
				end
			end
		end
	end
	for _, sp in m.spikes do
		for _, p in alive do
			if p.y > sp.y + 4 and p.x > sp.x and p.x < sp.x + sp.w and not hzSafe(p) then
				p.spawnInv = 0
				p:hurt(999, 0, -400, nil, "Spikes")
			end
		end
	end
	-- lasers
	for _, L in m.lasers do
		local cyc = L.on + L.off
		local tc = (((m.t / cyc) + L.phase) % 1) * cyc
		L.state = tc < L.off - 0.75 and 0 or tc < L.off and 1 or 2
		if G.state == "countdown" then
			L.state = 0
		elseif m.ht < 2.2 then
			L.state = (L.state > 0 and m.ht > 1.45) and 1 or 0
		end
		L.ang = lerp(L.a0, L.a1, 0.5 - 0.5 * math.cos(m.t / L.period * TAU)) * math.pi
		local x2, y2 = L.x + math.cos(L.ang) * 3200, L.y + math.sin(L.ang) * 3200
		local wh = World.rayWalls(L.x, L.y, x2, y2)
		local t = wh and wh.t or 1
		L.ex, L.ey = L.x + (x2 - L.x) * t, L.y + (y2 - L.y) * t
		if L.state == 2 then
			for _, p in alive do
				if not hzSafe(p) and segRect(L.x, L.y, L.ex, L.ey, p.x - p.w / 2, p.y - p.h, p.w, p.h) then
					p.spawnInv = 0
					p.burn = 2
					p:hurt(999, math.cos(L.ang + math.pi / 2) * 400, -400, nil, "Laser")
				end
			end
			if wh and wh.prop then
				World.breakProp(wh.obj, nil)
			end
		end
	end
	-- geysers
	for _, g in m.geysers do
		local ph = ((m.t / g.period) + g.phase) % 1
		local prev = g.state
		local base = m.lava and m.lava.y or m.killY
		g.state = ph < 0.7 and 0 or ph < 0.82 and 1 or 2
		g.h = g.state == 2 and clamp((ph - 0.82) / 0.03, 0, 1) * (1 - clamp((ph - 0.97) / 0.03, 0, 1)) or 0
		g.top = base - 720 * g.h
		if g.state == 2 then
			if prev ~= 2 then
				ev("snd", "boom", g.x, base)
				ev("shake", 6)
			end
			for _, p in alive do
				if p.x + p.w / 2 > g.x and p.x - p.w / 2 < g.x + g.w and p.y > g.top and not hzSafe(p) then
					p.spawnInv = 0
					p.burn = 3
					p:hurt(999, 0, -1100, nil, "Geyser", { burn = true })
				end
			end
		end
	end
	-- wind gusts
	if m.def.wind and not G.isClient then
		local W = m.wind
		W.t -= dt
		if W.state == 0 and W.t <= 0 then
			W.state, W.t, W.dir = 1, 1.3, Core.chance(0.5) and -1 or 1
		elseif W.state == 1 and W.t <= 0 then
			W.state, W.t = 2, 3.2
		elseif W.state == 2 and W.t <= 0 then
			W.state, W.t = 0, rand(4.5, 7.5)
		end
		m.windF = W.state == 2 and W.dir * 1150 or 0
	end
	-- lightning
	if m.def.lightning then
		m.boltT -= dt
		if m.boltT <= 0 and G.state ~= "roundEnd" and not G.isClient then
			m.boltT = rand(2.2, 4.2)
			local tg = (#alive > 0 and Core.chance(0.7)) and Core.pick(alive).x + rand(-90, 90) or rand(100, m.W - 100)
			table.insert(m.strikes, { x = clamp(tg, 40, m.W - 40), warn = 1.15 })
			ev("warn", clamp(tg, 40, m.W - 40))
		end
		local keep = {}
		for _, s in m.strikes do
			s.warn -= dt
			if s.warn <= 0 and not s.done and not G.isClient then
				s.done = true
				local gy = m.killY
				for _, pl in m.plats do
					if pl.alive and s.x > pl.x and s.x < pl.x + pl.w and pl.y < gy and not pl.oneway then
						gy = pl.y
					end
				end
				ev("bolt", s.x, gy)
				for _, p in alive do
					if math.abs(p.x - s.x) < 46 and p.y <= gy + 2 and not hzSafe(p) then
						p.spawnInv = 0
						p.burn = 2
						p:hurt(85, (sgn(p.x - s.x) ~= 0 and sgn(p.x - s.x) or 1) * 700, -700, nil, "Lightning", { explosion = true, fx = s.x })
					end
				end
				for _, pr in G.props do
					if pr.alive and math.abs(pr.x - s.x) < 46 then
						World.breakProp(pr, nil)
					end
				end
			end
			if s.warn > -0.5 then
				table.insert(keep, s)
			end
		end
		m.strikes = keep
	end
	-- crushers
	for _, c in m.crushers do
		local ph = ((m.t / c.period) + c.phase) % 1
		local top, bot = c.top or 300, c.bot or 880
		local y, st
		if ph < 0.55 then
			y, st = top, 0
		elseif ph < 0.76 then
			y, st = top + math.sin(m.t * 60) * 2 + (ph - 0.55) * 60, 1
		elseif ph < 0.79 then
			y, st = lerp(top + 12, bot, (ph - 0.76) / 0.03), 2
		elseif ph < 0.88 then
			y, st = bot, 3
		else
			y, st = lerp(bot, top, (ph - 0.88) / 0.12), 4
		end
		if st == 3 and c.state ~= 3 then
			ev("snd", "crush", c.x + c.w / 2, bot)
			ev("shake", 9)
			ev("dust", c.x + c.w / 2, bot, 16)
		end
		c.y, c.state = y, st
		if st == 2 or st == 3 then
			for _, p in alive do
				if p.x + p.w / 2 > c.x + 4 and p.x - p.w / 2 < c.x + c.w - 4 and p.y - p.h < y and not hzSafe(p) then
					p.spawnInv = 0
					p:hurt(999, sgn(p.x - c.x - c.w / 2) * 300, 300, nil, "Crusher")
				end
			end
			for _, pr in G.props do
				if pr.alive and pr.x > c.x and pr.x < c.x + c.w and pr.y - pr.h < y then
					World.breakProp(pr, nil)
				end
			end
			for _, r in G.rags do
				for _, q in r.pts do
					if q.x > c.x and q.x < c.x + c.w and q.y < y and q.y > y - 120 then
						q.y = y
						r.asleep = false
					end
				end
			end
		end
	end
	-- wrecking balls
	for _, b in m.balls do
		local P = World.ballPos(b, m.t)
		if dt > 0 then
			b.vx, b.vy = (P.x - b.bx) / dt, (P.y - b.by) / dt
		end
		b.bx, b.by, b.th = P.x, P.y, P.th
		b.rot += b.vx * dt / b.r
		local sp = hypot(b.vx, b.vy)
		for _, p in alive do
			local cx, cy = clamp(b.bx, p.x - p.w / 2, p.x + p.w / 2), clamp(b.by, p.y - p.h, p.y)
			if hypot(cx - b.bx, cy - b.by) <= b.r + 6 and (b.cd[p] or 0) <= m.t then
				b.cd[p] = m.t + 0.7
				local dir = sgn(b.vx) ~= 0 and sgn(b.vx) or (sgn(p.x - b.bx) ~= 0 and sgn(p.x - b.bx) or 1)
				if hzSafe(p) then
					p.vx = (sgn(p.x - b.bx) ~= 0 and sgn(p.x - b.bx) or 1) * 420
					p.vy = -300
				else
					p.spawnInv = 0
					p:hurt(sp > 350 and 65 or 25, dir * math.max(800, sp * 1.5), -450 - sp * 0.25, nil, "Wrecking Ball")
					ev("snd", "crush", cx, cy)
					ev("shake", 12)
				end
			end
		end
		for _, r in G.rags do
			for _, q in r.pts do
				local dx, dy = q.x - b.bx, q.y - b.by
				local d = hypot(dx, dy)
				if d < b.r + 4 and d > 0.01 then
					local k = (b.r + 4 - d) / d
					q.x += dx * k
					q.y += dy * k
					q.px, q.py = q.x - b.vx * dt * 1.3, q.y - b.vy * dt * 1.3 + 1
					r.asleep = false
				end
			end
		end
	end
end

-- is a spawn point (feet at x,y) unsafe?
function World.spawnBad(x, y)
	local m = G.map
	if not World.solidAt(x, y + 6, true) or World.solidAt(x, y - 6, true) then
		return "no ground"
	end
	if World.solidAt(x, y - 40, false) then
		return "in wall"
	end
	if y > m.killY - 40 then
		return "kill zone"
	end
	if m.lava and y > m.lava.base - 80 then
		return "lava"
	end
	for _, s in m.plats do
		if s.alive and s.loose and x > s.x - 20 and x < s.x + s.w + 20 and math.abs(y - s.y) < 4 then
			return "breakable floor"
		end
		if s.alive and (s.spiky or s.heat) and x > s.x - 60 and x < s.x + s.w + 60 and y > s.y - 100 and y < s.y + s.h + 40 then
			return "deadly pillar"
		end
	end
	for _, sw in m.saws do
		for k = 0, 1, 0.1 do
			if hypot(x - lerp(sw.ax, sw.bx, k), y - 40 - lerp(sw.ay, sw.by, k)) < sw.r + 70 then
				return "saw"
			end
		end
	end
	for _, c in m.crushers do
		if x + 50 > c.x and x - 50 < c.x + c.w then
			return "crusher"
		end
	end
	for _, g in m.geysers do
		if x + 50 > g.x and x - 50 < g.x + g.w then
			return "geyser"
		end
	end
	for _, sp in m.spikes do
		if x + 40 > sp.x and x - 40 < sp.x + sp.w and math.abs(y - sp.y) < 60 then
			return "spikes"
		end
	end
	return nil
end

function World.safeSpawn(x, y, taken)
	local function far(qx, qy)
		for _, t in taken do
			if math.abs(t[1] - qx) <= 110 and math.abs(t[2] - qy) <= 90 then
				return false
			end
		end
		return true
	end
	for d = 0, 600, 30 do
		for _, s in (d == 0 and { 1 } or { 1, -1 }) do
			local nx = x + d * s
			if nx >= 40 and nx <= G.map.W - 40 and not World.spawnBad(nx, y) and far(nx, y) then
				return { nx, y }
			end
		end
	end
	return nil
end

function World.dangerAt(x, y)
	local m = G.map
	if m.lava and y > m.lava.y - 30 then
		return true
	end
	for _, sw in m.saws do
		if hypot(x - sw.x, y - 40 - sw.y) < sw.r + 70 then
			return true
		end
	end
	for _, c in m.crushers do
		if x > c.x - 25 and x < c.x + c.w + 25 and c.state >= 1 and c.state <= 3 then
			return true
		end
	end
	for _, s in m.strikes do
		if not s.done and math.abs(x - s.x) < 70 then
			return true
		end
	end
	for _, s in m.plats do
		if (s.spiky or (s.heat and (s.hot or 0) >= 1)) and s.alive and x > s.x - 45 and x < s.x + s.w + 45 and y > s.y - 20 and y - 90 < s.y + s.h then
			return true
		end
	end
	for _, b in m.balls do
		for _, dt in { 0, 0.25, 0.5 } do
			local P = World.ballPos(b, m.t + dt)
			if hypot(x - P.x, y - 40 - P.y) < b.r + 70 then
				return true
			end
		end
	end
	return false
end

return World

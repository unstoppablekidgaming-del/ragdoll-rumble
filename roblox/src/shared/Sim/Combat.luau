--!nocheck
-- Projectiles, hitscan shots, beams, tesla chains and explosions.
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)

local G, F, ev = Core.G, Core.F, Core.ev
local GRAV, TAU = Core.GRAV, Core.TAU
local rand, clamp, sgn, hypot, angDiff, segRect, segCircle = Core.rand, Core.clamp, Core.sgn, Core.hypot, Core.angDiff, Core.segRect, Core.segCircle
local PI = math.pi

local Combat = {}
local ENERGY = {
	pulse = true,
	rail = true,
	laser = true,
	burst = true,
	tesla = true,
	nova = true,
	sunburst = true,
	blackhole = true,
	bouncer = true,
	blade = true,
	orb = true,
}
Combat.ENERGY = ENERGY
local RADIUS =
	{ orb = 9, bullet = 1, grenade = 7, nade = 7, ball = 8, rocket = 6, seeker = 6, hole = 14, ice = 6, mine = 8, flame = 10, fireball = 7, sunball = 16 }
-- projectile kinds sent to clients
Combat.PTYPE = { "bullet", "grenade", "nade", "ball", "rocket", "seeker", "hole", "ice", "mine", "flame", "fireball", "sunball", "orb", "thrown" }
local PCODE = {}
for i, n in Combat.PTYPE do
	PCODE[n] = i
end
Combat.PCODE = PCODE

local nextId = 0
function Combat.spawnProj(owner, x, y, ang, w)
	local sp = w.speed * ((w.pellets or 1) > 1 and rand(0.82, 1.12) or 1)
	nextId = (nextId + 1) % 60000
	local p = {
		id = nextId,
		x = x,
		y = y,
		vx = math.cos(ang) * sp,
		vy = math.sin(ang) * sp,
		w = w,
		owner = owner,
		t = 0,
		life = w.life * ((w.pellets or 1) > 1 and rand(0.75, 1.2) or 1),
		bounces = w.bounce or 0,
		type = w.proj or "bullet",
		dmg = w.dmg,
		pierce = w.pierce or 0,
		hit = {},
		active = false,
		stuck = false,
		armed = false,
		dead = false,
	}
	p.r = RADIUS[p.type] or 2
	if w.kind == "flame" then
		p.type = "flame"
		p.r = 10
	end
	if w.kind == "throw" and not RADIUS[p.type] then
		p.type = "grenade"
	end
	if p.type == "grenade" or p.type == "nade" or p.type == "mine" then
		p.fuse = w.fuse or 99
	end
	p.code = PCODE[p.type] or 1
	table.insert(G.projs, p)
	return p
end

function Combat.fireFlame(o)
	local mx, my = o:muzzle()
	local w = o.weapon
	for _ = 1, 2 do
		local a, s = o.aim + rand(-0.13, 0.13), w.speed * rand(0.8, 1.15)
		local fw = setmetatable({ proj = "flame", life = rand(0.45, 0.62), speed = s, pellets = 1 }, { __index = w })
		local p = Combat.spawnProj(o, mx, my, a, fw)
		p.vx = math.cos(a) * s + o.vx * 0.5
		p.vy = math.sin(a) * s + o.vy * 0.3
	end
	ev("snd", "flame", mx, my)
end

function Combat.reflectProj(q, by)
	local sp, a = hypot(q.vx, q.vy) * 1.15, by.aim + rand(-0.06, 0.06)
	q.vx, q.vy = math.cos(a) * sp, math.sin(a) * sp
	q.owner = by
	q.hit = {}
	q.t = math.min(q.t, 0.05)
	q.reflected = true
	ev("parry", q.x, q.y, by.face)
	ev("hitstop", 0.05)
	if by.blocking then
		ev("pop", by.x, by.y - 100, "PARRY!", "#ffffff")
	end
end

local function projEnd(b, x, y)
	if b.dead then
		return
	end
	b.dead = true
	local w = b.w
	if (w.explode or 0) > 0 then
		Combat.explode(x, y, w.explode, w.expDmg, b.owner, w.name, w.noSelf and not b.reflected)
	elseif b.type == "hole" then
		Combat.explode(x, y, 110, 50, b.owner, w.name)
	end
end

local function activateHole(b)
	if b.active then
		return
	end
	b.active = true
	b.actT = b.t
	b.vx, b.vy = 0, 0
	b.life = b.t + 4
	ev("snd", "hole", b.x, b.y)
	ev("ring", b.x, b.y, 120, "#b56bff")
end

-- the vortex pull. The client runs this on its own fighter too, so the pull is predicted and the
-- server never has to snap anyone (it used to bump kb every tick, which made screens teleport).
function Combat.holeForce(p, bx, by, k, dt)
	local R = 470
	local dx, dy = bx - p.x, by - (p.y - 40)
	local d = math.max(1, hypot(dx, dy))
	if d >= R then
		return nil
	end
	local f = (1 - d / R) * 3600 * k
	p.vx += dx / d * f * dt
	p.vy += dy / d * f * dt - GRAV * G.map.grav * dt * 0.6 * (1 - d / R)
	p.grounded = false
	return d
end

local function holePull(b, dt)
	local R = 470
	local k = clamp((b.t - b.actT) / 0.3, 0, 1)
	for _, p in G.players do
		if p.alive then
			local d = Combat.holeForce(p, b.x, b.y, k, dt)
			if d then
				if d < 42 then
					p:hurt(95 * dt, 0, 0, b.owner, b.w.name, { fx = b.x, noBlood = math.random() < 0.7 })
				end
			end
		end
	end
	for _, pr in G.props do
		if pr.alive then
			local dx, dy = b.x - pr.x, b.y - (pr.y - 20)
			local d = math.max(1, hypot(dx, dy))
			if d < R then
				World.propWake(pr)
				local f = (1 - d / R) * 2600
				pr.vx += dx / d * f * dt
				pr.vy += dy / d * f * dt - 1500 * dt
				if d < 30 then
					World.breakProp(pr, b.owner)
				end
			end
		end
	end
	for _, it in G.items do
		local dx, dy = b.x - it.x, b.y - it.y
		local d = math.max(1, hypot(dx, dy))
		if d < R then
			local f = (1 - d / R) * 2600
			it.vx += dx / d * f * dt
			it.vy += dy / d * f * dt - 1500 * dt
			it.chute = false
		end
	end
end

local function projHitPlayer(b, p)
	local w = b.w
	local sp = math.max(1, hypot(b.vx, b.vy))
	local ux, uy = b.vx / sp, b.vy / sp
	local o = { bullet = true, fx = b.x - ux * 30, hx = b.x, hy = b.y, tracer = w.tracer }
	if b.path then
		local path = table.clone(b.path)
		table.insert(path, { b.x, b.y })
		o.path = path
	end
	local ty = b.type
	if ty == "fireball" then
		p.burn = math.max(p.burn, 2)
		o.burn = true
		p:hurt(b.dmg, ux * w.kb, uy * w.kb - 120, b.owner, w.name, o)
		projEnd(b, b.x, b.y)
		return
	elseif ty == "sunball" then
		projEnd(b, b.x, b.y)
		return
	elseif ty == "rocket" or ty == "seeker" or ty == "grenade" then
		p:hurt(b.dmg, ux * 200, uy * 200, b.owner, w.name, o)
		projEnd(b, b.x, b.y)
		return
	elseif ty == "nade" then
		b.vx *= -0.4
		b.vy = -math.abs(b.vy) * 0.4
		b.hit[p] = G.t + 0.2
		return
	elseif ty == "mine" then
		b.vx *= -0.3
		b.hit[p] = G.t + 99
		return
	elseif ty == "hole" then
		activateHole(b)
		return
	elseif ty == "flame" then
		b.hit[p] = G.t + 99
		if not (p.blocking and sgn(b.x - p.x) == p.face) then
			p.burn = math.max(p.burn, 2.6)
			p.lastHit = b.owner
			p.lastHitT = G.t
			p.lastW = w.name
			o.burn = true
			p:hurt(w.dmg, ux * 60, -20, b.owner, w.name, o)
		end
		return
	elseif ty == "ice" then
		p:hurt(b.dmg, ux * w.kb, uy * w.kb - 80, b.owner, w.name, o)
		if not p.blocking and p.alive then
			p.frozen = w.freeze or 2
			p.vx *= 0.3
			ev("snd", "freeze", p.x, p.y)
		end
		ev("debris", b.x, b.y, 10, "#bff4ff")
		b.dead = true
		return
	end
	p:hurt(b.dmg, ux * w.kb, uy * w.kb * 0.7 - w.kb * 0.18, b.owner, w.name, o)
	if ENERGY[w.id] then
		ev("spark", b.x, b.y, math.atan2(uy, ux), 0.5, 4, "#ffffff")
	end
	if b.pierce > 0 then
		b.pierce -= 1
		b.hit[p] = G.t + 99
	else
		b.dead = true
	end
end

local function projHitWall(b, h)
	local w, obj, ty = b.w, h.obj, b.type
	if ty == "mine" then
		if h.ny < -0.5 then
			b.stuck = true
			b.stuckT = b.t
			b.vx, b.vy = 0, 0
			b.ground = obj
			ev("snd", "tick", b.x, b.y)
		else
			b.vx = -b.vx * 0.3
			b.vy *= 0.3
		end
		return
	end
	if ty == "hole" then
		activateHole(b)
		return
	end
	if ty == "flame" then
		b.dead = true
		return
	end
	if ty == "rocket" or ty == "seeker" or ty == "fireball" or ty == "sunball" or (ty == "grenade" and b.bounces <= 0) then
		projEnd(b, b.x, b.y)
		return
	end
	if ty == "grenade" or ty == "nade" or ty == "ball" then
		local d = b.vx * h.nx + b.vy * h.ny
		b.vx -= 2 * d * h.nx
		b.vy -= 2 * d * h.ny
		local damp = ty == "ball" and 0.92 or 0.55
		b.vx *= damp
		b.vy *= damp
		b.bounces -= 1
		if ty == "ball" then
			ev("spark", b.x, b.y, math.atan2(h.ny, h.nx), 1, 3, "#7dff9a")
			if b.bounces < 0 then
				b.dead = true
			end
		end
		if math.abs(d) > 120 then
			ev("snd", "tick", b.x, b.y)
		end
		if h.prop then
			World.hitObj(obj, true, b.dmg * 0.5, b.x, b.y, b.vx, b.vy, b.owner)
		end
		return
	end
	if ty == "ice" then
		ev("debris", b.x, b.y, 8, "#bff4ff")
		ev("snd", "shatter", b.x, b.y)
	else
		ev("impactWall", b.x, b.y, math.atan2(h.ny, h.nx), h.prop and 1 or 0)
	end
	World.hitObj(obj, h.prop, b.dmg, b.x, b.y, b.vx, b.vy, b.owner)
	b.dead = true
end

local function projHitBoss(b, B)
	local w, ty = b.w, b.type
	if (w.explode or 0) > 0 or ty == "rocket" or ty == "seeker" or ty == "grenade" or ty == "fireball" or ty == "sunball" then
		if F.hurtBoss then
			F.hurtBoss(b.dmg * 0.5, b.owner)
		end
		projEnd(b, b.x, b.y)
		return
	end
	if ty == "hole" then
		activateHole(b)
		return
	end
	if ty == "nade" or ty == "mine" then
		b.vx *= -0.4
		b.vy = -math.abs(b.vy) * 0.4
		b.hit[B] = G.t + 0.3
		return
	end
	if F.hurtBoss then
		F.hurtBoss(ty == "ice" and b.dmg * 2 or b.dmg, b.owner)
	end
	if ty == "flame" then
		b.dead = true
		return
	end
	ev("spark", b.x, b.y, math.atan2(b.y - B.y, b.x - B.x), 0.8, 5, "#ffd0dc")
	if ty == "ball" and b.bounces > 0 then
		local nx, ny = (b.x - B.x) / B.r, (b.y - B.y) / B.r
		local d = b.vx * nx + b.vy * ny
		b.vx -= 2 * d * nx
		b.vy -= 2 * d * ny
		b.bounces -= 1
		b.x, b.y = B.x + nx * (B.r + 10), B.y + ny * (B.r + 10)
		return
	end
	if b.pierce > 0 then
		b.pierce -= 1
		b.hit[B] = G.t + 99
		return
	end
	b.dead = true
end

function Combat.updateProjs(dt)
	local m = G.map
	for _, b in G.projs do
		if b.dead then
			continue
		end
		b.t += dt
		-- where it has been, for the kill cam (server only, never sent in snapshots)
		if not G.isClient then
			local h = b.path
			if not h then
				h = { { b.x, b.y } }
				b.path, b.pathT = h, 0
			end
			if b.t - b.pathT >= 0.016 then
				b.pathT = b.t
				table.insert(h, { b.x, b.y })
				if #h > 90 then
					table.remove(h, 1)
				end
			end
		end
		if b.t > b.life and not (b.type == "mine" and b.stuck) then
			if b.type == "flame" then
				b.dead = true
			else
				projEnd(b, b.x, b.y)
				b.dead = true
			end
			continue
		end
		if b.fuse and b.type ~= "mine" then
			b.fuse -= dt
			if b.fuse <= 0 then
				projEnd(b, b.x, b.y)
				continue
			end
		end
		local gS = m.grav
		local ty = b.type
		if (b.w.grav or 0) ~= 0 and (ty == "bullet" or ty == "rocket") then
			b.vy += GRAV * gS * b.w.grav * dt
		end
		local skip = false
		if ty == "rocket" then
			local sp = math.max(1, hypot(b.vx, b.vy))
			local ns = math.min(b.w.maxSpd or 2000, sp + (b.w.accel or 0) * dt)
			b.vx *= ns / sp
			b.vy *= ns / sp
		elseif ty == "seeker" then
			local best, bd = nil, 1e9
			if b.t > 0.15 then
				for _, p in G.players do
					if p.alive and p ~= b.owner then
						local d = hypot(p.x - b.x, p.y - 40 - b.y)
						if d < bd then
							bd, best = d, p
						end
					end
				end
			end
			local sp = math.min(1100, hypot(b.vx, b.vy) + 400 * dt)
			local a = math.atan2(b.vy, b.vx)
			if best then
				local hm = (b.w.homing or 4) * dt
				a += clamp(angDiff(a, math.atan2(best.y - 40 - b.y, best.x - b.x)), -hm, hm)
			end
			b.vx, b.vy = math.cos(a) * sp, math.sin(a) * sp
		elseif ty == "grenade" or ty == "nade" or ty == "ball" then
			b.vy += GRAV * gS * (b.w.grav ~= 0 and b.w.grav or 1) * dt
		elseif ty == "mine" then
			if not b.stuck then
				b.vy += GRAV * gS * dt
			else
				if b.t - b.stuckT > 0.8 then
					b.armed = true
				end
				if b.armed then
					for _, p in G.players do
						if p.alive and hypot(p.x - b.x, p.y - 20 - b.y) < 55 then
							projEnd(b, b.x, b.y - 6)
							break
						end
					end
				end
				if b.ground and b.ground.dx then
					b.x += b.ground.dx or 0
					b.y += b.ground.dy or 0
					if not b.ground.alive then
						b.stuck = false
						b.ground = nil
					end
				end
				skip = true
			end
		elseif ty == "flame" then
			b.vx *= 0.1 ^ dt
			b.vy *= 0.1 ^ dt
			b.vy -= 380 * dt
			b.r = 10 + b.t * 40
		elseif ty == "hole" then
			if not b.active then
				b.vx *= 0.25 ^ dt
				b.vy *= 0.25 ^ dt
				if b.t > 0.9 then
					activateHole(b)
				end
			else
				holePull(b, dt)
				if b.t - b.actT > 3 then
					projEnd(b, b.x, b.y)
				end
				skip = true
			end
		end
		if skip or b.dead then
			continue
		end
		local nx, ny = b.x + b.vx * dt, b.y + b.vy * dt
		local hp, tp = nil, 2
		for _, p in G.players do
			if not p.alive or (b.hit[p] and b.hit[p] > G.t) then
				continue
			end
			if p == b.owner and not (b.t > 0.3 and (ty == "grenade" or ty == "ball" or ty == "nade" or b.reflected)) then
				continue
			end
			local r = segRect(b.x, b.y, nx, ny, p.x - p.w / 2 - b.r * 0.5 - 3, p.y - p.h - b.r * 0.5 - 3, p.w + b.r + 6, p.h + b.r * 0.5 + 3)
			if r and r.t < tp then
				tp, hp = r.t, p
			end
		end
		local BB = G.boss
		local bT = nil
		if BB and BB.alive and not b.bossOrb and not (b.hit[BB] and b.hit[BB] > G.t) then
			bT = segCircle(b.x, b.y, nx, ny, BB.x, BB.y, BB.r + b.r)
			if bT and bT > 1 then
				bT = nil
			end
		end
		local hw = nil
		for _, s in m.plats do
			if s.alive and not (s.oneway and (ty == "flame" or b.vy < 0 or b.y > s.y + 2) and ty ~= "bullet") then
				local rr = ty == "bullet" and 0 or b.r * 0.6
				local r = segRect(b.x, b.y, nx, ny, s.x - rr, s.y - rr, s.w + rr * 2, math.min(s.h, 2000) + rr * 2)
				if r and (not hw or r.t < hw.t) then
					hw = r
					hw.obj = s
					hw.prop = false
				end
			end
		end
		for _, s in G.props do
			if s.alive then
				local r = segRect(b.x, b.y, nx, ny, s.x - s.w / 2, s.y - s.h, s.w, s.h)
				if r and (not hw or r.t < hw.t) then
					hw = r
					hw.obj = s
					hw.prop = true
				end
			end
		end
		if bT and (not hp or bT < tp) and (not hw or bT <= hw.t) then
			b.x, b.y = b.x + (nx - b.x) * bT, b.y + (ny - b.y) * bT
			projHitBoss(b, BB)
		elseif hp and (not hw or tp <= hw.t) then
			local ix, iy = b.x + (nx - b.x) * tp, b.y + (ny - b.y) * tp
			b.x, b.y = ix, iy
			if hp:reflects() and ty ~= "flame" and hp ~= b.owner then
				Combat.reflectProj(b, hp)
			else
				projHitPlayer(b, hp)
			end
		elseif hw then
			b.x = b.x + (nx - b.x) * hw.t + hw.nx * 0.5
			b.y = b.y + (ny - b.y) * hw.t + hw.ny * 0.5
			projHitWall(b, hw)
		else
			b.x, b.y = nx, ny
		end
		if b.x < -800 or b.x > m.W + 800 or b.y > m.killY + 300 or b.y < -2500 then
			b.dead = true
		end
	end
	local keep = {}
	for _, b in G.projs do
		if not b.dead then
			table.insert(keep, b)
		end
	end
	G.projs = keep
end

function Combat.hitscan(owner, x, y, ang, w, depth)
	local R = 3600
	local x2, y2 = x + math.cos(ang) * R, y + math.sin(ang) * R
	local tW, wh = 1, nil
	if not w.wallPierce then
		wh = World.rayWalls(x, y, x2, y2)
		if wh then
			tW = wh.t
		end
	end
	local hits = {}
	for _, p in G.players do
		if p.alive and p ~= owner then
			local r = segRect(x, y, x2, y2, p.x - p.w / 2 - 4, p.y - p.h - 4, p.w + 8, p.h + 4)
			if r and r.t < tW then
				table.insert(hits, { p = p, t = r.t })
			end
		end
	end
	if G.boss and G.boss.alive and owner ~= G.boss then
		local bt = segCircle(x, y, x2, y2, G.boss.x, G.boss.y, G.boss.r)
		if bt and bt < tW then
			table.insert(hits, { boss = true, t = bt })
		end
	end
	table.sort(hits, function(a, c)
		return a.t < c.t
	end)
	local n, endT = (w.pierce or 0) + 1, tW
	for _, h in hits do
		if n <= 0 then
			break
		end
		local hx, hy = x + (x2 - x) * h.t, y + (y2 - y) * h.t
		if h.boss then
			if F.hurtBoss then
				F.hurtBoss(w.dmg, owner)
			end
			ev("spark", hx, hy, ang + math.pi, 0.8, 5, "#ffd0dc")
			n -= 1
			if n <= 0 then
				endT = h.t
			end
			continue
		end
		if h.p:reflects() and depth < 2 then
			endT = h.t
			ev("parry", hx, hy, h.p.face)
			ev("pop", h.p.x, h.p.y - 100, "PARRY!", "#ffffff")
			Combat.hitscan(h.p, hx - math.cos(ang) * 10, hy - math.sin(ang) * 10, h.p.aim, w, depth + 1)
			n = 0
			break
		end
		h.p:hurt(
			w.dmg,
			math.cos(ang) * w.kb,
			math.sin(ang) * w.kb * 0.6 - w.kb * 0.2,
			owner,
			w.name,
			{ bullet = true, fx = x, hx = hx, hy = hy, path = { { x, y }, { hx, hy } }, tracer = w.tracer }
		)
		n -= 1
		if n <= 0 then
			endT = h.t
		end
	end
	local ex, ey = x + (x2 - x) * endT, y + (y2 - y) * endT
	ev("tracer", x, y, ex, ey, w.tracer or "#ffd96a", w.id == "rail" and 10 or 5, ENERGY[w.id] and 1 or 0)
	if wh and endT == tW and not w.wallPierce then
		ev("impactWall", ex, ey, math.atan2(wh.ny, wh.nx), wh.prop and 1 or 0)
		World.hitObj(wh.obj, wh.prop and true or false, w.dmg, ex, ey, math.cos(ang) * 1200, math.sin(ang) * 1200, owner)
	end
end

function Combat.fireBeam(o, dt)
	local w = o.weapon
	local x, y = o:muzzle()
	local ang = o.aim
	local segs = {}
	for i = 0, w.reflect or 0 do
		local R = 3000
		local x2, y2 = x + math.cos(ang) * R, y + math.sin(ang) * R
		local wh = World.rayWalls(x, y, x2, y2)
		local t, hp = wh and wh.t or 1, nil
		for _, p in G.players do
			if p.alive and not (p == o and i == 0) then
				local r = segRect(x, y, x2, y2, p.x - p.w / 2 - 3, p.y - p.h - 3, p.w + 6, p.h + 3)
				if r and r.t < t then
					t, hp = r.t, p
				end
			end
		end
		local bHit = false
		if G.boss and G.boss.alive then
			local bt = segCircle(x, y, x2, y2, G.boss.x, G.boss.y, G.boss.r)
			if bt and bt < t then
				t, hp, bHit = bt, nil, true
			end
		end
		local ex, ey = x + (x2 - x) * t, y + (y2 - y) * t
		table.insert(segs, { x, y, ex, ey })
		if bHit then
			if not G.isClient and F.hurtBoss then
				F.hurtBoss(w.dps * dt, o)
			end
			break
		end
		if hp then
			if not G.isClient then
				hp:hurt(
					w.dps * dt,
					math.cos(ang) * w.kb * dt * 6,
					math.sin(ang) * w.kb * dt * 4 - 400 * dt,
					o,
					w.name,
					{ bullet = true, fx = x, hx = ex, hy = ey, noBlood = math.random() < 0.6 }
				)
			end
			break
		end
		if not wh then
			break
		end
		if wh.obj and (wh.prop or (wh.obj.hp or 0) > 0) then
			World.hitObj(wh.obj, wh.prop and true or false, 40 * dt, ex, ey, 0, 0, o)
		end
		if wh.nx ~= 0 then
			ang = PI - ang
		else
			ang = -ang
		end
		x, y = ex + wh.nx * 1.5, ey + wh.ny * 1.5
	end
	o.beamSegs = segs
end

function Combat.fireTesla(o, x, y, aim)
	local w = o.weapon
	local hitSet, cx, cy, dmg, found = {}, x, y, w.dmg, false
	local pts = { x, y }
	for jump = 0, 3 do
		local best, bd = nil, jump == 0 and w.range or 300
		for _, p in G.players do
			if p.alive and p ~= o and not hitSet[p] then
				local tx, ty = p.x, p.y - 42
				local d = hypot(tx - cx, ty - cy)
				if d <= bd and not (jump == 0 and math.abs(angDiff(aim, math.atan2(ty - cy, tx - cx))) > 0.85) and not World.rayWalls(cx, cy, tx, ty, true) then
					best, bd = p, d
				end
			end
		end
		if not best then
			break
		end
		found = true
		hitSet[best] = true
		local tx, ty = best.x, best.y - 42
		table.insert(pts, tx)
		table.insert(pts, ty)
		local s = sgn(tx - cx)
		best:hurt(dmg, (s ~= 0 and s or 1) * w.kb, -260, o, w.name, { bullet = true, fx = cx, hx = tx, hy = ty })
		best.stun = math.max(best.stun, 0.25)
		cx, cy = tx, ty
		dmg *= 0.7
	end
	if not found then
		local l = rand(200, 320)
		local wh = World.rayWalls(x, y, x + math.cos(aim) * l, y + math.sin(aim) * l)
		local t = wh and wh.t or 1
		table.insert(pts, x + math.cos(aim) * l * t)
		table.insert(pts, y + math.sin(aim) * l * t)
	end
	ev("zap", table.unpack(pts))
end

function Combat.explode(x, y, R, dmg, owner, wname, noSelf)
	for _, p in G.players do
		if p.alive and not (noSelf and p == owner) then
			local dx, dy = p.x - x, p.y - 40 - y
			local d = hypot(dx, dy)
			if d < R * 1.15 then
				local f = 1 - d / (R * 1.15)
				local ux, uy = d > 0 and dx / d or 0, d > 0 and dy / d or -1
				p:hurt(dmg * (0.35 + 0.65 * f), ux * 1500 * f, uy * 1300 * f - 520 * f, owner, wname, { explosion = true, fx = x })
			end
		end
	end
	local BB = G.boss
	if BB and BB.alive and owner ~= BB then
		local d = hypot(BB.x - x, BB.y - y) - BB.r
		if d < R then
			if F.hurtBoss then
				F.hurtBoss(dmg * (0.4 + 0.6 * (1 - math.max(0, d) / R)), owner)
			end
		end
	end
	for _, pr in G.props do
		if pr.alive then
			local dx, dy = pr.x - x, pr.y - pr.h / 2 - y
			local d = hypot(dx, dy)
			if d < R * 1.3 then
				local f = 1 - d / (R * 1.3)
				World.propWake(pr)
				pr.vx += dx / math.max(d, 1) * 1100 * f
				pr.vy -= 600 * f
				pr.vr = (pr.vr or 0) + (sgn(dx) ~= 0 and sgn(dx) or 1) * rand(4, 12) * f
				pr.hp -= 60 * f
				if pr.hp <= 0 then
					if pr.kind == "barrel" then
						if pr.fuse <= 0 then
							pr.fuse = 0.12
						end
					else
						World.breakProp(pr, owner)
					end
				end
			end
		end
	end
	for _, it in G.items do
		local dx, dy = it.x - x, it.y - y
		local d = hypot(dx, dy)
		if d < R * 1.4 then
			local f = 1 - d / (R * 1.4)
			it.vx += dx / math.max(d, 1) * 1100 * f
			it.vy -= 700 * f
			it.vr += rand(-20, 20)
		end
	end
	for _, s in G.map.plats do
		if s.hp > 0 and s.alive then
			local cx, cy = clamp(x, s.x, s.x + s.w), clamp(y, s.y, s.y + s.h)
			if hypot(cx - x, cy - y) < R then
				World.breakPlat(s)
			end
		end
	end
	ev("boom", x, y, R)
end

F.spawnProj = Combat.spawnProj
F.fireFlame = Combat.fireFlame
F.reflectProj = Combat.reflectProj
F.hitscan = Combat.hitscan
F.fireBeam = Combat.fireBeam
F.fireTesla = Combat.fireTesla
F.explode = Combat.explode

return Combat

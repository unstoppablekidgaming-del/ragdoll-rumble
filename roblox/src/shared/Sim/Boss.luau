--!nocheck
-- BOSS FIGHT: THE WARDEN. Co-op mode: every fighter against one flying boss with four attack phases.
-- Ported from the web version (makeBoss / hurtBoss / updateBoss). Server-authoritative; clients draw it from snapshots.
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)

local G, F, ev = Core.G, Core.F, Core.ev
local TAU = Core.TAU
local rand, clamp, lerp, hypot, pick, segRect, segCircle = Core.rand, Core.clamp, Core.lerp, Core.hypot, Core.pick, Core.segRect, Core.segCircle

local Boss = {}

Boss.PHASES = { { "VOLLEY", "#ff3d6a" }, { "SWEEP", "#ffb020" }, { "BARRAGE", "#3ad0ff" }, { "HUNT", "#b56bff" } }
Boss.ORB = {
	id = "warden",
	name = "Warden",
	cat = "boss",
	kind = "gun",
	proj = "orb",
	dmg = 16,
	kb = 320,
	speed = 520,
	life = 7,
	size = 5,
	pierce = 0,
	bounce = 0,
	explode = 0,
	grav = 0,
}

function Boss.make(level)
	local np = math.max(1, #G.players)
	local hp = (700 + 420 * np) * 1.3 ^ (level - 1)
	return {
		isBoss = true,
		alive = true,
		x = G.map.W / 2,
		y = -250,
		vx = 0,
		vy = 0,
		r = 50,
		w = 100,
		h = 100,
		hp = hp,
		maxhp = hp,
		level = level,
		phase = 0, -- 0 = intro, 1..4 = phases
		phaseT = 1.2,
		atkT = 0,
		name = "THE WARDEN",
		colorHex = "#ff3d6a",
		stats = { kills = 0, deaths = 0, dmg = 0, shots = 0, wins = 0 },
		hitT = 0,
		rot = 0,
		beams = {},
		dash = nil,
		contact = {},
		speedMul = 1 + 0.14 * (level - 1),
		tgt = nil,
		dying = 0,
		gone = false,
		core = "#ff3d6a",
		idx = 9,
		boomT = 0,
	}
end

-- something hit the boss (damage from any player weapon, punch, explosion)
function Boss.hurt(dmg, src)
	local b = G.boss
	if G.isClient or not b or not b.alive or G.state == "countdown" or not (dmg and dmg > 0) then
		return
	end
	b.hp -= dmg
	b.hitT = 0.08
	if src and src.stats and src ~= b then
		src.stats.dmg += dmg
	end
	if math.random() < 0.35 then
		ev("spark", b.x + rand(-30, 30), b.y + rand(-30, 30), rand(0, TAU), 1, 4, "#ffd0dc")
	end
	if b.hp <= 0 then
		b.hp = 0
		b.alive = false
		b.dying = 1.5
		b.vy = -150
		b.beams = {}
		b.dash = nil
		if src and src.stats then
			src.stats.kills += 1
		end
		if F.slowmo then
			F.slowmo(0.2, 1.3)
		end
		ev("killcam", b.x, b.y + 60)
		ev("impact", 0, 3)
		ev("banner", "WARDEN DOWN!", "#ffd23a")
		ev("snd", "die", b.x, b.y)
		if F.onBossKill then
			F.onBossKill(src)
		end
	end
end
F.hurtBoss = Boss.hurt

-- does a segment hit the boss? returns t along the segment
function Boss.segHit(x1, y1, x2, y2, pad)
	local b = G.boss
	if not b or not b.alive then
		return nil
	end
	return segCircle(x1, y1, x2, y2, b.x, b.y, b.r + (pad or 0))
end

function Boss.near(x, y, r)
	local b = G.boss
	return b and b.alive and hypot(x - b.x, y - b.y) < b.r + r
end

-- what bots aim at in boss mode
function Boss.aiTarget()
	local b = G.boss
	if not b or not b.alive then
		return nil
	end
	b.aiStub = b.aiStub or { swingT = 0, punchT = 0, weapon = true, alive = true }
	local s = b.aiStub
	s.x, s.y, s.vx = b.x, b.y + 42, b.vx
	return s
end

F.bossTarget = Boss.aiTarget

local function shot(x, y, a, spd)
	local p = F.spawnProj(G.boss, x, y, a, setmetatable({ speed = spd }, { __index = Boss.ORB }))
	p.bossOrb = true
	return p
end

function Boss.update(dt)
	local b = G.boss
	if not b or b.gone then
		return
	end
	local m = G.map
	b.rot += dt * (b.phase == 2 and 2.5 or 1)
	b.hitT -= dt
	if not b.alive then
		b.dying -= dt
		b.boomT -= dt
		b.vy += 500 * dt
		b.y += b.vy * dt
		b.rot += dt * 6
		if b.boomT <= 0 then
			b.boomT = 0.14
			ev("boom", b.x + rand(-60, 60), b.y + rand(-60, 60), rand(60, 110))
		end
		if b.dying <= 0 then
			ev("boom", b.x, b.y, 240)
			ev("flash", "#ffffff", 0.7)
			ev("debris", b.x, b.y, 30, b.core)
			ev("shake", 30)
			b.gone = true
		end
		return
	end
	if G.state == "countdown" then
		b.y = lerp(b.y, 260, math.min(1, dt * 2.5))
		b.x = lerp(b.x, m.W / 2, math.min(1, dt * 2))
		return
	end
	local ps = {}
	for _, p in G.players do
		if p.alive then
			table.insert(ps, p)
		end
	end
	if #ps == 0 then
		b.beams = {}
		return
	end
	local enr = b.hp / b.maxhp < 0.5 and 1.3 or 1
	local sp = b.speedMul * enr
	b.phaseT -= dt
	if b.phaseT <= 0 then
		b.phase = b.phase % 4 + 1
		b.phaseT = ({ 7, 7.5, 7, 6.5 })[b.phase]
		b.atkT = 0.9
		b.beams = {}
		b.dash = nil
		b.core = Boss.PHASES[b.phase][2]
		ev("banner", "PHASE " .. b.phase .. " · " .. Boss.PHASES[b.phase][1], b.core)
		ev("snd", "go", b.x, b.y)
		ev("ring", b.x, b.y, 140, b.core)
	end
	if not b.tgt or not b.tgt.alive then
		b.tgt = pick(ps)
	end
	local tgt = b.tgt
	if not b.dash or b.dash.warn > 0 then
		local tx = (b.phase == 2 or b.phase == 3) and m.W / 2 or tgt.x
		local ty = 250 + math.sin(G.t * 1.3) * 50
		b.vx += ((tx - b.x) * 2.2 - b.vx * 1.9) * dt
		b.vy += ((ty - b.y) * 2.2 - b.vy * 1.9) * dt
	end
	b.x += b.vx * dt
	b.y += b.vy * dt
	b.atkT -= dt * sp
	if b.phase == 1 and b.atkT <= 0 then
		b.atkT = 0.8
		b.tgt = pick(ps)
		local a = math.atan2(b.tgt.y - 40 - b.y, b.tgt.x - b.x)
		local n = enr > 1 and 7 or 5
		for i = 0, n - 1 do
			local aa = a + (i - (n - 1) / 2) * 0.14
			shot(b.x + math.cos(aa) * 54, b.y + math.sin(aa) * 54, aa, 500 * b.speedMul)
		end
		ev("snd", "shot", b.x, b.y)
		ev("muzzle", b.x, b.y, a, b.core)
	end
	if b.phase == 2 then
		if #b.beams == 0 and b.atkT <= 0 then
			local n = enr > 1 and 3 or 2
			local base, dir = rand(0, TAU), math.random() < 0.5 and -1 or 1
			for i = 0, n - 1 do
				table.insert(b.beams, { a = base + i * TAU / n, warn = 1, life = 2.4, spin = dir * 0.6 * sp, ex = b.x, ey = b.y })
			end
		end
		local live = false
		for _, be in b.beams do
			if be.warn > 0 then
				be.warn -= dt
				be.a += be.spin * dt * 0.3
			else
				be.life -= dt
				be.a += be.spin * dt
			end
			if be.life > 0 then
				live = true
			end
			local x2, y2 = b.x + math.cos(be.a) * 3200, b.y + math.sin(be.a) * 3200
			local wh = World.rayWalls(b.x, b.y, x2, y2, true)
			local t = wh and wh.t or 1
			be.ex, be.ey = b.x + (x2 - b.x) * t, b.y + (y2 - b.y) * t
			if be.warn <= 0 and be.life > 0 then
				for _, p in ps do
					if segRect(b.x, b.y, be.ex, be.ey, p.x - p.w / 2, p.y - p.h, p.w, p.h) then
						p:hurt(
							300 * dt,
							math.cos(be.a + math.pi / 2) * 900 * dt,
							-300 * dt,
							b,
							"Warden Beam",
							{ bullet = true, fx = b.x, noBlood = math.random() < 0.7 }
						)
					end
				end
			end
		end
		if #b.beams > 0 and not live then
			b.beams = {}
			b.atkT = 1.1
		end
	end
	if b.phase == 3 and b.atkT <= 0 then
		b.atkT = 2
		local dir = math.random() < 0.5 and 1 or -1
		local x0 = dir > 0 and -30 or m.W + 30
		local gap = rand(470, 860)
		for y = 90, 959, 42 do
			if math.abs(y - gap) >= 100 then
				shot(x0, y, dir > 0 and 0 or math.pi, 360 * b.speedMul)
			end
		end
		ev("snd", "whoosh", b.x, b.y)
	end
	if b.phase == 4 then
		if not b.dash and b.atkT <= 0 then
			b.tgt = pick(ps)
			b.dash = { warn = 0.65, tx = b.tgt.x, ty = b.tgt.y - 40, go = 0 }
		end
		local d = b.dash
		if d then
			if d.warn > 0 then
				d.warn -= dt
				d.tx = lerp(d.tx, b.tgt.x, math.min(1, dt * 4))
				d.ty = lerp(d.ty, b.tgt.y - 40, math.min(1, dt * 4))
				if d.warn <= 0 then
					local a = math.atan2(d.ty - b.y, d.tx - b.x)
					b.vx = math.cos(a) * 1500 * sp
					b.vy = math.sin(a) * 1500 * sp
					d.go = 0.55
					ev("snd", "whoosh", b.x, b.y)
				end
			else
				d.go -= dt
				if math.random() < 0.4 then
					ev("fire", b.x + rand(-20, 20), b.y + rand(-20, 20))
				end
				if d.go <= 0 then
					b.dash = nil
					b.atkT = 0.55
				end
			end
		end
	end
	local nx, ny = clamp(b.x, 70, m.W - 70), clamp(b.y, 70, math.max(80, m.H - 300))
	if (nx ~= b.x or ny ~= b.y) and b.dash and b.dash.go > 0 then
		b.dash = nil
		b.atkT = 0.6
		ev("shake", 10)
		ev("snd", "crush", b.x, b.y)
		ev("dust", b.x, b.y + 40, 14)
		ev("spark", b.x, b.y + b.r, -math.pi / 2, 1.2, 20, "#ffd27a")
	end
	if nx ~= b.x then
		b.vx *= -0.3
	end
	if ny ~= b.y then
		b.vy *= -0.3
	end
	b.x, b.y = nx, ny
	for _, p in ps do
		local d = hypot(p.x - b.x, p.y - 40 - b.y)
		if d < b.r + 20 and G.t > (b.contact[p] or 0) then
			b.contact[p] = G.t + 0.6
			local a = math.atan2(p.y - 40 - b.y, p.x - b.x)
			p:hurt((b.dash and b.dash.go > 0) and 42 or 18, math.cos(a) * 950, math.sin(a) * 600 - 450, b, "Warden", { fx = b.x })
		end
	end
end

return Boss

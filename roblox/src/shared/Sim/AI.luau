--!nocheck
-- Bots: target choice, weapon hunting, platform climbing, ledge and hazard safety, aiming, melee variety and blocking.
local Core = require(script.Parent.Core)
local World = require(script.Parent.World)
local Data = script.Parent.Parent:WaitForChild("Data")
local Misc = require(Data.Misc)

local G, F = Core.G, Core.F
local rand, clamp, lerp, sgn, hypot, angDiff = Core.rand, Core.clamp, Core.lerp, Core.sgn, Core.hypot, Core.angDiff
local AI_LV = Misc.AI_LV

local AI = {}

local function aiStep(p, A, goal, dt)
	if goal.y > p.y - 80 then
		A.step = nil
		return nil
	end
	A.stepT = (A.stepT or 0) - dt
	local function ok(st)
		return st and (st.prop and st.prop.alive or (not st.prop and st.s.alive))
	end
	if not ok(A.step) or A.stepT <= 0 then
		A.stepT = 0.5
		A.step = nil
		local bs = 1e9
		local cands = {}
		for _, q in G.map.plats do
			if q.alive and q.w >= 30 and not q.spiky and not (q.heat and (q.hot or 0) >= 1) and not q.conv then
				table.insert(cands, { s = q, x0 = q.x, x1 = q.x + q.w, top = q.y, oneway = q.oneway and true or false })
			end
		end
		for _, q in G.props do
			if q.alive and q.kind == "box" and math.abs(q.vy or 0) < 30 then
				table.insert(cands, { s = q, prop = q, x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, top = q.y - q.h, oneway = false })
			end
		end
		for _, c in cands do
			local dh = p.y - c.top
			if dh < 35 or dh > 245 or c.x1 - c.x0 < 28 then
				continue
			end
			local nx = clamp(p.x, c.x0 + 14, c.x1 - 14)
			if World.solidAt(nx, c.top - 30, false) then
				continue
			end
			local hd = math.abs(nx - p.x)
			if hd > 700 then
				continue
			end
			local sc = hd * 0.7
				+ math.abs(clamp(goal.x, c.x0, c.x1) - goal.x) * 0.45
				+ math.max(0, c.top - goal.y) * 0.6
				+ (World.dangerAt(nx, c.top) and 2000 or 0)
			if sc < bs then
				bs = sc
				A.step = c
			end
		end
	end
	local c = A.step
	if not c then
		return nil
	end
	local top = c.prop and c.prop.y - c.prop.h or c.s.y
	local x0 = c.prop and c.prop.x - c.prop.w / 2 or c.s.x
	local x1 = x0 + (c.prop and c.prop.w or c.s.w)
	if p.grounded and p.y <= top + 4 then
		A.step = nil
		return nil
	end
	local under = p.x > x0 - 18 and p.x < x1 + 18
	if not p.grounded then
		local tx = clamp(p.x, x0 + 22, x1 - 22)
		local d
		if p.y < top + 30 then
			d = sgn(tx - p.x)
		elseif under and not c.oneway then
			d = p.x < (x0 + x1) / 2 and -1 or 1
		else
			d = sgn(tx - p.x)
		end
		return { dir = d, jump = false }
	end
	if under and not c.oneway then
		local ex = (p.x - x0 < x1 - p.x) and x0 - 34 or x1 + 34
		return { dir = sgn(ex - p.x), jump = math.abs(ex - p.x) < 14 }
	end
	local nx = clamp(p.x, x0 + 14, x1 - 14)
	local d = nx - p.x
	return { dir = math.abs(d) > 6 and sgn(d) or 0, jump = math.abs(d) < 120 + math.min(120, math.abs(p.vx) * 0.25) }
end

function AI.think(p, dt)
	local s = { left = 0, right = 0, up = 0, jump = 0, down = 0, attack = 0, block = 0, throw = 0, kick = 0, upper = 0, aim = false, ax = 0, ay = 0 }
	p.aiIn = s
	if not p.alive or G.state == "countdown" or p.dummy then
		return s
	end
	local A, m = p.ai, G.map
	local lvl = clamp(math.floor(G.settings.cpu or 0), 0, 3)
	local L = AI_LV[lvl + 1]
	A.jumpCd -= dt
	A.react -= dt
	A.t += dt
	A.strafeT = (A.strafeT or 0) - dt
	-- target
	local tgt, td = nil, 1e9
	for _, q in G.players do
		if q ~= p and q.alive then
			local d = hypot(q.x - p.x, q.y - p.y) * (q.weapon and 0.9 or 1) * (q.cpu and 1 or L.focus)
			-- stick with the current target a little, so bots do not flick between fighters
			if q == A.tgt then
				d *= 0.8
			end
			if d < td then
				td, tgt = d, q
			end
		end
	end
	A.tgt = tgt
	if G.mode == "boss" then
		tgt = F.bossTarget and F.bossTarget() or nil
		td = tgt and hypot(tgt.x - p.x, tgt.y - p.y) or 1e9
	end
	local goal = tgt and { x = tgt.x, y = tgt.y } or { x = m.W / 2, y = m.H / 2 }
	local goingItem = false
	if not p.weapon or (p.ammo <= 0 and p.weapon.kind ~= "melee") then
		local bi, bd = nil, (tgt and not tgt.weapon) and 500 or 1100
		for _, it in G.items do
			if it.kind == "gun" and ((it.ammo <= 0 and it.def.kind ~= "melee") or it.thrown) then
				continue
			end
			local d = hypot(it.x - p.x, (it.y - p.y) * 1.6)
			if d < bd and it.y < m.killY - 100 then
				bd, bi = d, it
			end
		end
		if bi then
			goal = { x = bi.x, y = bi.y }
			goingItem = true
		end
	end
	if G.mode == "tag" and G.tag and AI.tagAI then
		local r = AI.tagAI(p, A, dt)
		tgt, goal, goingItem = r.tgt, r.goal, r.flee
	end
	local w = p.weapon
	local want = 0
	if not goingItem and tgt and w and p.ammo > 0 and w.kind ~= "melee" then
		want = w.cat == "sniper" and 520
			or w.cat == "shotgun" and 170
			or w.kind == "flame" and 160
			or w.cat == "explosive" and 360
			or w.kind == "beam" and 400
			or 300
	end
	local dx = goal.x - p.x
	local adx = math.abs(dx)
	local dir = 0
	if goingItem then
		dir = adx > 8 and sgn(dx) or 0
	elseif tgt then
		if adx > want + 50 then
			dir = sgn(dx)
		elseif want > 0 and adx < want - 120 then
			dir = -sgn(dx)
		elseif A.strafeT > 0 then
			dir = A.strafe
		end
		if A.strafeT <= -1.5 and math.random() < 0.02 then
			A.strafeT = rand(0.3, 0.8)
			A.strafe = math.random() < 0.5 and -1 or 1
		end
	end
	-- ledge safety
	if dir ~= 0 and p.grounded then
		local ahead = World.groundBelow(p.x + dir * 46, p.y - 2, 380)
		if not ahead or World.dangerAt(p.x + dir * 46, ahead.y) then
			local far = nil
			for _, d in { 120, 200, 300 } do
				local gb = World.groundBelow(p.x + dir * d, p.y - 120, 300)
				if gb and not World.dangerAt(p.x + dir * 200, gb.y) then
					far = gb
					break
				end
			end
			if far and (goal.y < p.y + 200 or goingItem) and A.jumpCd <= 0 then
				s.jump = 1
				A.jumpCd = 0.5
			elseif not far then
				dir = 0
			end
		end
	end
	-- climbing
	if not p.ledge and not (p.wallT > 0 and not p.grounded) then
		local st = aiStep(p, A, goal, dt)
		if st then
			dir = st.dir
			if st.jump and p.grounded and A.jumpCd <= 0 then
				s.jump = 1
				A.jumpCd = 0.4
				A.climbHold = 0.35
			end
		end
	end
	if (A.climbHold or 0) > 0 then
		A.climbHold -= dt
		if not p.grounded and p.vy < 0 then
			s.jump = 1
		end
	end
	if dir ~= 0 and p.grounded and math.abs(p.vx) < 30 and A.jumpCd <= 0 then
		s.jump = 1
		A.jumpCd = 0.45
	end
	-- wall climbing: hold toward the wall, hold jump while rising for full height, and press it
	-- again the moment the wall is touched near the top of each hop, so bots climb all the way up
	-- instead of sliding back down
	local wantUp = goal.y < p.y - 20 or (p.wallT > 0 and sgn(goal.x - p.x) == p.wallDir and math.abs(goal.x - p.x) > 40)
	if not p.grounded and not p.ledge and wantUp and (p.wallT > 0 or (A.wallClimb or 0) > 0) then
		if p.wallT > 0 then
			A.wallSide = p.wallDir
		end
		dir = A.wallSide or dir
		if p.vy < -60 then
			s.jump = 1
		elseif p.wallT > 0 then
			s.jump = A.wjPrev == 1 and 0 or 1
		else
			s.jump = 0
		end
		A.wallClimb = math.max(A.wallClimb or 0, p.wallT > 0 and 0.7 or 0)
	end
	if p.ledge then
		if goal.y < p.y + 40 or math.random() < 0.02 then
			s.up = 1
			s.jump = 1
		else
			s.down = 1
		end
	end
	if p.grounded and goal.y < p.y - 70 and adx < 300 and A.jumpCd <= 0 then
		s.jump = 1
		A.jumpCd = 0.55
	end
	if p.grounded and goal.y > p.y + 60 and adx < 120 and p.ground and p.ground.oneway then
		s.down = 1
	end
	if not p.grounded and p.vy < 0 and goal.y < p.y and not ((A.wallClimb or 0) > 0) then
		s.jump = 1
	end
	A.wallClimb = (A.wallClimb or 0) - dt
	if p.grounded then
		A.wallClimb, A.wallSide = 0, nil
	end
	-- recovery
	if not p.grounded and not World.groundBelow(p.x, p.y, 900) then
		local best, bd = nil, 1e9
		for _, pl in m.plats do
			if pl.alive then
				local cx = clamp(p.x, pl.x + 20, pl.x + pl.w - 20)
				local d = math.abs(cx - p.x) + math.max(0, p.y - pl.y) * 0.5
				if pl.y > p.y - 300 and d < bd then
					bd, best = d, cx
				end
			end
		end
		if best then
			local sg = sgn(best - p.x)
			if sg ~= 0 then
				dir = sg
			end
		end
		s.jump = 1
	end
	if World.dangerAt(p.x, p.y) then
		s.jump = 1
		if dir == 0 then
			dir = p.x < m.W / 2 and 1 or -1
		end
	end
	if m.lava and m.lava.rising and p.y > m.lava.y - 120 and p.grounded then
		s.jump = 1
	end
	if dir > 0 then
		s.right = 1
	elseif dir < 0 then
		s.left = 1
	end
	-- combat
	if tgt then
		local tx, ty, mx, my = tgt.x + tgt.vx * 0.08 * L.lead, tgt.y - 42, p.x, p.y - 52
		local ang = math.atan2(ty - my, tx - mx)
		if w and (w.proj == "grenade" or w.kind == "throw") then
			ang -= clamp(adx / 2200, 0, 0.5) * (math.cos(ang) > 0 and 1 or -1)
		end
		A.errT = (A.errT or 0) - dt
		if A.errT <= 0 then
			A.errT = rand(0.35, 0.8)
			A.errTo = (math.random() + math.random() - 1) * L.err * 1.6
		end
		A.aimErr = A.aimErr and lerp(A.aimErr, A.errTo, math.min(1, dt * 6)) or A.errTo
		local aimWant = ang + A.aimErr + (math.sin(A.t * 2.3 + p.idx * 1.7) + math.sin(A.t * 5.1 + p.idx) * 0.4) * L.sway
		A.aimAng = A.aimAng and (A.aimAng + clamp(angDiff(A.aimAng, aimWant), -L.turn * dt, L.turn * dt)) or aimWant
		local fa = A.aimAng
		local dist = hypot(tx - mx, ty - my)
		local los = not World.rayWalls(mx, my, tx, ty, true)
		if not goingItem or adx < 250 then
			s.aim = true
			s.ax, s.ay = math.cos(fa), math.sin(fa)
		end
		local fire = false
		if not w or w.kind == "melee" then
			local reach = w and (w.reach or 60) or 46
			if math.abs(tgt.x - p.x) < reach and math.abs(tgt.y - p.y) < 60 then
				fire = true
			end
			s.aim = false
			if dir == 0 then
				if tgt.x > p.x then
					s.right = p.face < 0 and 1 or 0
				else
					s.left = p.face > 0 and 1 or 0
				end
			end
		elseif p.ammo <= 0 then
			fire = dist < 600 and los
		elseif los and dist < (w.kind == "flame" and 330 or w.kind == "tesla" and (w.range or 400) or 1500) then
			fire = true
		end
		-- fire in bursts with a breather between them, so there is a window to fight back
		A.burstT = (A.burstT or 0) - dt
		if L.rest > 0 and A.burstT <= -L.rest * rand(0.7, 1.3) then
			A.burstT = rand(0.7, 1.3)
		end
		if L.rest > 0 and A.burstT <= 0 and w and w.kind ~= "melee" then
			fire = false
		end
		if fire then
			if A.react <= 0 then
				if w and (w.auto or w.kind == "beam" or w.kind == "flame" or w.spin) then
					s.attack = 1
				else
					s.attack = (A.t % L.tap) < 0.06 and 1 or 0
				end
			end
		else
			A.react = L.react * rand(0.7, 1.4)
		end
		if not w then
			local dy = tgt.y - p.y
			if (A.hay or 0) > 0 then
				A.hay -= dt
				s.attack = A.hay > 0.06 and 1 or 0
			elseif fire and A.react <= 0 and p.cool <= 0 and not p.mv then
				local r = math.random()
				if dy < -45 then
					s.up = 1
				elseif not p.grounded and dy > 30 then
					s.down = 1
				elseif p.grounded and r < 0.16 then
					s.down = 1
				elseif p.grounded and r < 0.3 then
					s.kick = 1
					s.attack = 0
				elseif r > 1 - L.hay then
					A.hay = 0.85
					s.attack = 1
				end
				-- combo follow-up after a kick
				if tgt.hitBy and tgt.hitBy.by == p and tgt.hitBy.k == "kick" and G.t - tgt.hitBy.t < 0.8 and math.random() < L.block then
					s.upper = 1
					s.attack = 0
				elseif tgt.hitBy and tgt.hitBy.by == p and tgt.hitBy.k == "upper" and G.t - tgt.hitBy.t < 0.8 and math.random() < L.block then
					s.kick = 1
					s.attack = 0
				end
			end
			if
				not fire
				and not ((A.hay or 0) > 0)
				and not p.grounded
				and math.abs(tgt.x - p.x) < 260
				and math.abs(dy) < 80
				and math.abs(p.vx) > 320
				and sgn(p.vx) == sgn(tgt.x - p.x)
				and math.random() < 0.08
			then
				s.attack = 1
			end
		end
		-- blocking
		local threat = false
		for _, q in G.projs do
			if q.owner ~= p then
				local ddx, ddy = p.x - q.x, p.y - 40 - q.y
				if hypot(ddx, ddy) < 220 and (ddx * q.vx + ddy * q.vy) > 0 then
					threat = true
				end
			end
		end
		if tgt.swingT > 0 and math.abs(tgt.x - p.x) < 110 then
			threat = true
		end
		if tgt.punchT > 0 and math.abs(tgt.x - p.x) < 60 then
			threat = true
		end
		if threat and not ((A.blockCd or 0) > 0) and p.guard > 0.3 then
			A.blockCd = 0.35
			if math.random() < L.block * 2.5 then
				s.block = 1
				s.attack = 0
				if tgt.x > p.x then
					s.right, s.left = 1, 0
				else
					s.left, s.right = 1, 0
				end
				A.blockT = 0.25
			end
		end
		A.blockCd = (A.blockCd or 0) - dt
		if (A.blockT or 0) > 0 then
			A.blockT -= dt
			s.block = 1
			s.attack = 0
		end
	end
	if s.down == 1 and p.grounded and p.weapon then
		s.attack = 0
	end
	A.wjPrev = s.jump
	return s
end

return AI

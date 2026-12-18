--!nocheck
-- Compact binary snapshots of the fight (server -> every client, about 20 a second).
local Net = {}

local MV = { "jab", "cross", "upper", "sweep", "fly", "dive", "wallkick", "kick", "hay" }
local MVI = {}
for i, k in MV do
	MVI[k] = i
end
Net.MV, Net.MVI = MV, MVI
local STATES = { "countdown", "play", "roundEnd", "matchEnd" }
local STI = { countdown = 1, play = 2, roundEnd = 3, matchEnd = 4 }
local MODES = { "versus", "cage", "tag", "boss", "sandbox" }
local MOI = { versus = 1, cage = 2, tag = 3, boss = 4, sandbox = 5 }
Net.MODES = MODES

---------------------------------------------------------------- writer / reader
local W = {}
W.__index = W
function Net.writer()
	return setmetatable({ b = buffer.create(4096), n = 0 }, W)
end
function W:need(k)
	if self.n + k > buffer.len(self.b) then
		local nb = buffer.create(math.max(buffer.len(self.b) * 2, self.n + k + 256))
		buffer.copy(nb, 0, self.b, 0, self.n)
		self.b = nb
	end
end
local function clampi(v, lo, hi)
	v = math.floor(v + 0.5)
	if v ~= v then
		return 0
	end
	return v < lo and lo or v > hi and hi or v
end
function W:u8(v)
	self:need(1)
	buffer.writeu8(self.b, self.n, clampi(v, 0, 255))
	self.n += 1
end
function W:i8(v)
	self:need(1)
	buffer.writei8(self.b, self.n, clampi(v, -128, 127))
	self.n += 1
end
function W:u16(v)
	self:need(2)
	buffer.writeu16(self.b, self.n, clampi(v, 0, 65535))
	self.n += 2
end
function W:i16(v)
	self:need(2)
	buffer.writei16(self.b, self.n, clampi(v, -32768, 32767))
	self.n += 2
end
function W:f32(v)
	self:need(4)
	buffer.writef32(self.b, self.n, v)
	self.n += 4
end
function W:done()
	local out = buffer.create(self.n)
	buffer.copy(out, 0, self.b, 0, self.n)
	return out
end

local R = {}
R.__index = R
function Net.reader(b)
	return setmetatable({ b = b, n = 0 }, R)
end
function R:u8()
	local v = buffer.readu8(self.b, self.n)
	self.n += 1
	return v
end
function R:i8()
	local v = buffer.readi8(self.b, self.n)
	self.n += 1
	return v
end
function R:u16()
	local v = buffer.readu16(self.b, self.n)
	self.n += 2
	return v
end
function R:i16()
	local v = buffer.readi16(self.b, self.n)
	self.n += 2
	return v
end
function R:f32()
	local v = buffer.readf32(self.b, self.n)
	self.n += 4
	return v
end

local function ang16(a)
	return ((a % (2 * math.pi)) / (2 * math.pi)) * 65535
end
local function unang16(v)
	local a = v / 65535 * 2 * math.pi
	if a > math.pi then
		a -= 2 * math.pi
	end
	return a
end
local function ang8(a)
	return ((a % (2 * math.pi)) / (2 * math.pi)) * 255
end
local function unang8(v)
	return v / 255 * 2 * math.pi
end

---------------------------------------------------------------- snapshot
-- weapons and plats are sent as indexes into tables both sides share
function Net.encode(G, wIndex)
	local w = Net.writer()
	local m = G.map
	w:u16(G.mapSerial or 0)
	local id = tostring(m.def.id)
	w:u8(#id)
	for i = 1, #id do
		w:u8(string.byte(id, i))
	end
	w:f32(G.t)
	w:f32(G.rt or G.t)
	w:f32(m.t)
	w:f32(m.ht)
	w:u8(STI[G.state] or 2)
	w:u16((G.cd or 0) * 100)
	w:i16(m.windF or 0)
	local T = G.tag
	w:u8(T and T.it and T.it.idx or 0)
	w:u16(T and math.max(0, T.t) * 10 or 0)
	w:u8(MOI[G.mode] or 1)
	w:u8(G.bossLevel or 1)
	w:u8((G.settings.ts or 1) * 100)
	w:u8((G.settings.grav or 1) * 100)
	w:u8(G.settings.winTarget or 0)
	-- fighters
	local list = {}
	for _, p in G.players do
		if p.alive or not p.waiting then
			table.insert(list, p)
		end
	end
	w:u8(#list)
	for _, p in list do
		w:u8(p.idx)
		local f1 = (p.alive and 1 or 0)
			+ (p.grounded and 2 or 0)
			+ (p.blocking and 4 or 0)
			+ (p.burn > 0 and 8 or 0)
			+ (p.beamSegs and 16 or 0)
			+ (p.punchHand == 1 and 32 or 0)
			+ (p.waiting and 64 or 0)
			+ ((p.inp and (p.inp.down == 1 or p.inp.down == true)) and 128 or 0)
		w:u8(f1)
		w:i16(p.x)
		w:i16(p.y)
		w:i16(p.vx)
		w:i16(p.vy)
		w:u16(ang16(p.aim))
		w:i8(p.face)
		w:u16(math.max(0, p.hp) * 10)
		w:u16(p.maxhp * 10)
		w:u8(p.weapon and wIndex[p.weapon.id] or 0)
		w:u16(math.max(0, p.ammo) * 10)
		local mv = p.mv
		w:u8(mv and MVI[mv.k] or 0)
		w:u8(mv and mv.t * 200 or 0)
		w:i8(mv and mv.dx * 100 or 0)
		w:i8(mv and mv.dy * 100 or 0)
		w:u8(p.swingT > 0 and (1 - p.swingT / p.swingDur) * 254 + 1 or 0)
		w:u8(p.chg * 255)
		w:u8(p.kick * 255)
		w:u8(math.max(0, p.throwT) * 1000)
		w:u16(p.kb % 65536)
		w:u8(math.max(0, p.limp) * 100)
		w:u8(math.max(0, p.frozen) * 50)
		w:u8(p.muscle * 255)
		w:u8(math.max(0, p.spawnInv) * 100)
		w:u8(p.guard * 255)
		w:u16(p.ledge and p.ledge.s.i or 0)
		w:i8(p.ledge and p.ledge.d or 0)
		w:i8(p.cling or 0)
		w:u8(math.max(0, p.flipT) * 500)
		w:i8(p.flipDir or 1)
		w:u8(p.landSquash * 255)
		w:u8(p.spin * 100)
		w:u8(p.charge * 100)
		w:u8(p.score)
		w:u8(math.max(0, p.stun) * 100)
	end
	-- projectiles
	w:u16(#G.projs)
	for _, b in G.projs do
		w:u16(b.id)
		w:u8(b.code)
		w:i16(b.x)
		w:i16(b.y)
		w:i16(b.vx / 2)
		w:i16(b.vy / 2)
		w:u8((b.active and 1 or 0) + (b.stuck and 2 or 0) + (b.armed and 4 or 0))
		w:u8(b.w and wIndex[b.w.id] or 0)
	end
	-- items
	w:u8(math.min(#G.items, 255))
	for i, it in G.items do
		if i > 255 then
			break
		end
		w:u16(it.id)
		w:u8(it.kind == "crate" and 2 or 1)
		w:u8(wIndex[it.def.id] or 0)
		w:i16(it.x)
		w:i16(it.y)
		w:u8(ang8(it.rot))
		w:u8((it.chute and 1 or 0) + (it.thrown and 2 or 0) + ((it.fade or 0) > 0 and 4 or 0) + ((it.ammo <= 0 and it.def.kind ~= "melee") and 8 or 0))
	end
	-- props
	w:u8(math.min(#G.props, 255))
	for i, p in G.props do
		if i > 255 then
			break
		end
		w:u8((p.alive and 1 or 0) + (p.fuse > 0 and 2 or 0))
		w:i16(p.x)
		w:i16(p.y)
		w:u8(ang8(p.rot))
	end
	-- moving / breakable platforms
	local dyn = {}
	for _, s in m.plats do
		if s.dyn then
			table.insert(dyn, s)
		end
	end
	w:u16(#dyn)
	for _, s in dyn do
		w:u16(s.i)
		w:u8((s.alive and 1 or 0) + (s.falling and 2 or 0) + ((s.crT or 0) > 0 and 4 or 0) + ((s.hot or 0) * 8))
		w:i16(s.x)
		w:i16(s.y)
		w:i16((s.rot or 0) * 1000)
		w:u8(s.maxhp > 0 and math.max(0, s.hp) / s.maxhp * 255 or 255)
		w:u8(math.min(255, (s.load or 0) * 80))
	end
	-- the Warden
	local B = G.boss
	if B and not B.gone then
		w:u8(1)
		w:i16(B.x)
		w:i16(B.y)
		w:i16(B.vx)
		w:i16(B.vy)
		w:f32(B.hp)
		w:f32(B.maxhp)
		w:u8(B.phase)
		w:u8(B.level)
		w:u8(ang8(B.rot))
		w:u8((B.alive and 1 or 0) + (B.hitT > 0 and 2 or 0) + ((B.dash and B.dash.warn > 0) and 4 or 0) + ((B.dash and B.dash.go > 0) and 8 or 0))
		w:i16(B.dash and B.dash.tx or 0)
		w:i16(B.dash and B.dash.ty or 0)
		w:u8(#B.beams)
		for _, be in B.beams do
			w:u16(ang16(be.a))
			w:u8((be.warn > 0 and 1 or 0) + (be.life > 0 and 2 or 0))
			w:i16(be.ex)
			w:i16(be.ey)
		end
	else
		w:u8(0)
	end
	return w:done()
end

function Net.decode(b)
	local r = Net.reader(b)
	local s = {}
	s.serial = r:u16()
	local chars = {}
	for i = 1, r:u8() do
		chars[i] = string.char(r:u8())
	end
	s.mapId = table.concat(chars)
	s.t = r:f32()
	s.rt = r:f32()
	s.mt = r:f32()
	s.ht = r:f32()
	s.state = STATES[r:u8()] or "play"
	s.cd = r:u16() / 100
	s.windF = r:i16()
	s.tagIt = r:u8()
	s.tagT = r:u16() / 10
	s.mode = MODES[r:u8()] or "versus"
	s.bossLevel = r:u8()
	s.ts = r:u8() / 100
	s.grav = r:u8() / 100
	s.winTarget = r:u8()
	s.players = {}
	for _ = 1, r:u8() do
		local p = {}
		p.idx = r:u8()
		local f1 = r:u8()
		p.alive = bit32.btest(f1, 1)
		p.grounded = bit32.btest(f1, 2)
		p.blocking = bit32.btest(f1, 4)
		p.burning = bit32.btest(f1, 8)
		p.beam = bit32.btest(f1, 16)
		p.punchHand = bit32.btest(f1, 32) and 1 or 0
		p.waiting = bit32.btest(f1, 64)
		p.down = bit32.btest(f1, 128)
		p.x, p.y, p.vx, p.vy = r:i16(), r:i16(), r:i16(), r:i16()
		p.aim = unang16(r:u16())
		p.face = r:i8()
		p.hp = r:u16() / 10
		p.maxhp = r:u16() / 10
		p.weapon = r:u8()
		p.ammo = r:u16() / 10
		p.mv = r:u8()
		p.mvT = r:u8() / 200
		p.mvDx = r:i8() / 100
		p.mvDy = r:i8() / 100
		p.swing = r:u8()
		p.chg = r:u8() / 255
		p.kick = r:u8() / 255
		p.throwT = r:u8() / 1000
		p.kb = r:u16()
		p.limp = r:u8() / 100
		p.frozen = r:u8() / 50
		p.muscle = r:u8() / 255
		p.spawnInv = r:u8() / 100
		p.guard = r:u8() / 255
		p.ledgeI = r:u16()
		p.ledgeD = r:i8()
		p.cling = r:i8()
		p.flipT = r:u8() / 500
		p.flipDir = r:i8()
		p.landSquash = r:u8() / 255
		p.spin = r:u8() / 100
		p.charge = r:u8() / 100
		p.score = r:u8()
		p.stun = r:u8() / 100
		table.insert(s.players, p)
	end
	s.projs = {}
	for _ = 1, r:u16() do
		local q = { id = r:u16(), code = r:u8(), x = r:i16(), y = r:i16(), vx = r:i16() * 2, vy = r:i16() * 2 }
		local f = r:u8()
		q.active, q.stuck, q.armed = bit32.btest(f, 1), bit32.btest(f, 2), bit32.btest(f, 4)
		q.weapon = r:u8()
		table.insert(s.projs, q)
	end
	s.items = {}
	for _ = 1, r:u8() do
		local it = { id = r:u16(), kind = r:u8() == 2 and "crate" or "gun", weapon = r:u8(), x = r:i16(), y = r:i16(), rot = unang8(r:u8()) }
		local f = r:u8()
		it.chute, it.thrown, it.fade, it.empty = bit32.btest(f, 1), bit32.btest(f, 2), bit32.btest(f, 4), bit32.btest(f, 8)
		table.insert(s.items, it)
	end
	s.props = {}
	for _ = 1, r:u8() do
		local f = r:u8()
		table.insert(s.props, { alive = bit32.btest(f, 1), fuse = bit32.btest(f, 2), x = r:i16(), y = r:i16(), rot = unang8(r:u8()) })
	end
	s.plats = {}
	for _ = 1, r:u16() do
		local i = r:u16()
		local f = r:u8()
		table.insert(
			s.plats,
			{
				i = i,
				alive = bit32.btest(f, 1),
				falling = bit32.btest(f, 2),
				crumbling = bit32.btest(f, 4),
				hot = bit32.rshift(f, 3),
				x = r:i16(),
				y = r:i16(),
				rot = r:i16() / 1000,
				hp = r:u8() / 255,
				load = r:u8() / 80,
			}
		)
	end
	if r:u8() == 1 then
		local B = { x = r:i16(), y = r:i16(), vx = r:i16(), vy = r:i16(), hp = r:f32(), maxhp = r:f32(), phase = r:u8(), level = r:u8(), rot = unang8(r:u8()) }
		local f = r:u8()
		B.alive, B.hit, B.warn, B.dashing = bit32.btest(f, 1), bit32.btest(f, 2), bit32.btest(f, 4), bit32.btest(f, 8)
		B.tx, B.ty = r:i16(), r:i16()
		B.beams = {}
		for _ = 1, r:u8() do
			local a = unang16(r:u16())
			local bf = r:u8()
			table.insert(B.beams, { a = a, warn = bit32.btest(bf, 1), live = bit32.btest(bf, 2), ex = r:i16(), ey = r:i16() })
		end
		s.boss = B
	end
	return s
end

---------------------------------------------------------------- client -> server input (about 60 a second)
local BITS = { "left", "right", "up", "down", "jump", "attack", "block", "throw", "kick", "upper" }
Net.BITS = BITS
function Net.encodeInput(inp, me, seq)
	local w = Net.writer()
	local m = 0
	for i, k in BITS do
		if inp[k] == 1 or inp[k] == true then
			m += 2 ^ (i - 1)
		end
	end
	w:u16(m)
	w:u8(inp.aim and 1 or 0)
	w:u16(ang16(math.atan2(inp.ay or 0, inp.ax or 1)))
	w:u16(seq % 65536)
	if me and me.alive then
		w:u8(1)
		w:f32(me.x)
		w:f32(me.y)
		w:i16(me.vx)
		w:i16(me.vy)
		w:i8(me.face)
		w:u16(me.kb % 65536)
		w:u16((me.ping or 0) * 1000)
	else
		w:u8(0)
	end
	return w:done()
end

function Net.decodeInput(b)
	if typeof(b) ~= "buffer" or buffer.len(b) < 7 then
		return nil
	end
	local ok, res = pcall(function()
		local r = Net.reader(b)
		local m = r:u16()
		local inp = {}
		for i, k in BITS do
			inp[k] = bit32.btest(m, 2 ^ (i - 1)) and 1 or 0
		end
		inp.aim = r:u8() == 1
		local a = unang16(r:u16())
		inp.ax, inp.ay = math.cos(a), math.sin(a)
		local seq = r:u16()
		local pos = nil
		if r:u8() == 1 then
			pos = { x = r:f32(), y = r:f32(), vx = r:i16(), vy = r:i16(), face = r:i8(), kb = r:u16(), ping = r:u16() / 1000 }
			if pos.x ~= pos.x or pos.y ~= pos.y then
				pos = nil
			end
		end
		return { inp = inp, seq = seq, pos = pos }
	end)
	return ok and res or nil
end

return Net

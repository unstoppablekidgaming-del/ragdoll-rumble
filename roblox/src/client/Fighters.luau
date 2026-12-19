--!nocheck
-- Stick-figure fighters (and their corpses) drawn from the 11 simulated joints, with every cosmetic.
local RS = game:GetService("ReplicatedStorage")
local Gfx = require(script.Parent.Gfx)
local Weapons = require(script.Parent.Weapons)
local Cos = require(RS.Shared.Data.Cosmetics)
local Core = require(RS.Shared.Sim.Core)

local S = Gfx.S
local BONES = Core.BONES
local Fighters = {}
Fighters.__index = Fighters

local HIDE = CFrame.new(0, -5000, 0)
-- depth per bone / joint: the far arm and leg sit behind the torso, the near ones in front
local BONE_Z = { 0, 0, -0.3, -0.3, 0.3, 0.3, -0.25, -0.25, 0.25, 0.25 }
local BALL_Z = { 0, 0, 0, -0.3, -0.3, 0.3, 0.3, -0.25, -0.25, 0.25, 0.25 }
local LIMB, SPINE, HEAD = 5.5, 6.5, 10.5
local NO_SLEEVE = {
	["Tank Top"] = true,
	Vest = true,
	["Biker Vest"] = true,
	["Life Vest"] = true,
	Overalls = true,
	["Gold Chain"] = true,
	["Bow Tie"] = true,
	Scarf = true,
	Bandolier = true,
	Cape = true,
}

-- one batch per frame for every moved part
local batch = { parts = {}, cfs = {} }
Fighters.batch = batch
function Fighters.flush()
	if #batch.parts > 0 then
		workspace:BulkMoveTo(batch.parts, batch.cfs, Enum.BulkMoveMode.FireCFrameChanged)
		table.clear(batch.parts)
		table.clear(batch.cfs)
	end
end
-- move this frame's queued parts inside another world (the locker preview's WorldModel)
function Fighters.flushTo(root)
	if #batch.parts > 0 then
		root:BulkMoveTo(batch.parts, batch.cfs, Enum.BulkMoveMode.FireCFrameChanged)
		table.clear(batch.parts)
		table.clear(batch.cfs)
	end
end
local function put(p, cf)
	table.insert(batch.parts, p)
	table.insert(batch.cfs, cf)
end
Fighters.put = put

function Fighters.new(parent, look)
	local self = setmetatable({}, Fighters)
	local model = Instance.new("Model")
	model.Name = "Fighter"
	model.Parent = parent or Gfx.root
	self.folder = model
	self.bones, self.balls = {}, {}
	for i = 1, #BONES do
		local p = Gfx.part("Y", "#ffffff", self.folder)
		self.bones[i] = p
	end
	for i = 2, 11 do
		local b = Gfx.part("S", "#ffffff", self.folder)
		-- fists and feet a touch chunkier than the joints
		local d = (i == 3 and SPINE or (i == 5 or i == 7) and 7.5 or (i == 9 or i == 11) and 7 or LIMB) * S
		b.Size = Vector3.new(d, d, d)
		self.balls[i] = b
	end
	self.head = Gfx.part("S", "#ffffff", self.folder)
	self.head.Size = Vector3.new(HEAD * 2 * S, HEAD * 2 * S, HEAD * 2 * S)
	self.eye = Gfx.part("B", "#15151c", self.folder)
	self.eye.Size = Vector3.new(2.6 * S, 5 * S, 0.1)
	self.cos = {}
	self.wounds = {}
	self.visible = true
	self.alpha = 0
	self:setLook(look or {})
	return self
end

---------------------------------------------------------------- cosmetics
local function addCos(self, shape, col, w, h, d)
	local p = Gfx.part(shape == "N" and "N" or (shape == "W" and "B" or shape), col == "body" and "#ffffff" or col, self.folder)
	if shape == "S" then
		p.Size = Vector3.new(w * S, h * S, d * S)
	elseif shape == "Y" then
		p.Size = Vector3.new(w * S, h * S, h * S)
	else
		p.Size = Vector3.new(w * S, h * S, (d or 18) * S)
	end
	return p
end

function Fighters:clearCos()
	for _, c in self.cos do
		c.p:Destroy()
	end
	self.cos = {}
end

function Fighters:setLook(look)
	self.look = look
	self:clearCos()
	self.paint = Cos.PAINTS[look.paint or 1] or Cos.PAINTS[1]
	self.baseColor = Gfx.col(look.colorHex or self.paint.c)
	self.glow = self.paint.glow ~= nil
	local mat = self.glow and Enum.Material.Neon or Enum.Material.SmoothPlastic
	for _, p in self.bones do
		p.Material = mat
	end
	for _, p in self.balls do
		p.Material = mat
	end
	self.head.Material = mat
	-- hat
	local hat = Cos.HATS[look.hat or 0]
	if hat then
		for _, s in hat.parts do
			local shape, x, y, w, h, col, rot, z, d = s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9]
			if shape == "W" then
				-- an isosceles triangle from two wedges
				for side = -1, 1, 2 do
					local p = Gfx.part("W", col == "body" and "#ffffff" or col, self.folder)
					p.Size = Vector3.new(d * S, h * S, w / 2 * S)
					table.insert(self.cos, { p = p, at = "head", x = x + side * w / 4, y = y, rot = rot, z = z, wedge = side, body = col == "body" })
				end
			else
				local p = addCos(self, shape, col, w, h, d)
				table.insert(self.cos, { p = p, at = "head", x = x, y = y, rot = rot, z = z, body = col == "body" })
			end
		end
	end
	-- outfit
	local top = Cos.TOPS[look.top or 1]
	self.sleeve = nil
	if top and top.n ~= "Plain" then
		local function torso(col, wmul, extra, z, neon)
			local p = Gfx.part(neon and "N" or "B", col == "body" and "#ffffff" or col, self.folder)
			table.insert(self.cos, { p = p, at = "torso", w = 13 * (wmul or 1), extra = extra or 0, z = z or 0.05, body = col == "body" })
		end
		if top.col then
			torso(top.col, top.wide, top.long)
			if not NO_SLEEVE[top.n] then
				if top.col ~= "body" then
					self.sleeve = Gfx.col(top.col)
				end
			end
		end
		if top.acc then
			torso(top.acc, 0.22, 0, 0.1)
		end
		if top.glow then
			torso(top.glow, 0.18, 0, 0.12, true)
		end
		if top.stripe then
			for _, k in { 0.35, 0.65 } do
				local p = Gfx.part("B", top.stripe, self.folder)
				table.insert(self.cos, { p = p, at = "band", k = k, w = 13 * (top.wide or 1) + 1, z = 0.1 })
			end
		end
		if top.belt then
			local p = Gfx.part("B", top.belt, self.folder)
			table.insert(self.cos, { p = p, at = "band", k = 0.92, w = 13 * (top.wide or 1) + 1.5, z = 0.12 })
		end
		if top.cape then
			local p = Gfx.part("B", top.cape, self.folder)
			table.insert(self.cos, { p = p, at = "cape", z = -0.25 })
		end
		if top.scarf then
			local p = Gfx.part("B", top.scarf, self.folder)
			table.insert(self.cos, { p = p, at = "band", k = 0.02, w = 15, z = 0.15 })
			local t = Gfx.part("B", top.scarf, self.folder)
			table.insert(self.cos, { p = t, at = "cape", z = -0.2, short = true })
		end
		if top.bow then
			for side = -1, 1, 2 do
				local p = Gfx.part("B", top.bow, self.folder)
				p.Size = Vector3.new(5 * S, 4 * S, 0.1)
				table.insert(self.cos, { p = p, at = "chest", k = 0.05, dx = side * 2.6, z = 0.2 })
			end
		end
		if top.chain then
			local p = Gfx.part("S", top.chain, self.folder)
			p.Size = Vector3.new(5 * S, 5 * S, 5 * S)
			table.insert(self.cos, { p = p, at = "chest", k = 0.3, dx = 3, z = 0.2 })
		end
		if top.sash then
			local p = Gfx.part("B", top.sash, self.folder)
			table.insert(self.cos, { p = p, at = "sash", z = 0.15 })
		end
	end
	-- shoes
	local shoe = Cos.SHOES[look.shoe or 1]
	if shoe and shoe.col then
		for f = 1, 2 do
			local foot = f == 1 and 9 or 11
			local p = Gfx.part(shoe.glow and "N" or "B", shoe.col, self.folder)
			local L, H = 12 * (shoe.long or 1), shoe.flat and 2.4 or 6 * (1 + (shoe.tall or 0) * 0.6)
			p.Size = Vector3.new(L * S, H * S, 6 * S)
			table.insert(self.cos, { p = p, at = "foot", foot = foot, dx = L * 0.3, dy = -H / 2 + 2, z = 0.08 })
			if shoe.wheels then
				for _, wx in { -2, 6 } do
					local w = Gfx.part("S", "#1b1b22", self.folder)
					w.Size = Vector3.new(4 * S, 4 * S, 4 * S)
					table.insert(self.cos, { p = w, at = "foot", foot = foot, dx = wx, dy = 3, z = 0.1 })
				end
			end
			if shoe.blade then
				local b = Gfx.part("B", "#c8ccd4", self.folder)
				b.Size = Vector3.new(14 * S, 1.6 * S, 2 * S)
				table.insert(self.cos, { p = b, at = "foot", foot = foot, dx = 3, dy = 3, z = 0.1 })
			end
			if shoe.flame then
				local fl = Gfx.part("N", "#ff8a2a", self.folder)
				fl.Size = Vector3.new(4 * S, 7 * S, 3 * S)
				table.insert(self.cos, { p = fl, at = "foot", foot = foot, dx = -1, dy = 6, z = 0.05, air = true })
			end
			if shoe.ears then
				for _, ex in { 0, 5 } do
					local e = Gfx.part("B", "#f2f2f2", self.folder)
					e.Size = Vector3.new(2 * S, 6 * S, 2 * S)
					table.insert(self.cos, { p = e, at = "foot", foot = foot, dx = ex, dy = -7, z = 0.1 })
				end
			end
		end
	end
	self:recolor(self.baseColor)
end

function Fighters:recolor(c)
	self.curColor = c
	for _, p in self.bones do
		p.Color = c
	end
	for _, p in self.balls do
		p.Color = c
	end
	self.head.Color = c
	for _, q in self.cos do
		if q.body then
			q.p.Color = c
		end
	end
	if self.sleeve then
		for _, i in { 3, 5 } do
			self.bones[i].Color = self.sleeve
		end
	end
end

---------------------------------------------------------------- wounds (stains on the body in its own blood colour)
function Fighters:addWound(bone, t, r)
	if #self.wounds >= 14 then
		local w = table.remove(self.wounds, 1)
		w.p:Destroy()
	end
	local p = Gfx.part("S", "#000000", self.folder)
	local d = math.clamp(r or 4, 2.5, 7) * S
	p.Size = Vector3.new(d, d, d * 0.6)
	p.Color = Gfx.darken(self.baseColor, 0.55)
	table.insert(self.wounds, { p = p, bone = bone, t = t, side = math.random() < 0.5 and -1 or 1 })
end

function Fighters:clearWounds()
	for _, w in self.wounds do
		w.p:Destroy()
	end
	self.wounds = {}
end

---------------------------------------------------------------- drawing
function Fighters:hide()
	if self.tag then
		self.tag.bb.Enabled = false
	end
	if not self.visible then
		return
	end
	self.visible = false
	for _, p in self.folder:GetChildren() do
		if p:IsA("BasePart") then
			put(p, HIDE)
		end
	end
	if self.wep then
		for _, q in self.wep.parts do
			put(q.p, HIDE)
		end
	end
end

function Fighters:setWeapon(def)
	if self.wepDef == def then
		return
	end
	if self.wep then
		Weapons.destroy(self.wep)
		self.wep = nil
	end
	self.wepDef = def
	if def then
		self.wep = Weapons.new(def, self.folder)
	end
end

function Fighters:setAlpha(a)
	if math.abs(a - self.alpha) < 0.02 then
		return
	end
	self.alpha = a
	for _, p in self.folder:GetDescendants() do
		if p:IsA("BasePart") then
			p.Transparency = a
		end
	end
end

-- J: 11 joints {x, y} (web pixels). o: {face, t, z, weapon state...}
function Fighters:draw(J, o)
	self.visible = true
	local face = o.face or 1
	local z = o.z or 0
	if self.paint.anim then
		self:recolor(Gfx.paintColor(self.paint, o.t or 0, self.baseColor))
	elseif o.tint then
		self:recolor(o.tint)
	elseif self.curColor ~= self.baseColor then
		self:recolor(self.baseColor)
	end
	-- bones (a body in pieces maps each bone to its own pair of points)
	local cut = o.cut
	local segs = cut and cut.segs
	for i, bn in BONES do
		local A, B
		if segs then
			A, B = J[segs[i][1]], J[segs[i][2]]
		else
			A, B = J[bn[1] + 1], J[bn[2] + 1]
		end
		local cf, len = Gfx.segCF(A.x, A.y, B.x, B.y, z + BONE_Z[i])
		local p = self.bones[i]
		local th = (i == 2 and SPINE or LIMB) * S
		local want = math.max(len, 0.05)
		if math.abs(p.Size.X - want) > 0.02 then
			p.Size = Vector3.new(want, th, th)
		end
		put(p, cf)
	end
	for i = 2, 11 do
		put(self.balls[i], CFrame.new(J[i].x * S, -J[i].y * S, z + BALL_Z[i]))
	end
	-- extra segments of a body in pieces (half a spine, the second half of a cleaved body...)
	self.xparts = self.xparts or {}
	local nx = 0
	if cut then
		for _, e in cut.extra or {} do
			nx += 1
			local p = self.xparts[nx]
			if not p then
				p = Gfx.part("Y", "#ffffff", self.folder)
				self.xparts[nx] = p
			end
			p.Color = self.curColor or self.baseColor
			local A, B = J[e[1]], J[e[2]]
			local cf, len = Gfx.segCF(A.x, A.y, B.x, B.y, z + BONE_Z[e[3]])
			local th = (e[3] == 2 and SPINE or LIMB) * S
			p.Size = Vector3.new(math.max(len, 0.05), th, th)
			put(p, cf)
		end
		if cut.head2 then
			nx += 1
			local p = self.xparts[nx]
			if not p then
				p = Gfx.part("S", "#ffffff", self.folder)
				self.xparts[nx] = p
			end
			p.Shape = Enum.PartType.Ball
			p.Color = self.curColor or self.baseColor
			p.Size = Vector3.new(HEAD * 2 * S, HEAD * 2 * S, HEAD * 2 * S)
			local h = J[cut.head2]
			put(p, CFrame.new(h.x * S, -h.y * S, z - 0.1))
		end
	end
	for k = nx + 1, #self.xparts do
		put(self.xparts[k], HIDE)
	end
	-- head, tilted along the neck
	local H, N = J[1], J[(segs and segs[1][2]) or 2]
	local ux, uy = H.x - N.x, H.y - N.y
	local ul = math.sqrt(ux * ux + uy * uy)
	if ul < 0.01 then
		ux, uy, ul = 0, -1, 1
	end
	ux, uy = ux / ul, uy / ul
	local th = math.atan2(ux, -uy) -- 0 when the head is straight above the neck
	local noHead = o.noHead
	put(self.head, noHead and HIDE or CFrame.new(H.x * S, -H.y * S, z))
	local function headPt(lx, ly)
		lx *= face
		local c, s = math.cos(th), math.sin(th)
		return H.x + lx * c - ly * s, H.y + lx * s + ly * c
	end
	local ex, ey = headPt(4.5, -1.5)
	if noHead then
		put(self.eye, HIDE)
		if self.xA then
			put(self.xA, HIDE)
			put(self.xB, HIDE)
		end
	elseif o.dead then
		-- knocked out cold: X eyes
		if not self.xA then
			self.xA = Gfx.part("B", "#15151c", self.folder)
			self.xB = Gfx.part("B", "#15151c", self.folder)
			self.xA.Size = Vector3.new(7 * S, 1.8 * S, 0.1)
			self.xB.Size = Vector3.new(7 * S, 1.8 * S, 0.1)
		end
		put(self.eye, HIDE)
		local base = Gfx.cf(ex, ey, z + HEAD * S * 0.96, th)
		put(self.xA, base * CFrame.Angles(0, 0, math.pi / 4))
		put(self.xB, base * CFrame.Angles(0, 0, -math.pi / 4))
	else
		put(self.eye, Gfx.cf(ex, ey, z + HEAD * S * 0.95, th))
		if self.xA then
			put(self.xA, HIDE)
			put(self.xB, HIDE)
		end
	end
	-- torso frame
	local Nk, Hp = J[2], J[3]
	local sx, sy = Hp.x - Nk.x, Hp.y - Nk.y
	local sl = math.max(0.01, math.sqrt(sx * sx + sy * sy))
	local sang = math.atan2(sy, sx)
	local t = o.t or 0
	for _, q in self.cos do
		local p = q.p
		if q.at == "head" and noHead then
			put(p, HIDE)
		elseif q.at == "head" then
			local hx, hy = headPt(q.x, q.y)
			local ang = th + math.rad(q.rot or 0) * face
			local cf = Gfx.cf(hx, hy, z + 0.35 + (q.z or 0) * S, ang)
			if q.wedge then
				-- triangle facing the camera; the two halves mirror each other
				cf *= CFrame.Angles(0, q.wedge * face > 0 and -math.pi / 2 or math.pi / 2, 0)
			end
			put(p, cf)
		elseif q.at == "torso" then
			local L = sl + 4 + q.extra
			local want = Vector3.new(L * S, q.w * S, 0.32)
			if p.Size ~= want then
				p.Size = want
			end
			local cx, cy = Nk.x + sx / sl * (L / 2 - 3), Nk.y + sy / sl * (L / 2 - 3)
			put(p, Gfx.cf(cx, cy, z + q.z, sang))
		elseif q.at == "band" then
			local want = Vector3.new(3 * S, q.w * S, 0.34)
			if p.Size ~= want then
				p.Size = want
			end
			put(p, Gfx.cf(Nk.x + sx * q.k, Nk.y + sy * q.k, z + q.z, sang))
		elseif q.at == "chest" then
			local px, py = Nk.x + sx * q.k + face * (q.dx or 0) * math.cos(sang + math.pi / 2), Nk.y + sy * q.k
			put(p, Gfx.cf(px, py, z + q.z, 0))
		elseif q.at == "sash" then
			local want = Vector3.new(sl * 1.2 * S, 3.5 * S, 0.34)
			if p.Size ~= want then
				p.Size = want
			end
			put(p, Gfx.cf(Nk.x + sx * 0.5, Nk.y + sy * 0.5, z + q.z, sang + face * 0.6))
		elseif q.at == "cape" then
			local L = q.short and 16 or 34
			local sway = math.sin(t * 6) * 0.08
			local ang = math.pi / 2 + (-face * (0.25 + math.min(0.9, math.abs(o.vx or 0) / 500))) + sway
			if q.short then
				ang += -face * 0.5
			end
			local want = Vector3.new(L * S, (q.short and 4 or 13) * S, 0.12)
			if p.Size ~= want then
				p.Size = want
			end
			put(p, Gfx.cf(Nk.x + math.cos(ang) * L / 2, Nk.y + 2 + math.sin(ang) * L / 2, z + q.z, ang))
		elseif q.at == "foot" then
			local F = J[q.foot]
			if q.air and o.grounded then
				put(p, HIDE)
			else
				local flick = q.air and (0.7 + 0.3 * math.sin(t * 40)) or 1
				put(p, Gfx.cf(F.x + face * (q.dx or 0), F.y + (q.dy or 0) * flick, z + q.z, 0))
			end
		end
	end
	-- wounds follow their bone
	for _, w in self.wounds do
		local bn = BONES[w.bone]
		if bn then
			local A, B = J[bn[1] + 1], J[bn[2] + 1]
			if segs then
				A, B = J[segs[w.bone][1]], J[segs[w.bone][2]]
			end
			local wx, wy = A.x + (B.x - A.x) * w.t, A.y + (B.y - A.y) * w.t
			put(w.p, CFrame.new(wx * S, -wy * S, z + 0.18))
		end
	end
	-- weapon in hand
	if self.wep then
		local def = self.wepDef
		if def.kind == "melee" and o.blade then
			local b = o.blade
			Weapons.place(self.wep, b[1], b[2], b[5], face < 0, z + 0.45, nil, batch)
		elseif def.kind == "throw" then
			local hx, hy = J[7].x, J[7].y
			Weapons.place(self.wep, hx, hy, 0, false, z + 0.45, nil, batch)
		elseif o.grip then
			local aim = o.aim or 0
			Weapons.place(self.wep, o.grip[1], o.grip[2], aim, math.cos(aim) < 0, z + 0.45, nil, batch)
		end
	end
end

-- a crisp dark outline like the web game's ink lines (Roblox shows up to 31 of these at once)
function Fighters:setOutline(on, col)
	if on and not self.hl then
		local h = Instance.new("Highlight")
		h.FillTransparency = 1
		h.OutlineColor = col or Color3.fromRGB(12, 10, 18)
		h.OutlineTransparency = 0
		h.DepthMode = Enum.HighlightDepthMode.Occluded
		h.Adornee = self.folder
		h.Parent = self.folder
		self.hl = h
	elseif not on and self.hl then
		self.hl:Destroy()
		self.hl = nil
	end
end

function Fighters:destroy()
	if self.tag then
		self.tag.a:Destroy()
		self.tag = nil
	end
	if self.wep then
		Weapons.destroy(self.wep)
	end
	self.folder:Destroy()
end

return Fighters

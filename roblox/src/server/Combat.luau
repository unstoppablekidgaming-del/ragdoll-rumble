-- Ragdoll Rumble combat, run by the server: fighters, moves, combos, guns, blocking, deaths
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")
local Debris = game:GetService("Debris")

local Config = require(ReplicatedStorage.Shared.Config)
local Knock = require(ReplicatedStorage.Shared.Knock)
local Ragdoll = require(script.Parent.Ragdoll)
local Weapons = require(script.Parent.Weapons)

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local FxRemote = Remotes:WaitForChild("Fx") :: RemoteEvent
local KnockRemote = Remotes:WaitForChild("Knock") :: RemoteEvent

export type Fighter = {
	model: Model,
	hum: Humanoid,
	hrp: BasePart,
	player: Player?,
	bot: boolean,
	name: string,
	alive: boolean,
	frozen: boolean,
	face: number,
	nextAct: number,
	stunUntil: number,
	invUntil: number,
	block: boolean,
	blockStart: number,
	weapon: string?,
	ammo: number,
	lastHit: { target: any, move: string, t: number }?,
	lastAttacker: any,
	lastAttackT: number,
	lastKnock: Vector3?,
	blood: Color3,
}

local Combat = {}
Combat.fighters = {} :: { Fighter }
Combat.onDeath = nil :: ((Fighter, Fighter?) -> ())?

function Combat.fx(...)
	FxRemote:FireAllClients(...)
end

function Combat.register(model: Model, player: Player?, name: string): Fighter
	local hum = model:WaitForChild("Humanoid") :: Humanoid
	local hrp = model:WaitForChild("HumanoidRootPart") :: BasePart
	hum.BreakJointsOnDeath = false
	hum.UseJumpPower = false
	hum.JumpHeight = Config.JumpHeight
	hum.WalkSpeed = Config.WalkSpeed
	hum.MaxHealth = 100
	hum.Health = 100
	hum.DisplayName = name
	-- each fighter bleeds the colour of their own body (a touch darker, so it reads as wet)
	local torso = (model:FindFirstChild("UpperTorso") or model:FindFirstChild("Torso")) :: BasePart?
	local blood = torso and torso.Color:Lerp(Color3.new(0, 0, 0), 0.25) or Color3.fromRGB(120, 0, 0)
	local F: Fighter = {
		model = model,
		hum = hum,
		hrp = hrp,
		player = player,
		bot = player == nil,
		name = name,
		alive = true,
		frozen = false,
		face = 1,
		nextAct = 0,
		stunUntil = 0,
		invUntil = os.clock() + Config.SpawnInvuln,
		block = false,
		blockStart = 0,
		weapon = nil,
		ammo = 0,
		lastHit = nil,
		lastAttacker = nil,
		lastAttackT = 0,
		lastKnock = nil,
		blood = blood,
	}
	CollectionService:AddTag(model, "Fighter")
	hum.Died:Connect(function()
		Combat.died(F)
	end)
	table.insert(Combat.fighters, F)
	return F
end

function Combat.of(inst: Instance): Fighter?
	for _, F in Combat.fighters do
		if inst:IsDescendantOf(F.model) then
			return F
		end
	end
	return nil
end

function Combat.byPlayer(plr: Player): Fighter?
	for _, F in Combat.fighters do
		if F.player == plr and F.alive then
			return F
		end
	end
	return nil
end

function Combat.alive(): { Fighter }
	local t = {}
	for _, F in Combat.fighters do
		if F.alive then
			table.insert(t, F)
		end
	end
	return t
end

function Combat.clear()
	for _, F in Combat.fighters do
		if F.model.Parent then
			F.model:Destroy()
		end
	end
	table.clear(Combat.fighters)
end

-- push a fighter (players simulate their own body, so their screen applies it)
local function knock(T: Fighter, v: Vector3, down: number?, stun: number?)
	local now = os.clock()
	T.stunUntil = math.max(T.stunUntil, now + (stun or 0))
	T.lastKnock = v
	if T.player then
		KnockRemote:FireClient(T.player, v, down or 0, stun or 0)
	else
		Knock(T.hrp, T.hum, v, down)
	end
end
Combat.knock = knock

function Combat.drop(F: Fighter)
	F.weapon = nil
	F.ammo = 0
	local held = F.model:FindFirstChild("HeldWeapon")
	if held then
		held:Destroy()
	end
	F.model:SetAttribute("Weapon", nil)
	F.model:SetAttribute("Ammo", nil)
end

function Combat.equip(F: Fighter, id: string): boolean
	if F.weapon or not F.alive then
		return false
	end
	local W = Config.Weapons[id]
	F.weapon = id
	F.ammo = W.ammo or 0
	Weapons.attach(F.model, id)
	F.model:SetAttribute("Weapon", id)
	F.model:SetAttribute("Ammo", W.kind == "gun" and F.ammo or nil)
	Combat.fx("equip", F.model, id)
	return true
end

local function hit(F: Fighter?, T: Fighter, dmg: number, kv: Vector3, stun: number?, down: number?, move: string, at: Vector3?)
	local now = os.clock()
	if not T.alive or now < T.invUntil then
		return
	end
	if T.block then
		if F and now - T.blockStart < Config.ParryWindow and move ~= "gun" then
			-- parry: the attacker is thrown off balance instead
			F.stunUntil = now + 0.8
			knock(F, Vector3.new(-F.face * 45, 18, 0), 0, 0.8)
			Combat.fx("text", T.hrp.Position + Vector3.new(0, 4, 0), "PARRY!", Color3.fromRGB(120, 220, 255))
			Combat.fx("block", T.model, true)
			return
		end
		dmg *= Config.BlockFactor
		kv *= 0.25
		stun = 0
		down = nil
		Combat.fx("block", T.model, false)
	end
	T.lastAttacker = F
	T.lastAttackT = now
	if F then
		F.lastHit = { target = T, move = move, t = now }
	end
	local pos = at or (T.hrp.Position + Vector3.new(0, 1, 0))
	local dir = kv.Magnitude > 0.1 and kv.Unit or Vector3.yAxis
	Combat.fx("blood", pos, dir, math.clamp(math.floor(dmg / 2.5), 3, 16), T.blood)
	Combat.fx("hit", T.model, dmg, move)
	knock(T, kv, down, stun)
	T.hum:TakeDamage(dmg)
end
Combat.hit = hit

-- living fighters in front of F, nearest first
local function inFront(F: Fighter, range: number, height: number): { Fighter }
	local list = {}
	local p = F.hrp.Position
	for _, G in Combat.fighters do
		if G ~= F and G.alive then
			local d = G.hrp.Position - p
			local fwd = d.X * F.face
			if fwd > -1.5 and fwd <= range and math.abs(d.Y) <= height then
				table.insert(list, { G = G, d = math.abs(d.X) + math.abs(d.Y) * 0.5 })
			end
		end
	end
	table.sort(list, function(a, b)
		return a.d < b.d
	end)
	local out = {}
	for _, e in list do
		table.insert(out, e.G)
	end
	return out
end

local function skyKick(F: Fighter, T: Fighter)
	F.lastHit = nil
	local d = T.hrp.Position - F.hrp.Position
	F.face = d.X >= 0 and 1 or -1
	Combat.fx("swing", F.model, "kick")
	knock(F, d.Unit * 85 + Vector3.new(0, 18, 0), 0, 0)
	task.delay(0.22, function()
		if F.alive and T.alive and (T.hrp.Position - F.hrp.Position).Magnitude < 11 then
			hit(F, T, 20, Vector3.new(F.face * 95, 26, 0), 0.5, 0.5, "skykick")
			Combat.fx("text", T.hrp.Position + Vector3.new(0, 4, 0), "COMBO · SKY KICK", Color3.fromRGB(255, 210, 60))
		end
	end)
end

local function melee(F: Fighter, move: string)
	local now = os.clock()
	local spec = Config.Moves[move]
	F.nextAct = now + spec.cd
	local last = F.lastHit
	if move == "kick" and last and last.move == "upper" and now - last.t < 1.1 then
		local T = last.target :: Fighter
		if T.alive and T.hum.FloorMaterial == Enum.Material.Air and (T.hrp.Position - F.hrp.Position).Magnitude < 32 then
			skyKick(F, T)
			return
		end
	end
	Combat.fx("swing", F.model, move)
	local T = inFront(F, spec.range, spec.height)[1]
	if not T then
		return
	end
	local dmg, ky, combo = spec.dmg, spec.ky, nil
	if move == "upper" and last and last.move == "kick" and last.target == T and now - last.t < 1.2 then
		dmg += 8
		ky = 80
		combo = "LAUNCHER"
	end
	hit(F, T, dmg, Vector3.new(F.face * spec.kx, ky, 0), spec.stun, spec.down, move)
	if combo then
		Combat.fx("text", T.hrp.Position + Vector3.new(0, 4, 0), "COMBO · " .. combo, Color3.fromRGB(255, 210, 60))
	end
end

local function swingWeapon(F: Fighter, W: any)
	F.nextAct = os.clock() + W.cd
	Combat.fx("swing", F.model, "weapon")
	local n = 0
	for _, T in inFront(F, W.range, W.height) do
		hit(F, T, W.dmg, Vector3.new(F.face * W.kx, W.ky, 0), W.stun, W.down, F.weapon or "weapon")
		n += 1
		if n >= 3 then
			break
		end
	end
end

local rayParams = RaycastParams.new()
rayParams.FilterType = Enum.RaycastFilterType.Exclude

local function shoot(F: Fighter, W: any, aim: Vector3)
	F.nextAct = os.clock() + W.cd
	F.ammo -= 1
	F.model:SetAttribute("Ammo", F.ammo)
	local a = Vector3.new(aim.X, aim.Y, 0)
	if a.Magnitude < 0.1 then
		a = Vector3.new(F.face, 0, 0)
	end
	a = a.Unit
	local origin = F.hrp.Position + Vector3.new(0, 1.5, 0) + a * 2.5
	rayParams.FilterDescendantsInstances = { F.model, workspace.Fx, workspace.Pickups }
	local ends = {}
	for _ = 1, W.pellets do
		local ang = math.atan2(a.Y, a.X) + (math.random() * 2 - 1) * W.spread
		local dir = Vector3.new(math.cos(ang), math.sin(ang), 0)
		local res = workspace:Raycast(origin, dir * W.range, rayParams)
		table.insert(ends, res and res.Position or origin + dir * W.range)
		if res then
			local G = Combat.of(res.Instance)
			if G and G.alive then
				local dmg = W.dmg * (res.Instance.Name == "Head" and 1.5 or 1)
				hit(F, G, dmg, dir * W.kx + Vector3.new(0, W.ky, 0), 0.1, nil, "gun", res.Position)
			elseif G then
				-- bodies can still be shot
				Combat.fx("blood", res.Position, dir, 4, G.blood)
				local p = res.Instance :: BasePart
				p.AssemblyLinearVelocity += dir * 25
			elseif not res.Instance.Anchored then
				local p = res.Instance :: BasePart
				p:ApplyImpulse(dir * p.AssemblyMass * 20)
			end
		end
	end
	Combat.fx("shot", F.model, origin, ends, F.weapon)
	if F.ammo <= 0 then
		Combat.drop(F)
		Combat.fx("text", F.hrp.Position + Vector3.new(0, 4, 0), "Out of ammo", Color3.fromRGB(200, 200, 200))
	end
end

local function throw(F: Fighter, aim: Vector3)
	local id = F.weapon
	if not id then
		return
	end
	F.nextAct = os.clock() + 0.4
	Combat.drop(F)
	local a = Vector3.new(aim.X, aim.Y, 0)
	if a.Magnitude < 0.1 then
		a = Vector3.new(F.face, 0, 0)
	end
	a = a.Unit
	Combat.fx("swing", F.model, "weapon")
	local m = Weapons.makeModel(id, false)
	local grip = m.PrimaryPart :: BasePart
	m:PivotTo(CFrame.lookAt(F.hrp.Position + Vector3.new(0, 1.5, 0) + a * 2.5, F.hrp.Position + a * 10))
	grip.CanTouch = true
	grip.Massless = false
	m.Parent = workspace.Fx
	pcall(function()
		grip:SetNetworkOwner(nil)
	end)
	grip.AssemblyLinearVelocity = a * 110 + Vector3.new(0, 12, 0)
	grip.AssemblyAngularVelocity = Vector3.new(0, 0, -F.face * 25)
	local done = false
	grip.Touched:Connect(function(part)
		if done then
			return
		end
		local G = Combat.of(part)
		if G and G ~= F and G.alive then
			done = true
			hit(F, G, Config.ThrowDamage, a * 55 + Vector3.new(0, 20, 0), 0.35, nil, "throw")
			m:Destroy()
		end
	end)
	Debris:AddItem(m, 2.5)
end

-- every attack request, from a player's screen or a bot, comes through here
function Combat.action(F: Fighter, kind: string, aim: Vector3?, face: number?)
	local now = os.clock()
	if not F.alive or F.frozen then
		return
	end
	if kind == "block" then
		if not F.block then
			F.block = true
			F.blockStart = now
			F.model:SetAttribute("Block", true)
		end
		return
	elseif kind == "unblock" then
		F.block = false
		F.model:SetAttribute("Block", nil)
		return
	end
	if now < F.stunUntil or now < F.nextAct or F.block then
		return
	end
	if face == 1 or face == -1 then
		F.face = face
	end
	local dir = aim or Vector3.new(F.face, 0, 0)
	if kind == "attack" then
		local W = F.weapon and Config.Weapons[F.weapon]
		if W and W.kind == "gun" then
			shoot(F, W, dir)
		elseif W then
			swingWeapon(F, W)
		else
			melee(F, "jab")
		end
	elseif kind == "kick" or kind == "upper" then
		melee(F, kind)
	elseif kind == "throw" then
		throw(F, dir)
	end
end

function Combat.died(F: Fighter)
	if not F.alive then
		return
	end
	F.alive = false
	F.block = false
	Combat.drop(F)
	local push = (F.lastKnock or Vector3.zero) * 0.8
	Ragdoll.apply(F.model, push)
	Combat.fx("death", F.model, F.hrp.Position, F.blood)
	local killer = (F.lastAttacker and os.clock() - F.lastAttackT < 6) and F.lastAttacker or nil
	if killer == F then
		killer = nil
	end
	Combat.fx("feed", killer and (killer.name .. " took out " .. F.name) or (F.name .. " fell"))
	if Combat.onDeath then
		Combat.onDeath(F, killer)
	end
end

return Combat

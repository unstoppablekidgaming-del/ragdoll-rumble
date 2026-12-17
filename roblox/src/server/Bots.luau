-- Bots: fill empty slots, chase the nearest enemy, grab weapons, jump gaps, use combos
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Combat = require(script.Parent.Combat)
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local Bots = {}

local NAMES = { "Bot Rex", "Bot Juno", "Bot Pike", "Bot Vex", "Bot Moss", "Bot Kit", "Bot Brix", "Bot Zed" }
local COLORS = {
	Color3.fromRGB(230, 70, 70),
	Color3.fromRGB(70, 140, 240),
	Color3.fromRGB(80, 200, 90),
	Color3.fromRGB(240, 190, 50),
	Color3.fromRGB(170, 90, 230),
	Color3.fromRGB(240, 130, 40),
	Color3.fromRGB(60, 210, 210),
	Color3.fromRGB(235, 100, 180),
}
-- Roblox's standard R15 animations, so bots walk and jump like players
local ANIMS = {
	idle = "rbxassetid://507766666",
	run = "rbxassetid://507767714",
	jump = "rbxassetid://507765000",
	fall = "rbxassetid://507767968",
}

type BotState = {
	F: Combat.Fighter,
	think: number,
	blockUntil: number,
	tracks: { [string]: AnimationTrack },
	playing: string?,
	aimErr: number,
}

local bots: { BotState } = {}

function Bots.spawn(i: number, pos: Vector3): Combat.Fighter
	local desc = Instance.new("HumanoidDescription")
	local c = COLORS[(i - 1) % #COLORS + 1]
	desc.HeadColor = c
	desc.TorsoColor = c
	desc.LeftArmColor = c
	desc.RightArmColor = c
	desc.LeftLegColor = c
	desc.RightLegColor = c
	local model = Players:CreateHumanoidModelFromDescriptionAsync(desc, Enum.HumanoidRigType.R15)
	local name = NAMES[(i - 1) % #NAMES + 1]
	model.Name = name
	local animate = model:FindFirstChild("Animate")
	if animate then
		animate:Destroy()
	end
	model:PivotTo(CFrame.lookAt(pos + Vector3.new(0, 3, 0), pos + Vector3.new(pos.X > 0 and -10 or 10, 3, 0)))
	model.Parent = workspace.Fighters
	local F = Combat.register(model, nil, name)
	pcall(function()
		F.hrp:SetNetworkOwner(nil)
	end)
	local animator = F.hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", F.hum)
	local tracks = {}
	for k, id in ANIMS do
		local a = Instance.new("Animation")
		a.AnimationId = id
		local ok, tr = pcall(function()
			return (animator :: Animator):LoadAnimation(a)
		end)
		if ok then
			tracks[k] = tr
		end
	end
	table.insert(bots, { F = F, think = 0, blockUntil = 0, tracks = tracks, playing = nil, aimErr = 0 })
	return F
end

function Bots.clear()
	table.clear(bots)
end

local downParams = RaycastParams.new()
downParams.FilterType = Enum.RaycastFilterType.Include

local function solidsFilter()
	local arena = workspace:FindFirstChild("Arena")
	downParams.FilterDescendantsInstances = arena and { arena } or {}
end

local function groundAt(x: number, y: number): boolean
	return workspace:Raycast(Vector3.new(x, y, 0), Vector3.new(0, -40, 0), downParams) ~= nil
end

local function play(B: BotState, name: string)
	if B.playing == name then
		return
	end
	if B.playing and B.tracks[B.playing] then
		B.tracks[B.playing]:Stop(0.15)
	end
	B.playing = name
	local tr = B.tracks[name]
	if tr then
		tr:Play(0.15)
	end
end

local function nearestEnemy(F: Combat.Fighter): Combat.Fighter?
	local best, bd = nil, math.huge
	for _, G in Combat.fighters do
		if G ~= F and G.alive then
			local d = (G.hrp.Position - F.hrp.Position).Magnitude
			if d < bd then
				best, bd = G, d
			end
		end
	end
	return best
end

local function nearestPickup(F: Combat.Fighter): Vector3?
	local best, bd = nil, 45
	for _, m in workspace.Pickups:GetChildren() do
		if m:IsA("Model") then
			local p = m:GetPivot().Position
			local d = (p - F.hrp.Position).Magnitude
			if d < bd then
				best, bd = p, d
			end
		end
	end
	return best
end

local function think(B: BotState, now: number)
	local F = B.F
	local hum, hrp = F.hum, F.hrp
	local me = hrp.Position
	local T = nearestEnemy(F)
	if not T or F.frozen or now < F.stunUntil then
		hum:Move(Vector3.zero)
		return
	end
	local d = T.hrp.Position - me
	local dir = d.X >= 0 and 1 or -1
	local dist = math.abs(d.X)
	local W = F.weapon and Config.Weapons[F.weapon]
	local want = dir
	local goal = T.hrp.Position
	-- turn to face the enemy when standing still to fight
	if (hrp.CFrame.LookVector.X >= 0 and 1 or -1) ~= dir and dist < 70 then
		hrp.CFrame = CFrame.lookAt(me, me + Vector3.new(dir, 0, 0))
	end

	-- unarmed and a weapon is closer than the fight: go get it
	if not F.weapon then
		local pk = nearestPickup(F)
		if pk and (pk - me).Magnitude < dist then
			goal = pk
			want = pk.X >= me.X and 1 or -1
		end
	end

	-- blocking when someone is right on top of us, now and then
	if now < B.blockUntil then
		hum:Move(Vector3.zero)
		return
	elseif F.block then
		Combat.action(F, "unblock")
	end
	if dist < 6 and math.abs(d.Y) < 4 and math.random() < 0.05 then
		B.blockUntil = now + 0.45
		Combat.action(F, "block")
		return
	end

	if goal == T.hrp.Position then
		if W and W.kind == "gun" then
			-- keep some distance and shoot when roughly level
			if dist < 12 then
				want = -dir
			elseif dist < 50 then
				want = 0
			end
			if dist < 70 and math.abs(d.Y) < 10 and math.random() < 0.55 then
				B.aimErr = (math.random() - 0.5) * 0.25
				local a = Vector3.new(d.X, d.Y + 1, 0).Unit
				local ang = math.atan2(a.Y, a.X) + B.aimErr
				Combat.action(F, "attack", Vector3.new(math.cos(ang), math.sin(ang), 0), dir)
			end
		else
			local reach = W and W.range or 4.5
			if dist < reach and math.abs(d.Y) < 4.5 then
				want = 0
				F.face = dir
				if math.random() < 0.6 then
					local last = F.lastHit
					local move = "attack"
					if not W then
						if last and last.target == T and now - last.t < 0.7 and last.move == "kick" then
							move = "upper" -- launcher
						elseif last and last.target == T and now - last.t < 0.9 and last.move == "upper" then
							move = "kick" -- sky kick
						else
							local r = math.random()
							move = r < 0.6 and "attack" or r < 0.85 and "kick" or "upper"
						end
					end
					Combat.action(F, move, Vector3.new(dir, 0, 0), dir)
				end
			end
			-- airborne target after an uppercut: chase it with the sky kick
			if not W and F.lastHit and F.lastHit.move == "upper" and now - F.lastHit.t < 1 and T.hum.FloorMaterial == Enum.Material.Air then
				Combat.action(F, "kick", nil, dir)
			end
		end
	end

	-- don't walk off ledges unless the goal is across a gap we can jump
	local grounded = hum.FloorMaterial ~= Enum.Material.Air
	if want ~= 0 and grounded and not groundAt(me.X + want * 4, me.Y) then
		local across = (goal.X - me.X) * want > 6 and groundAt(me.X + want * 13, me.Y + 4)
		if across then
			hum.Jump = true
		else
			want = 0
		end
	end
	-- walls and higher targets: jump
	if want ~= 0 and workspace:Raycast(me + Vector3.new(0, -1.5, 0), Vector3.new(want * 3, 0, 0), downParams) then
		hum.Jump = true
	end
	if goal.Y - me.Y > 5 and math.abs(goal.X - me.X) < 16 and grounded then
		hum.Jump = true
	end
	hum:Move(Vector3.new(want, 0, 0))
end

RunService.Heartbeat:Connect(function(dt)
	local now = os.clock()
	solidsFilter()
	for _, B in bots do
		local F = B.F
		if F.alive and F.hrp.Parent then
			-- stay on the fighting plane
			local p = F.hrp.Position
			if math.abs(p.Z) > 0.05 then
				F.hrp.CFrame = F.hrp.CFrame - Vector3.new(0, 0, p.Z)
				local v = F.hrp.AssemblyLinearVelocity
				F.hrp.AssemblyLinearVelocity = Vector3.new(v.X, v.Y, 0)
			end
			B.think -= dt
			if B.think <= 0 then
				B.think = 0.1 + math.random() * 0.06
				think(B, now)
			end
			local st = F.hum:GetState()
			if st == Enum.HumanoidStateType.Jumping then
				play(B, "jump")
			elseif st == Enum.HumanoidStateType.Freefall then
				play(B, "fall")
			elseif F.hum.MoveDirection.Magnitude > 0.1 then
				play(B, "run")
			else
				play(B, "idle")
			end
		elseif B.playing then
			play(B, "none")
		end
	end
end)

return Bots

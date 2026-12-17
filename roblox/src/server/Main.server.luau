-- Ragdoll Rumble (Roblox): rounds, spawning, player input, pickups
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Arenas = require(script.Parent.Arenas)
local Combat = require(script.Parent.Combat)
local Bots = require(script.Parent.Bots)
local Weapons = require(script.Parent.Weapons)

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local ActionRemote = Remotes:WaitForChild("Action") :: RemoteEvent

Players.CharacterAutoLoads = false

local function setStatus(text: string)
	workspace:SetAttribute("Status", text)
end

-- leaderboard
Players.PlayerAdded:Connect(function(plr)
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	local wins = Instance.new("IntValue")
	wins.Name = "Wins"
	wins.Parent = ls
	local kos = Instance.new("IntValue")
	kos.Name = "KOs"
	kos.Parent = ls
	ls.Parent = plr
end)

-- input from players' screens
local VALID = { attack = true, kick = true, upper = true, block = true, unblock = true, throw = true }
ActionRemote.OnServerEvent:Connect(function(plr, kind, aim, face)
	if type(kind) ~= "string" or not VALID[kind] then
		return
	end
	if aim ~= nil and (typeof(aim) ~= "Vector3" or aim.Magnitude ~= aim.Magnitude) then
		return
	end
	if face ~= nil and type(face) ~= "number" then
		return
	end
	local F = Combat.byPlayer(plr)
	if F then
		Combat.action(F, kind, aim, face)
	end
end)

-- kill credit
Combat.onDeath = function(_victim, killer)
	if killer and killer.player then
		local ls = killer.player:FindFirstChild("leaderstats")
		local k = ls and ls:FindFirstChild("KOs") :: IntValue?
		if k then
			k.Value += 1
		end
	end
end

-- pickups
local arena: Arenas.Arena? = nil
local function trySpawnPickup()
	if not arena or #workspace.Pickups:GetChildren() >= 3 then
		return
	end
	local spots = arena.pickups
	local pos = spots[math.random(1, #spots)]
	for _, m in workspace.Pickups:GetChildren() do
		if m:IsA("Model") and (m:GetPivot().Position - pos).Magnitude < 4 then
			return
		end
	end
	Weapons.spawnPickup(pos, Weapons.random(), function(hit, _m, id)
		local F = Combat.of(hit)
		if F and F.alive and not F.weapon then
			return Combat.equip(F, id)
		end
		return false
	end)
end

-- falling off the stage or into lava
RunService.Heartbeat:Connect(function()
	if not arena then
		return
	end
	for _, F in Combat.fighters do
		if F.alive and F.hrp.Parent and F.hrp.Position.Y < arena.killY then
			F.hum.Health = 0
		end
	end
end)

local function spawnPlayer(plr: Player, pos: Vector3): boolean
	local ok = pcall(function()
		plr:LoadCharacterAsync()
	end)
	local char = plr.Character
	if not ok or not char then
		return false
	end
	local face = pos.X > 0 and -1 or 1
	char:PivotTo(CFrame.lookAt(pos + Vector3.new(0, 3, 0), pos + Vector3.new(face * 10, 3, 0)))
	Combat.register(char, plr, plr.DisplayName)
	return true
end

local function freeze(on: boolean)
	for _, F in Combat.fighters do
		F.frozen = on
		F.hum.WalkSpeed = on and 0 or Config.WalkSpeed
		F.hum.JumpHeight = on and 0 or Config.JumpHeight
	end
end

local function shuffle<T>(t: { T }): { T }
	local c = table.clone(t)
	for i = #c, 2, -1 do
		local j = math.random(1, i)
		c[i], c[j] = c[j], c[i]
	end
	return c
end

local function cleanup()
	Bots.clear()
	Combat.clear()
	for _, plr in Players:GetPlayers() do
		if plr.Character then
			plr.Character:Destroy()
			plr.Character = nil
		end
	end
	workspace.Pickups:ClearAllChildren()
	workspace.Fx:ClearAllChildren()
	Combat.fx("clear")
end

local round = 0
local mapIdx = 0
while true do
	if #Players:GetPlayers() == 0 then
		setStatus("Waiting for players...")
		task.wait(1)
		continue
	end
	round += 1
	mapIdx = mapIdx % #Arenas.order + 1
	cleanup()
	arena = Arenas.build(Arenas.order[mapIdx])
	local a = arena :: Arenas.Arena
	setStatus("Round " .. round .. " · " .. a.name)

	local spawns = shuffle(a.spawns)
	local slot = 0
	for _, plr in Players:GetPlayers() do
		slot += 1
		if slot > #spawns then
			break
		end
		spawnPlayer(plr, spawns[slot])
	end
	local need = math.max(0, Config.BotFill - #Combat.fighters)
	for i = 1, need do
		slot += 1
		if slot > #spawns then
			break
		end
		Bots.spawn(i, spawns[slot])
	end

	freeze(true)
	for n = 3, 1, -1 do
		setStatus(a.name .. " · " .. n)
		task.wait(0.8)
	end
	freeze(false)
	setStatus("FIGHT!")
	for _, F in Combat.fighters do
		F.invUntil = os.clock() + Config.SpawnInvuln
	end

	local t0 = os.clock()
	local nextPickup = 2
	local shownFight = true
	while true do
		task.wait(0.2)
		local alive = Combat.alive()
		if #alive <= 1 or os.clock() - t0 > Config.RoundTime then
			break
		end
		if shownFight and os.clock() - t0 > 1.2 then
			shownFight = false
			setStatus("")
		end
		nextPickup -= 0.2
		if nextPickup <= 0 then
			nextPickup = 5
			trySpawnPickup()
		end
		if os.clock() - t0 > Config.RoundTime - 10 then
			setStatus("Round ends in " .. math.ceil(Config.RoundTime - (os.clock() - t0)))
		end
	end

	local alive = Combat.alive()
	if #alive == 1 then
		local W = alive[1]
		setStatus(W.name .. " wins the round!")
		if W.player then
			local ls = W.player:FindFirstChild("leaderstats")
			local w = ls and ls:FindFirstChild("Wins") :: IntValue?
			if w then
				w.Value += 1
			end
		end
	elseif #alive == 0 then
		setStatus("Nobody made it!")
	else
		setStatus("Time's up: it's a draw!")
	end
	task.wait(4)
end

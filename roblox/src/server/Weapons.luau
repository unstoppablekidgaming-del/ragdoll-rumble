-- Weapon models (built from parts) and the floating pickups that spawn around the arena
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local Weapons = {}

local DARK = Color3.fromRGB(35, 35, 40)
local METAL = Color3.fromRGB(150, 155, 165)
local WOOD = Color3.fromRGB(120, 80, 45)

-- each piece: size, offset from the grip (the barrel / blade points along -Z), colour, material
local SHAPES: { [string]: { { any } } } = {
	pistol = {
		{ Vector3.new(0.35, 0.9, 0.5), Vector3.new(0, -0.2, 0.1), DARK },
		{ Vector3.new(0.35, 0.45, 1.5), Vector3.new(0, 0.3, -0.45), DARK },
	},
	rifle = {
		{ Vector3.new(0.35, 0.8, 0.45), Vector3.new(0, -0.25, 0.1), DARK },
		{ Vector3.new(0.4, 0.55, 3.2), Vector3.new(0, 0.3, -0.9), DARK },
		{ Vector3.new(0.3, 0.9, 0.5), Vector3.new(0, -0.3, -0.9), DARK },
		{ Vector3.new(0.35, 0.6, 1.2), Vector3.new(0, 0.2, 1.1), WOOD },
	},
	shotgun = {
		{ Vector3.new(0.35, 0.8, 0.45), Vector3.new(0, -0.25, 0.1), DARK },
		{ Vector3.new(0.4, 0.45, 3.4), Vector3.new(0, 0.3, -1.1), METAL },
		{ Vector3.new(0.4, 0.4, 1.4), Vector3.new(0, 0, -1.2), WOOD },
		{ Vector3.new(0.35, 0.6, 1.3), Vector3.new(0, 0.2, 1.1), WOOD },
	},
	katana = {
		{ Vector3.new(0.3, 0.3, 1.2), Vector3.new(0, 0, 0.3), DARK },
		{ Vector3.new(0.9, 0.2, 0.2), Vector3.new(0, 0, -0.35), Color3.fromRGB(200, 170, 60) },
		{ Vector3.new(0.12, 0.35, 4), Vector3.new(0, 0, -2.4), Color3.fromRGB(225, 230, 240), Enum.Material.Metal },
	},
	bat = {
		{ Vector3.new(0.3, 0.3, 1.4), Vector3.new(0, 0, 0.2), Color3.fromRGB(60, 40, 25) },
		{ Vector3.new(0.5, 0.5, 3.4), Vector3.new(0, 0, -2.0), WOOD, Enum.Material.Wood },
	},
}

function Weapons.makeModel(id: string, anchored: boolean): Model
	local m = Instance.new("Model")
	m.Name = id
	local grip: BasePart? = nil
	for i, s in SHAPES[id] do
		local p = Instance.new("Part")
		p.Name = i == 1 and "Grip" or "Piece"
		p.Size = s[1]
		p.Color = s[3]
		p.Material = s[4] or Enum.Material.SmoothPlastic
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.Massless = true
		p.Anchored = anchored
		p.CastShadow = false
		if grip then
			p.CFrame = grip.CFrame * CFrame.new(s[2] - SHAPES[id][1][2])
			local w = Instance.new("WeldConstraint")
			w.Part0 = grip
			w.Part1 = p
			w.Parent = p
		else
			p.CFrame = CFrame.new()
			grip = p
		end
		p.Parent = m
	end
	m.PrimaryPart = grip
	return m
end

-- put a weapon in a fighter's right hand
function Weapons.attach(character: Model, id: string): Model?
	local hand = (character:FindFirstChild("RightHand") or character:FindFirstChild("Right Arm")) :: BasePart?
	if not hand then
		return nil
	end
	local m = Weapons.makeModel(id, false)
	local grip = m.PrimaryPart :: BasePart
	local down = hand.Name == "RightHand" and hand.Size.Y * 0.4 or hand.Size.Y * 0.5
	-- the barrel / blade continues straight out of the fist, along the arm
	local c0 = CFrame.new(0, -down, 0) * CFrame.Angles(math.rad(-90), 0, 0)
	m:PivotTo(hand.CFrame * c0)
	local w = Instance.new("Weld")
	w.Part0 = hand
	w.Part1 = grip
	w.C0 = c0
	w.Parent = grip
	m.Name = "HeldWeapon"
	m.Parent = character
	return m
end

-- floating pickups
local pickupFolder = workspace:WaitForChild("Pickups")

function Weapons.spawnPickup(pos: Vector3, id: string, onTouch: (BasePart, Model, string) -> boolean)
	local m = Weapons.makeModel(id, true)
	m:PivotTo(CFrame.new(pos + Vector3.new(0, 1.5, 0)) * CFrame.Angles(0, math.rad(90), math.rad(-20)))
	local zone = Instance.new("Part")
	zone.Name = "Zone"
	zone.Anchored = true
	zone.CanCollide = false
	zone.CanQuery = false
	zone.Transparency = 1
	zone.Size = Vector3.new(4, 5, 8)
	zone.Position = pos + Vector3.new(0, 1.5, 0)
	zone.Parent = m
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 230, 140)
	glow.Range = 8
	glow.Parent = zone
	local taken = false
	zone.Touched:Connect(function(hit)
		if taken then
			return
		end
		if onTouch(hit, m, id) then
			taken = true
			m:Destroy()
		end
	end)
	m.Parent = pickupFolder
	return m
end

function Weapons.random(): string
	return Config.WeaponList[math.random(1, #Config.WeaponList)]
end

return Weapons

-- Turns a character into a floppy ragdoll: every joint motor becomes a limited ball-socket
local Ragdoll = {}

function Ragdoll.apply(model: Model, push: Vector3?)
	for _, m in model:GetDescendants() do
		if m:IsA("Motor6D") and m.Part0 and m.Part1 and m.Name ~= "RootJoint" and m.Name ~= "Root" then
			local a0 = Instance.new("Attachment")
			a0.Name = "RagA0"
			a0.CFrame = m.C0
			a0.Parent = m.Part0
			local a1 = Instance.new("Attachment")
			a1.Name = "RagA1"
			a1.CFrame = m.C1
			a1.Parent = m.Part1
			local bs = Instance.new("BallSocketConstraint")
			bs.Attachment0 = a0
			bs.Attachment1 = a1
			bs.LimitsEnabled = true
			bs.UpperAngle = 70
			bs.TwistLimitsEnabled = true
			bs.TwistLowerAngle = -50
			bs.TwistUpperAngle = 50
			bs.Parent = m.Part1
			local nc = Instance.new("NoCollisionConstraint")
			nc.Part0 = m.Part0
			nc.Part1 = m.Part1
			nc.Parent = m.Part1
			m.Enabled = false
		end
	end
	local hrp = model:FindFirstChild("HumanoidRootPart") :: BasePart?
	for _, p in model:GetDescendants() do
		if p:IsA("BasePart") and p ~= hrp and p.Parent == model then
			p.CanCollide = true
		end
	end
	if hrp then
		hrp.CanCollide = false
		hrp.Massless = true
		-- the root joint stays: the invisible, weightless root just rides along with the torso
		pcall(function()
			hrp:SetNetworkOwner(nil)
		end)
	end
	local hum = model:FindFirstChildOfClass("Humanoid")
	if hum then
		hum.PlatformStand = true
	end
	if push then
		for _, p in model:GetChildren() do
			if p:IsA("BasePart") and p ~= hrp then
				p.AssemblyLinearVelocity = push + Vector3.new(math.random() * 6 - 3, math.random() * 6, 0)
			end
		end
	end
end

return Ragdoll

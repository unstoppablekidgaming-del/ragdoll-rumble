-- Ragdoll Rumble (Roblox), player side: side-view camera, controls, HUD, touch buttons
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local ContextActionService = game:GetService("ContextActionService")
local StarterGui = game:GetService("StarterGui")
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Knock = require(ReplicatedStorage.Shared:WaitForChild("Knock"))
local Fx = require(script.Parent:WaitForChild("Fx"))

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local ActionRemote = Remotes:WaitForChild("Action") :: RemoteEvent
local KnockRemote = Remotes:WaitForChild("Knock") :: RemoteEvent
local FxRemote = Remotes:WaitForChild("Fx") :: RemoteEvent

local plr = Players.LocalPlayer
local cam = workspace.CurrentCamera

pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
end)
task.spawn(function()
	for _ = 1, 20 do
		if pcall(function()
			StarterGui:SetCore("ResetButtonCallback", false)
		end) then
			break
		end
		task.wait(0.5)
	end
end)

local controls: any = nil
task.spawn(function()
	local ok, pm = pcall(function()
		return require(plr:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule") :: ModuleScript)
	end)
	if ok and pm then
		controls = (pm :: any):GetControls()
	end
end)

FxRemote.OnClientEvent:Connect(Fx.handle)

---------------------------------------------------------------- my fighter
type Me = { char: Model, hum: Humanoid, hrp: BasePart }
local function mine(): Me?
	local c = plr.Character
	if not c then
		return nil
	end
	local hum = c:FindFirstChildOfClass("Humanoid")
	local hrp = c:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not hum or not hrp or hum.Health <= 0 then
		return nil
	end
	return { char = c, hum = hum, hrp = hrp }
end

local stunUntil = 0
local blocking = false
local attackHeld = false
local nextAuto = 0
local stick2 = Vector3.zero

KnockRemote.OnClientEvent:Connect(function(v: Vector3, down: number, stun: number)
	local m = mine()
	if not m then
		return
	end
	stunUntil = math.max(stunUntil, os.clock() + (stun or 0))
	Knock(m.hrp, m.hum, v, down)
end)

---------------------------------------------------------------- aiming
local function enemies(): { BasePart }
	local list = {}
	for _, model in CollectionService:GetTagged("Fighter") do
		if model ~= plr.Character and model:IsA("Model") then
			local h = model:FindFirstChildOfClass("Humanoid")
			local r = model:FindFirstChild("HumanoidRootPart") :: BasePart?
			if h and r and h.Health > 0 then
				table.insert(list, r)
			end
		end
	end
	return list
end

local function facing(m: Me): number
	return m.hrp.CFrame.LookVector.X >= 0 and 1 or -1
end

local function usingMouse(): boolean
	local t = UserInputService:GetLastInputType()
	if t == Enum.UserInputType.Touch or t.Name:sub(1, 7) == "Gamepad" then
		return false
	end
	return UserInputService.MouseEnabled
end

local function aimDir(m: Me): Vector3
	local from = m.hrp.Position + Vector3.new(0, 1.5, 0)
	if usingMouse() then
		local ml = UserInputService:GetMouseLocation()
		local ray = cam:ViewportPointToRay(ml.X, ml.Y)
		if math.abs(ray.Direction.Z) > 1e-3 then
			local pt = ray.Origin + ray.Direction * (-ray.Origin.Z / ray.Direction.Z)
			local d = Vector3.new(pt.X - from.X, pt.Y - from.Y, 0)
			if d.Magnitude > 0.5 then
				return d.Unit
			end
		end
	end
	if stick2.Magnitude > 0.4 then
		return Vector3.new(stick2.X, stick2.Y, 0).Unit
	end
	-- touch / gamepad: aim at the nearest enemy, preferring the way we face
	local f = facing(m)
	local best, bs = nil, math.huge
	for _, r in enemies() do
		local d = r.Position - from
		local s = d.Magnitude + ((d.X * f < 0) and 25 or 0)
		if d.Magnitude < 80 and s < bs then
			best, bs = d, s
		end
	end
	if best then
		return Vector3.new(best.X, best.Y + 0.5, 0).Unit
	end
	return Vector3.new(f, 0, 0)
end

local function turn(m: Me, f: number)
	local p = m.hrp.Position
	m.hrp.CFrame = CFrame.lookAt(p, p + Vector3.new(f, 0, 0))
end

local function send(kind: string)
	local m = mine()
	if not m then
		return
	end
	local aim = aimDir(m)
	local f = facing(m)
	if kind ~= "block" and kind ~= "unblock" and math.abs(aim.X) > 0.2 then
		f = aim.X > 0 and 1 or -1
		if f ~= facing(m) then
			turn(m, f)
		end
	end
	ActionRemote:FireServer(kind, aim, f)
end

---------------------------------------------------------------- controls
local function bind(name: string, fn: (boolean) -> (), ...: any)
	ContextActionService:BindAction(name, function(_, state)
		if state == Enum.UserInputState.Begin then
			fn(true)
		elseif state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			fn(false)
		end
		return Enum.ContextActionResult.Sink
	end, false, ...)
end

local function attack(down: boolean)
	attackHeld = down
	if down then
		send("attack")
		nextAuto = os.clock() + 0.12
	end
end
local function block(down: boolean)
	if down ~= blocking then
		blocking = down
		send(down and "block" or "unblock")
	end
end

bind("RR_Attack", attack, Enum.KeyCode.F, Enum.UserInputType.MouseButton1, Enum.KeyCode.ButtonX, Enum.KeyCode.ButtonR2)
bind("RR_Kick", function(d)
	if d then
		send("kick")
	end
end, Enum.KeyCode.X, Enum.KeyCode.ButtonR1)
bind("RR_Upper", function(d)
	if d then
		send("upper")
	end
end, Enum.KeyCode.E, Enum.KeyCode.ButtonL1)
bind("RR_Block", block, Enum.KeyCode.Q, Enum.UserInputType.MouseButton2, Enum.KeyCode.ButtonB)
bind("RR_Throw", function(d)
	if d then
		send("throw")
	end
end, Enum.KeyCode.T, Enum.KeyCode.ButtonY)

UserInputService.InputChanged:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.Thumbstick2 then
		stick2 = input.Position
	end
end)

-- movement: only left/right, run after Roblox's own controls so ours wins
local wHeld = false
RunService:BindToRenderStep("RR_Move", Enum.RenderPriority.Input.Value + 1, function()
	local m = mine()
	if not m then
		return
	end
	local mv = controls and controls:GetMoveVector() or Vector3.zero
	local x = mv.X
	if os.clock() < stunUntil or blocking then
		x = 0
	end
	m.hum:Move(Vector3.new(x, 0, 0), false)
	local up = UserInputService:IsKeyDown(Enum.KeyCode.W) or UserInputService:IsKeyDown(Enum.KeyCode.Up)
	if up and not wHeld then
		m.hum.Jump = true
	end
	wHeld = up
	-- held trigger on an automatic weapon keeps firing
	if attackHeld and os.clock() >= nextAuto then
		local w = m.char:GetAttribute("Weapon")
		local W = w and Config.Weapons[w :: string]
		if W and W.auto then
			nextAuto = os.clock() + W.cd
			send("attack")
		end
	end
end)

-- stay on the fighting plane and face left or right
local UPRIGHT = {
	[Enum.HumanoidStateType.Running] = true,
	[Enum.HumanoidStateType.RunningNoPhysics] = true,
	[Enum.HumanoidStateType.Jumping] = true,
	[Enum.HumanoidStateType.Freefall] = true,
	[Enum.HumanoidStateType.Landed] = true,
}
RunService.Stepped:Connect(function()
	local m = mine()
	if not m then
		return
	end
	local p = m.hrp.Position
	if math.abs(p.Z) > 0.02 then
		m.hrp.CFrame = m.hrp.CFrame - Vector3.new(0, 0, p.Z)
	end
	local v = m.hrp.AssemblyLinearVelocity
	if math.abs(v.Z) > 0.01 then
		m.hrp.AssemblyLinearVelocity = Vector3.new(v.X, v.Y, 0)
	end
	local lv = m.hrp.CFrame.LookVector
	if math.abs(lv.Z) > 0.05 and UPRIGHT[m.hum:GetState()] then
		turn(m, lv.X >= 0 and 1 or -1)
	end
end)

---------------------------------------------------------------- camera: side view that frames every fighter still standing
local camCF: CFrame? = nil
RunService:BindToRenderStep("RR_Camera", Enum.RenderPriority.Camera.Value + 1, function(dt)
	cam.CameraType = Enum.CameraType.Scriptable
	cam.FieldOfView = 45
	local minX, maxX, minY, maxY = math.huge, -math.huge, math.huge, -math.huge
	local n = 0
	for _, model in CollectionService:GetTagged("Fighter") do
		if model:IsA("Model") then
			local h = model:FindFirstChildOfClass("Humanoid")
			local r = model:FindFirstChild("HumanoidRootPart") :: BasePart?
			if h and r and h.Health > 0 and r.Position.Y > -60 then
				local p = r.Position
				minX, maxX = math.min(minX, p.X), math.max(maxX, p.X)
				minY, maxY = math.min(minY, p.Y), math.max(maxY, p.Y)
				n += 1
			end
		end
	end
	local center, w, h
	if n == 0 then
		center, w, h = Vector3.new(0, 10, 0), 110, 50
	else
		center = Vector3.new((minX + maxX) / 2, (minY + maxY) / 2 + 2, 0)
		w, h = maxX - minX + 24, maxY - minY + 18
	end
	local vp = cam.ViewportSize
	local tanV = math.tan(math.rad(cam.FieldOfView) / 2)
	local dist = math.max(h / 2 / tanV, w / 2 / (tanV * vp.X / math.max(1, vp.Y)))
	dist = math.clamp(dist, 42, 150)
	local target = CFrame.lookAt(center + Vector3.new(0, 4, dist), center)
	camCF = camCF and camCF:Lerp(target, 1 - math.exp(-6 * math.min(dt, 0.1))) or target
	local s = Fx.shake * Fx.shake
	local shake = Vector3.new((math.random() - 0.5) * s * 2.4, (math.random() - 0.5) * s * 2.4, 0)
	cam.CFrame = (camCF :: CFrame) + shake
end)

---------------------------------------------------------------- HUD
local gui = Instance.new("ScreenGui")
gui.Name = "RagdollRumbleHUD"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.Parent = plr:WaitForChild("PlayerGui")

local function label(parent: Instance, size: UDim2, pos: UDim2, anchor: Vector2, textSize: number): TextLabel
	local t = Instance.new("TextLabel")
	t.Size = size
	t.Position = pos
	t.AnchorPoint = anchor
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBlack
	t.TextSize = textSize
	t.TextColor3 = Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.3
	t.Text = ""
	t.Parent = parent
	return t
end

local status = label(gui, UDim2.new(1, 0, 0, 60), UDim2.new(0.5, 0, 0, 60), Vector2.new(0.5, 0), 38)
local function showStatus()
	status.Text = (workspace:GetAttribute("Status") :: string?) or ""
end
workspace:GetAttributeChangedSignal("Status"):Connect(showStatus)
showStatus()

local weaponLbl = label(gui, UDim2.new(0, 300, 0, 30), UDim2.new(0.5, 0, 1, -24), Vector2.new(0.5, 1), 22)

local feed = Instance.new("Frame")
feed.BackgroundTransparency = 1
feed.Size = UDim2.new(0, 360, 0, 120)
feed.Position = UDim2.new(1, -16, 0, 110)
feed.AnchorPoint = Vector2.new(1, 0)
feed.Parent = gui
local layout = Instance.new("UIListLayout")
layout.HorizontalAlignment = Enum.HorizontalAlignment.Right
layout.Parent = feed
Fx.onFeed = function(text: string)
	local t = label(feed, UDim2.new(1, 0, 0, 24), UDim2.new(), Vector2.zero, 18)
	t.TextXAlignment = Enum.TextXAlignment.Right
	t.Text = text
	local kids = feed:GetChildren()
	if #kids > 5 then
		for _, k in kids do
			if k:IsA("TextLabel") and k ~= t then
				k:Destroy()
				break
			end
		end
	end
	task.delay(5, function()
		t:Destroy()
	end)
end

local touch = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
local help = label(gui, UDim2.new(0, 560, 0, 40), UDim2.new(0, 14, 1, -12), Vector2.new(0, 1), 14)
help.TextXAlignment = Enum.TextXAlignment.Left
help.TextWrapped = true
help.TextStrokeTransparency = 0.5
help.Font = Enum.Font.GothamBold
help.Text =
	"A/D move · W/Space jump · F or Click attack · X kick · E uppercut · Q or Right-click block · T throw weapon\nCombos: kick then uppercut = LAUNCHER · uppercut then kick = SKY KICK"
help.Visible = not touch

RunService.Heartbeat:Connect(function()
	local c = plr.Character
	local w = c and c:GetAttribute("Weapon")
	if w then
		local W = Config.Weapons[w :: string]
		local ammo = c and c:GetAttribute("Ammo")
		weaponLbl.Text = W.name .. (ammo and ("  " .. tostring(ammo) .. "/" .. W.ammo) or "")
	else
		weaponLbl.Text = ""
	end
end)

---------------------------------------------------------------- touch buttons (phones and tablets)
if UserInputService.TouchEnabled then
	local function tbtn(text: string, pos: UDim2, size: number, onDown: () -> (), onUp: (() -> ())?)
		local b = Instance.new("TextButton")
		b.Size = UDim2.fromOffset(size, size)
		b.Position = pos
		b.AnchorPoint = Vector2.new(0.5, 0.5)
		b.BackgroundColor3 = Color3.fromRGB(20, 20, 28)
		b.BackgroundTransparency = 0.35
		b.Font = Enum.Font.GothamBlack
		b.TextSize = 15
		b.TextColor3 = Color3.new(1, 1, 1)
		b.Text = text
		b.AutoButtonColor = true
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(1, 0)
		corner.Parent = b
		local stroke = Instance.new("UIStroke")
		stroke.Color = Color3.new(1, 1, 1)
		stroke.Transparency = 0.6
		stroke.Thickness = 2
		stroke.Parent = b
		b.InputBegan:Connect(function(i)
			if i.UserInputType == Enum.UserInputType.Touch then
				onDown()
			end
		end)
		b.InputEnded:Connect(function(i)
			if i.UserInputType == Enum.UserInputType.Touch and onUp then
				onUp()
			end
		end)
		b.Parent = gui
		return b
	end
	tbtn("HIT", UDim2.new(1, -190, 1, -150), 84, function()
		attack(true)
	end, function()
		attack(false)
	end)
	tbtn("KICK", UDim2.new(1, -290, 1, -110), 64, function()
		send("kick")
	end)
	tbtn("UPPER", UDim2.new(1, -270, 1, -200), 64, function()
		send("upper")
	end)
	tbtn("BLOCK", UDim2.new(1, -180, 1, -250), 64, function()
		block(true)
	end, function()
		block(false)
	end)
	tbtn("THROW", UDim2.new(1, -90, 1, -250), 56, function()
		send("throw")
	end)
end

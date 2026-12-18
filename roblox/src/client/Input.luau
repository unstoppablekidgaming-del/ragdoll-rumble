--!nocheck
-- Controls: keyboard + mouse (same keys as the web game), gamepad, and on-screen touch buttons.
local UIS = game:GetService("UserInputService")
local Players = game:GetService("Players")

local Input = {}
Input.enabled = true
Input.mode = UIS.TouchEnabled and not UIS.KeyboardEnabled and "touch" or "kb"

local KEYS = {
	left = { Enum.KeyCode.A, Enum.KeyCode.Left },
	right = { Enum.KeyCode.D, Enum.KeyCode.Right },
	up = { Enum.KeyCode.W, Enum.KeyCode.Up },
	down = { Enum.KeyCode.S, Enum.KeyCode.Down },
	jump = { Enum.KeyCode.W, Enum.KeyCode.Space, Enum.KeyCode.Q, Enum.KeyCode.Up },
	attack = { Enum.KeyCode.F, Enum.KeyCode.C, Enum.KeyCode.J },
	block = { Enum.KeyCode.G, Enum.KeyCode.V, Enum.KeyCode.LeftShift, Enum.KeyCode.L },
	throw = { Enum.KeyCode.B, Enum.KeyCode.T },
	kick = { Enum.KeyCode.X, Enum.KeyCode.K },
	upper = { Enum.KeyCode.E, Enum.KeyCode.I },
}
local MOUSE = { attack = Enum.UserInputType.MouseButton1, block = Enum.UserInputType.MouseButton2, kick = Enum.UserInputType.MouseButton3 }
local PAD = {
	jump = { Enum.KeyCode.ButtonA },
	attack = { Enum.KeyCode.ButtonX, Enum.KeyCode.ButtonR2 },
	block = { Enum.KeyCode.ButtonB, Enum.KeyCode.ButtonL2 },
	throw = { Enum.KeyCode.ButtonY },
	kick = { Enum.KeyCode.ButtonR1 },
	upper = { Enum.KeyCode.ButtonL1 },
	left = { Enum.KeyCode.DPadLeft },
	right = { Enum.KeyCode.DPadRight },
	up = { Enum.KeyCode.DPadUp },
	down = { Enum.KeyCode.DPadDown },
}

local touch = {} -- held touch buttons
local tAim = {}
local stick = { x = 0, y = 0 }
local padAim = { x = 0, y = 0 }
local mouseMoved = 0
local lastMouse = Vector2.new()

local function held(list)
	for _, k in list do
		if UIS:IsKeyDown(k) then
			return true
		end
	end
	return false
end

local function padHeld(list)
	for _, k in list do
		if UIS:IsGamepadButtonDown(Enum.UserInputType.Gamepad1, k) then
			return true
		end
	end
	return false
end

UIS.InputChanged:Connect(function(io)
	if io.UserInputType == Enum.UserInputType.MouseMovement then
		local p = Vector2.new(io.Position.X, io.Position.Y)
		if (p - lastMouse).Magnitude > 2 then
			mouseMoved = os.clock()
			Input.mode = "kb"
		end
		lastMouse = p
	elseif io.UserInputType == Enum.UserInputType.Gamepad1 then
		Input.mode = "pad"
		if io.KeyCode == Enum.KeyCode.Thumbstick1 then
			stick.x, stick.y = io.Position.X, -io.Position.Y
		elseif io.KeyCode == Enum.KeyCode.Thumbstick2 then
			padAim.x, padAim.y = io.Position.X, -io.Position.Y
		end
	end
end)

-- returns the input table the simulation reads. chest: the fighter's chest on screen (pixels) for mouse aim
function Input.read(me, worldToScreen, hasWeapon)
	local inp = { left = 0, right = 0, up = 0, down = 0, jump = 0, attack = 0, block = 0, throw = 0, kick = 0, upper = 0, aim = false, ax = 0, ay = 0 }
	if not Input.enabled or UIS:GetFocusedTextBox() then
		return inp
	end
	for k, list in KEYS do
		if held(list) then
			inp[k] = 1
		end
	end
	for k, t in MOUSE do
		if UIS:IsMouseButtonPressed(t) then
			inp[k] = 1
		end
	end
	for k, list in PAD do
		if padHeld(list) then
			inp[k] = 1
		end
	end
	if math.abs(stick.x) > 0.35 then
		inp[stick.x < 0 and "left" or "right"] = 1
	end
	if stick.y < -0.5 then
		inp.up = 1
	elseif stick.y > 0.55 then
		inp.down = 1
	end
	for k in touch do
		inp[k] = 1
	end
	-- aim
	if hasWeapon and me then
		if Input.mode == "pad" and (padAim.x * padAim.x + padAim.y * padAim.y) > 0.2 then
			inp.aim, inp.ax, inp.ay = true, padAim.x, padAim.y
		elseif Input.mode == "kb" and os.clock() - mouseMoved < 4 then
			local cx, cy = worldToScreen(me.x, me.y - 46)
			local mp = UIS:GetMouseLocation()
			local dx, dy = mp.X - cx, mp.Y - cy
			if dx * dx + dy * dy > 100 then
				local l = math.sqrt(dx * dx + dy * dy)
				inp.aim, inp.ax, inp.ay = true, dx / l, dy / l
			end
		elseif tAim.x then
			inp.aim, inp.ax, inp.ay = true, tAim.x, tAim.y
		end
	end
	return inp
end

---------------------------------------------------------------- touch buttons
function Input.buildTouch(gui)
	if not UIS.TouchEnabled then
		return
	end
	local f = Instance.new("Frame")
	f.Name = "Touch"
	f.Size = UDim2.fromScale(1, 1)
	f.BackgroundTransparency = 1
	f.Parent = gui
	Input.touchFrame = f
	local function btn(name, text, x, y, size, keys)
		local b = Instance.new("TextButton")
		b.Name = name
		b.AnchorPoint = Vector2.new(0.5, 0.5)
		b.Position = UDim2.new(x, 0, y, 0)
		b.Size = UDim2.fromOffset(size, size)
		b.Text = text
		b.Font = Enum.Font.GothamBlack
		b.TextSize = 18
		b.TextColor3 = Color3.new(1, 1, 1)
		b.BackgroundColor3 = Color3.fromRGB(20, 20, 30)
		b.BackgroundTransparency = 0.45
		b.AutoButtonColor = false
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(0.5, 0)
		c.Parent = b
		local s = Instance.new("UIStroke")
		s.Color = Color3.new(1, 1, 1)
		s.Transparency = 0.6
		s.Thickness = 2
		s.Parent = b
		b.Parent = f
		b.InputBegan:Connect(function(io)
			if io.UserInputType == Enum.UserInputType.Touch then
				for _, k in keys do
					touch[k] = true
				end
				b.BackgroundTransparency = 0.15
			end
		end)
		b.InputEnded:Connect(function(io)
			if io.UserInputType == Enum.UserInputType.Touch then
				for _, k in keys do
					touch[k] = nil
				end
				b.BackgroundTransparency = 0.45
			end
		end)
		return b
	end
	btn("Jump", "JUMP", 0.9, 0.78, 84, { "jump" })
	btn("Attack", "HIT", 0.8, 0.86, 76, { "attack" })
	btn("Block", "BLOCK", 0.8, 0.68, 58, { "block" })
	btn("Kick", "KICK", 0.92, 0.58, 58, { "kick" })
	btn("Upper", "UPPER", 0.7, 0.78, 58, { "upper" })
	btn("Throw", "THROW", 0.7, 0.62, 52, { "throw" })
	-- left half: drag to move (a floating thumbstick)
	local pad = Instance.new("Frame")
	pad.Size = UDim2.fromScale(0.45, 0.6)
	pad.Position = UDim2.fromScale(0, 0.4)
	pad.BackgroundTransparency = 1
	pad.Parent = f
	local ring = Instance.new("Frame")
	ring.Size = UDim2.fromOffset(120, 120)
	ring.AnchorPoint = Vector2.new(0.5, 0.5)
	ring.BackgroundColor3 = Color3.new(0, 0, 0)
	ring.BackgroundTransparency = 0.7
	ring.Visible = false
	Instance.new("UICorner", ring).CornerRadius = UDim.new(0.5, 0)
	ring.Parent = f
	local knob = ring:Clone()
	knob.Size = UDim2.fromOffset(50, 50)
	knob.BackgroundColor3 = Color3.new(1, 1, 1)
	knob.BackgroundTransparency = 0.4
	knob.Parent = f
	local active, origin = nil, nil
	pad.InputBegan:Connect(function(io)
		if io.UserInputType == Enum.UserInputType.Touch and not active then
			active = io
			origin = Vector2.new(io.Position.X, io.Position.Y)
			ring.Position = UDim2.fromOffset(origin.X, origin.Y)
			knob.Position = ring.Position
			ring.Visible, knob.Visible = true, true
		end
	end)
	UIS.TouchMoved:Connect(function(io)
		if io == active then
			local d = Vector2.new(io.Position.X, io.Position.Y) - origin
			if d.Magnitude > 50 then
				d = d.Unit * 50
			end
			knob.Position = UDim2.fromOffset(origin.X + d.X, origin.Y + d.Y)
			stick.x, stick.y = d.X / 50, d.Y / 50
			-- with a weapon, the stick also aims
			if d.Magnitude > 20 then
				tAim.x, tAim.y = d.Unit.X, d.Unit.Y
			end
		end
	end)
	UIS.TouchEnded:Connect(function(io)
		if io == active then
			active = nil
			stick.x, stick.y = 0, 0
			tAim.x, tAim.y = nil, nil
			ring.Visible, knob.Visible = false, false
		end
	end)
end

function Input.setVisible(v)
	if Input.touchFrame then
		Input.touchFrame.Visible = v
	end
end

-- block Roblox's default movement keys while playing (no avatar exists anyway)
function Input.init()
	local pl = Players.LocalPlayer
	local ok, pm = pcall(function()
		return require(pl:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule", 5))
	end)
	if ok and pm and pm.GetControls then
		pcall(function()
			pm:GetControls():Disable()
		end)
	end
	UIS.MouseIconEnabled = true
end

return Input

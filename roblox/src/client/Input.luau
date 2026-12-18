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
function Input.read(me, worldToScreen, hasWeapon, target)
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
	if math.abs(stick.x) > 0.32 then
		inp[stick.x < 0 and "left" or "right"] = 1
	end
	if stick.y < -0.55 then
		inp.up = 1
	elseif stick.y > 0.6 then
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
		elseif Input.touchFrame then
			-- touch: aim with the stick when it is pushed up or down (or while firing), else lock on
			local m = math.sqrt(stick.x * stick.x + stick.y * stick.y)
			if m > 0.5 and (math.abs(stick.y) > 0.45 or touch.attack) then
				inp.aim, inp.ax, inp.ay = true, stick.x / m, stick.y / m
			elseif touch.attack and target then
				local tx, ty = target()
				if tx then
					local l = math.max(0.001, math.sqrt(tx * tx + ty * ty))
					inp.aim, inp.ax, inp.ay = true, tx / l, ty / l
				end
			end
		end
	end
	return inp
end

---------------------------------------------------------------- touch buttons
-- The same layout as the web game's phone controls: a floating stick under the left thumb, a fan of
-- buttons under the right thumb (HIT biggest and lowest, JUMP above it), all measured from the
-- bottom-right corner so nothing overlaps on small phones, scaled up a little on tablets.
local BTN = {
	-- name, label, size, from right, from bottom, keys, ring colour
	{ "Attack", "HIT", 88, 108, 20, { "attack" }, Color3.fromRGB(255, 120, 90) },
	{ "Jump", "JUMP", 78, 18, 100, { "jump" }, Color3.fromRGB(120, 220, 255) },
	{ "Block", "BLOCK", 62, 208, 16, { "block" }, Color3.fromRGB(255, 255, 255) },
	{ "Kick", "KICK", 60, 204, 94, { "kick" }, Color3.fromRGB(255, 255, 255) },
	{ "Upper", "UPPER", 60, 116, 122, { "upper" }, Color3.fromRGB(255, 255, 255) },
	{ "Throw", "THROW", 50, 26, 194, { "throw" }, Color3.fromRGB(255, 255, 255) },
}
local buttons = {}
local fingers = {} -- touch InputObject -> button entry

local function press(e, on)
	for _, k in e.keys do
		touch[k] = on or nil
	end
	e.b.BackgroundColor3 = on and Color3.fromRGB(255, 210, 58) or Color3.fromRGB(20, 22, 40)
	e.b.BackgroundTransparency = on and 0.35 or 0.45
	e.sc.Scale = on and 0.93 or 1
end

local function buttonAt(x, y)
	for _, e in buttons do
		local b = e.b
		local c = b.AbsolutePosition + b.AbsoluteSize / 2
		if (Vector2.new(x, y) - c).Magnitude <= b.AbsoluteSize.X / 2 + 6 then
			return e
		end
	end
	return nil
end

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
	-- the right-thumb cluster, scaled to the screen
	local cluster = Instance.new("Frame")
	cluster.Name = "Buttons"
	cluster.AnchorPoint = Vector2.new(1, 1)
	cluster.Position = UDim2.new(1, -10, 1, -8)
	cluster.Size = UDim2.fromOffset(300, 260)
	cluster.BackgroundTransparency = 1
	cluster.Parent = f
	local scale = Instance.new("UIScale")
	scale.Parent = cluster
	local function fit()
		local cam = workspace.CurrentCamera
		local vp = cam and cam.ViewportSize or Vector2.new(800, 400)
		scale.Scale = math.clamp(vp.Y / 400, 0.78, 1.45)
	end
	fit()
	if workspace.CurrentCamera then
		workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
	end
	for _, d in BTN do
		local name, text, size, right, bottom, keys, ringCol = table.unpack(d)
		local b = Instance.new("TextButton")
		b.Name = name
		b.AnchorPoint = Vector2.new(0.5, 0.5)
		b.Position = UDim2.new(1, -right - size / 2, 1, -bottom - size / 2)
		b.Size = UDim2.fromOffset(size, size)
		b.Text = text
		b.Font = Enum.Font.GothamBlack
		b.TextSize = size >= 80 and 16 or 13
		b.TextColor3 = Color3.new(1, 1, 1)
		b.TextStrokeTransparency = 0.5
		b.BackgroundColor3 = Color3.fromRGB(20, 22, 40)
		b.BackgroundTransparency = 0.45
		b.AutoButtonColor = false
		Instance.new("UICorner", b).CornerRadius = UDim.new(0.5, 0)
		local st = Instance.new("UIStroke")
		st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		st.Color = ringCol
		st.Transparency = 0.25
		st.Thickness = 2.5
		st.Parent = b
		local sc = Instance.new("UIScale")
		sc.Parent = b
		b.Parent = cluster
		local e = { b = b, keys = keys, sc = sc }
		table.insert(buttons, e)
		b.InputBegan:Connect(function(io)
			if io.UserInputType == Enum.UserInputType.Touch and not fingers[io] then
				fingers[io] = e
				press(e, true)
			end
		end)
	end
	-- slide from one button to the next without lifting the thumb; release on lift
	local function held(e)
		for _, e2 in fingers do
			if e2 == e then
				return true
			end
		end
		return false
	end
	UIS.TouchMoved:Connect(function(io)
		local cur = fingers[io]
		if cur then
			local e = buttonAt(io.Position.X, io.Position.Y)
			if e and e ~= cur then
				fingers[io] = e
				if not held(cur) then
					press(cur, false)
				end
				press(e, true)
			end
		end
	end)
	UIS.TouchEnded:Connect(function(io)
		local cur = fingers[io]
		if cur then
			fingers[io] = nil
			if not held(cur) then
				press(cur, false)
			end
		end
	end)
	-- left side: drag anywhere to move (a floating thumbstick), with a faint ring where it usually sits
	local pad = Instance.new("Frame")
	pad.Size = UDim2.fromScale(0.46, 0.75)
	pad.Position = UDim2.fromScale(0, 0.25)
	pad.BackgroundTransparency = 1
	pad.Parent = f
	local function circle(sz, fill, fillT, strokeT)
		local c = Instance.new("Frame")
		c.AnchorPoint = Vector2.new(0.5, 0.5)
		c.Size = UDim2.fromOffset(sz, sz)
		c.BackgroundColor3 = fill
		c.BackgroundTransparency = fillT
		Instance.new("UICorner", c).CornerRadius = UDim.new(0.5, 0)
		if strokeT then
			local s2 = Instance.new("UIStroke")
			s2.Color = Color3.new(1, 1, 1)
			s2.Transparency = strokeT
			s2.Thickness = 2
			s2.Parent = c
		end
		c.Parent = f
		return c
	end
	local R = 56
	local hint = circle(110, Color3.new(1, 1, 1), 1, 0.8)
	hint.Position = UDim2.new(0, 120, 1, -110)
	local ring = circle(R * 2 + 20, Color3.new(1, 1, 1), 0.92, 0.7)
	ring.Visible = false
	local knob = circle(58, Color3.new(1, 1, 1), 0.6, 0.4)
	knob.Visible = false
	local active, origin = nil, nil
	pad.InputBegan:Connect(function(io)
		if io.UserInputType == Enum.UserInputType.Touch and not active and not fingers[io] then
			active = io
			origin = Vector2.new(io.Position.X, io.Position.Y)
			ring.Position = UDim2.fromOffset(origin.X, origin.Y)
			knob.Position = ring.Position
			ring.Visible, knob.Visible, hint.Visible = true, true, false
		end
	end)
	UIS.TouchMoved:Connect(function(io)
		if io == active then
			local d = Vector2.new(io.Position.X, io.Position.Y) - origin
			if d.Magnitude > R then
				-- the stick follows the thumb a little, so a long drag never gets stuck at the edge
				origin = origin + d.Unit * (d.Magnitude - R) * 0.35
				d = Vector2.new(io.Position.X, io.Position.Y) - origin
				d = d.Unit * math.min(d.Magnitude, R)
				ring.Position = UDim2.fromOffset(origin.X, origin.Y)
			end
			knob.Position = UDim2.fromOffset(origin.X + d.X, origin.Y + d.Y)
			stick.x, stick.y = d.X / R, d.Y / R
		end
	end)
	UIS.TouchEnded:Connect(function(io)
		if io == active then
			active = nil
			stick.x, stick.y = 0, 0
			ring.Visible, knob.Visible, hint.Visible = false, false, true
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

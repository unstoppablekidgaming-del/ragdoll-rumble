--!nocheck
-- Loading screen: preloads the game's art and sounds, shows the flashing-lights warning for impact frames,
-- and lets the player switch impact frames and performance mode before the game starts.
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local Players = game:GetService("Players")
local ContentProvider = game:GetService("ContentProvider")
local TweenService = game:GetService("TweenService")
local UIS = game:GetService("UserInputService")

pcall(function()
	ReplicatedFirst:RemoveDefaultLoadingScreen()
end)

local lp = Players.LocalPlayer
local FONT = Enum.Font.FredokaOne

local gui = Instance.new("ScreenGui")
gui.Name = "RRLoading"
gui.IgnoreGuiInset = true
gui.ResetOnSpawn = false
gui.DisplayOrder = 100
gui.Parent = lp:WaitForChild("PlayerGui")

local function make(class, props, parent)
	local o = Instance.new(class)
	for k, v in props do
		o[k] = v
	end
	o.Parent = parent
	return o
end
local function round(o, r)
	make("UICorner", { CornerRadius = UDim.new(0, r or 10) }, o)
end
local function text(parent, t, size, col, props)
	local l = make("TextLabel", {
		BackgroundTransparency = 1,
		Font = FONT,
		Text = t,
		TextSize = size,
		TextColor3 = col or Color3.new(1, 1, 1),
		TextWrapped = true,
	}, parent)
	for k, v in props or {} do
		l[k] = v
	end
	return l
end

local bg = make("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(8, 6, 14), BorderSizePixel = 0 }, gui)
make("UIGradient", {
	Rotation = 90,
	Color = ColorSequence.new(Color3.fromRGB(40, 10, 20), Color3.fromRGB(6, 6, 12)),
}, bg)
local col = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.fromOffset(720, 560),
	BackgroundTransparency = 1,
}, bg)
make("UIScale", { Scale = 1 }, col)
local scale = col:FindFirstChildWhichIsA("UIScale")
local function fit()
	local vp = workspace.CurrentCamera and workspace.CurrentCamera.ViewportSize or Vector2.new(1280, 720)
	scale.Scale = math.min(1, vp.X / 760, vp.Y / 600)
end
fit()
if workspace.CurrentCamera then
	workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
end

-- title: solid letters with a thick outline and a drop shadow
text(col, "RAGDOLL RUMBLE", 64, Color3.fromRGB(10, 4, 8), { Position = UDim2.fromOffset(4, 6), Size = UDim2.new(1, 0, 0, 80) })
local title = text(col, "RAGDOLL RUMBLE", 64, Color3.fromRGB(255, 214, 70), { Size = UDim2.new(1, 0, 0, 80) })
make("UIStroke", { Thickness = 4, Color = Color3.fromRGB(120, 20, 30) }, title)

-- warning box
local warn = make("Frame", {
	Position = UDim2.fromOffset(20, 100),
	Size = UDim2.new(1, -40, 0, 210),
	BackgroundColor3 = Color3.fromRGB(30, 10, 14),
}, col)
round(warn, 14)
make("UIStroke", { Thickness = 3, Color = Color3.fromRGB(255, 70, 80) }, warn)
text(warn, "⚠ PHOTOSENSITIVITY WARNING", 26, Color3.fromRGB(255, 110, 110), { Position = UDim2.fromOffset(16, 10), Size = UDim2.new(1, -32, 0, 32) })
text(
	warn,
	"This game has IMPACT FRAMES: quick black-and-white flashes on big hits and kills, plus screen shake. "
		.. "Some people can have seizures from flashing lights.\n\n"
		.. "You can turn impact frames OFF right here, or any time in SETTINGS. If you feel dizzy or unwell, stop playing.",
	17,
	Color3.fromRGB(235, 225, 230),
	{
		Position = UDim2.fromOffset(20, 46),
		Size = UDim2.new(1, -40, 1, -56),
		Font = Enum.Font.GothamMedium,
		TextYAlignment = Enum.TextYAlignment.Top,
	}
)

-- choices
local choice = { impact = 2, perf = 0 }
local function optRow(y, name, key, opts)
	local row = make("Frame", { Position = UDim2.fromOffset(20, y), Size = UDim2.new(1, -40, 0, 40), BackgroundTransparency = 1 }, col)
	text(row, name, 20, nil, { Size = UDim2.fromOffset(210, 40), TextXAlignment = Enum.TextXAlignment.Left })
	local btns = {}
	local function paint()
		for _, b in btns do
			local on = choice[key] == b:GetAttribute("v")
			b.BackgroundColor3 = on and Color3.fromRGB(255, 200, 60) or Color3.fromRGB(44, 40, 60)
			b.TextColor3 = on and Color3.fromRGB(30, 20, 10) or Color3.new(1, 1, 1)
		end
	end
	for i, o in opts do
		local b = make("TextButton", {
			Position = UDim2.fromOffset(220 + (i - 1) * 132, 2),
			Size = UDim2.fromOffset(124, 36),
			Font = FONT,
			TextSize = 18,
			Text = o[1],
			AutoButtonColor = true,
		}, row)
		round(b, 8)
		b:SetAttribute("v", o[2])
		b.Activated:Connect(function()
			choice[key] = o[2]
			lp:SetAttribute(key == "impact" and "RRImpact" or "RRPerf", o[2])
			paint()
		end)
		table.insert(btns, b)
	end
	paint()
end
optRow(326, "Impact frames", "impact", { { "Full", 2 }, { "Soft", 1 }, { "Off", 0 } })
-- low-end phones and tablets start in performance mode
if UIS.TouchEnabled and not UIS.KeyboardEnabled then
	choice.perf = 1
	lp:SetAttribute("RRPerf", 1)
end
optRow(372, "Performance mode", "perf", { { "Off", 0 }, { "On", 1 } })

-- progress
local barBg = make("Frame", { Position = UDim2.fromOffset(20, 438), Size = UDim2.new(1, -40, 0, 16), BackgroundColor3 = Color3.fromRGB(30, 28, 44) }, col)
round(barBg, 8)
local bar = make("Frame", { Size = UDim2.fromScale(0, 1), BackgroundColor3 = Color3.fromRGB(255, 70, 90) }, barBg)
round(bar, 8)
local status = text(col, "Loading...", 16, Color3.fromRGB(200, 200, 215), { Position = UDim2.fromOffset(20, 458), Size = UDim2.new(1, -40, 0, 22) })
local go = make("TextButton", {
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 492),
	Size = UDim2.fromOffset(300, 56),
	Font = FONT,
	TextSize = 26,
	Text = "LOADING...",
	AutoButtonColor = false,
	BackgroundColor3 = Color3.fromRGB(60, 56, 80),
	TextColor3 = Color3.fromRGB(180, 180, 195),
}, col)
round(go, 12)

if not game:IsLoaded() then
	game.Loaded:Wait()
end

-- preload everything the game shows: UI art, sounds, decals and meshes
local list = {}
for _, root in { game:GetService("ReplicatedStorage"), lp:WaitForChild("PlayerScripts", 10), game:GetService("Lighting") } do
	if root then
		for _, d in root:GetDescendants() do
			if d:IsA("Sound") or d:IsA("ImageLabel") or d:IsA("ImageButton") or d:IsA("Decal") or d:IsA("Texture") or d:IsA("MeshPart") then
				table.insert(list, d)
			end
		end
	end
end
-- the art and sound ids kept in tables (menu icons, sound effects)
local ids = {
	"rbxassetid://114314990844114",
	"rbxassetid://120626253576363",
	"rbxassetid://89551707958993",
	"rbxassetid://78666886648909",
	"rbxassetid://132039502513294",
	"rbxassetid://72712419474456",
	"rbxassetid://80078869653371",
	"rbxassetid://112484290706454",
	"rbxassetid://79375303783769",
}
pcall(function()
	local SoundIds = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("SoundIds"))
	for _, v in SoundIds do
		if type(v) == "string" and string.find(v, "rbxasset") then
			table.insert(ids, v)
		elseif type(v) == "number" and v > 0 then
			table.insert(ids, "rbxassetid://" .. v)
		elseif type(v) == "table" then
			for _, w in v do
				if type(w) == "number" and w > 0 then
					table.insert(ids, "rbxassetid://" .. w)
				elseif type(w) == "string" and string.find(w, "rbxasset") then
					table.insert(ids, w)
				end
			end
		end
	end
end)
for _, id in ids do
	table.insert(list, id)
end

local total = math.max(1, #list)
local done = 0
local BATCH = 8
for i = 1, #list, BATCH do
	local chunk = {}
	for j = i, math.min(#list, i + BATCH - 1) do
		table.insert(chunk, list[j])
	end
	pcall(function()
		ContentProvider:PreloadAsync(chunk)
	end)
	done += #chunk
	bar.Size = UDim2.fromScale(done / total, 1)
	status.Text = string.format("Loading fighters, maps and sounds... %d%%", math.floor(done / total * 100))
end
local closed = false
local close -- defined below
-- wait for the game's own scripts to build the menu
local t0 = os.clock()
while not lp.PlayerGui:FindFirstChild("RagdollRumbleShop") and os.clock() - t0 < 12 do
	task.wait(0.1)
end
bar.Size = UDim2.fromScale(1, 1)
status.Text = "Ready!"
go.Text = "CONTINUE"
go.AutoButtonColor = true
go.BackgroundColor3 = Color3.fromRGB(255, 200, 60)
go.TextColor3 = Color3.fromRGB(30, 20, 10)
-- straight into the action: carry on by itself after a few seconds (the warning stays readable,
-- and impact frames can be switched off here or any time in SETTINGS)
task.spawn(function()
	for n = 6, 1, -1 do
		if closed then
			return
		end
		go.Text = "CONTINUE (" .. n .. ")"
		task.wait(1)
	end
	if not closed then
		close()
	end
end)

close = function()
	if closed then
		return
	end
	closed = true
	lp:SetAttribute("RRImpact", choice.impact)
	lp:SetAttribute("RRPerf", choice.perf)
	local ti = TweenInfo.new(0.4)
	TweenService:Create(bg, ti, { BackgroundTransparency = 1 }):Play()
	for _, d in bg:GetDescendants() do
		if d:IsA("TextLabel") or d:IsA("TextButton") then
			TweenService:Create(d, ti, { TextTransparency = 1, BackgroundTransparency = 1 }):Play()
		elseif d:IsA("Frame") then
			TweenService:Create(d, ti, { BackgroundTransparency = 1 }):Play()
		elseif d:IsA("UIStroke") then
			TweenService:Create(d, ti, { Transparency = 1 }):Play()
		end
	end
	task.wait(0.45)
	gui:Destroy()
	lp:SetAttribute("RRLoaded", true)
end
go.Activated:Connect(close)

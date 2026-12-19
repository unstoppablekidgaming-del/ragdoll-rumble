--!nocheck
-- Coin art: every label or button that shows the coin emoji gets the UI pack's coin image in its place
-- (shop prices, coin packs, challenges, daily rewards, season rewards, the coin counters).
local M = {}
M.ID = "rbxassetid://114222023955990"
local EMO = "🪙"
local watched = setmetatable({}, { __mode = "k" })

local function place(l)
	local img = l:FindFirstChild("RRCoin")
	if not img or not img.Visible then
		return
	end
	local sz = img:GetAttribute("sz") or 18
	local tb, as = l.TextBounds, l.AbsoluteSize
	local x
	if img:GetAttribute("alone") then
		x = (as.X - sz) / 2
	elseif l.TextXAlignment == Enum.TextXAlignment.Left then
		x = 0
	elseif l.TextXAlignment == Enum.TextXAlignment.Right then
		x = as.X - tb.X
	else
		x = (as.X - tb.X) / 2
	end
	img.Position = UDim2.new(0, math.floor(x), 0.5, 0)
end

local function fix(l)
	local t = l.Text
	local img = l:FindFirstChild("RRCoin")
	if not string.find(t, EMO, 1, true) then
		if img and t ~= l:GetAttribute("rrPad") then
			img.Visible = false
		end
		return
	end
	local clean = string.gsub(t, EMO .. " ?", "", 1)
	local alone = clean == ""
	local ts = l.TextScaled and math.max(14, l.AbsoluteSize.Y * 0.7) or l.TextSize
	local sz = math.floor(alone and math.min(l.AbsoluteSize.Y * 0.8, 64) or ts * 1.15)
	if sz < 8 then
		sz = alone and 40 or 18
	end
	if not img then
		img = Instance.new("ImageLabel")
		img.Name = "RRCoin"
		img.BackgroundTransparency = 1
		img.Image = M.ID
		img.ScaleType = Enum.ScaleType.Fit
		img.AnchorPoint = Vector2.new(0, 0.5)
		img.ZIndex = l.ZIndex + 1
		img.Parent = l
	end
	img.Size = UDim2.fromOffset(sz, sz)
	img:SetAttribute("sz", sz)
	img:SetAttribute("alone", alone)
	img.Visible = true
	-- spaces make room for the coin in front of the number
	local pad = alone and "" or string.rep(" ", math.max(2, math.ceil(sz / math.max(4, ts * 0.27)))) .. clean
	l:SetAttribute("rrPad", pad)
	l.Text = pad
	task.defer(place, l)
end

local function hook(l)
	if watched[l] or not (l:IsA("TextLabel") or l:IsA("TextButton")) then
		return
	end
	watched[l] = true
	fix(l)
	l:GetPropertyChangedSignal("Text"):Connect(function()
		fix(l)
	end)
	l:GetPropertyChangedSignal("TextBounds"):Connect(function()
		place(l)
	end)
	l:GetPropertyChangedSignal("AbsoluteSize"):Connect(function()
		place(l)
	end)
end

function M.watch(root)
	for _, d in root:GetDescendants() do
		hook(d)
	end
	root.DescendantAdded:Connect(hook)
end

return M

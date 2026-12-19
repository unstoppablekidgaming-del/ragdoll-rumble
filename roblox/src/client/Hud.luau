--!nocheck
-- In-fight HUD: fighter cards, kill feed, round cards, countdown, win lines, tag timer, toasts, coins and level.
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local RS = game:GetService("ReplicatedStorage")
local Core = require(RS.Shared.Sim.Core)
local Ranks = require(RS.Shared.Data.Ranks)

local Hud = {}
local gui = Instance.new("ScreenGui")
gui.Name = "RagdollRumbleHud"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.DisplayOrder = 6
gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
Hud.gui = gui

local FONT = Enum.Font.GothamBlack
local function label(parent, text, size, col, props)
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Font = FONT
	t.Text = text or ""
	t.TextSize = size or 18
	t.TextColor3 = col or Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.35
	for k, v in props or {} do
		t[k] = v
	end
	t.Parent = parent
	return t
end
Hud.label = label
local function corner(o, r)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r or 8)
	c.Parent = o
	return c
end
Hud.corner = corner

---------------------------------------------------------------- fighter cards (top)
local cardsF = Instance.new("Frame")
cardsF.BackgroundTransparency = 1
cardsF.AnchorPoint = Vector2.new(0.5, 0)
cardsF.Position = UDim2.new(0.5, 0, 0, 44)
cardsF.Size = UDim2.new(0.9, 0, 0, 52)
cardsF.Parent = gui
local ll = Instance.new("UIListLayout")
ll.FillDirection = Enum.FillDirection.Horizontal
ll.HorizontalAlignment = Enum.HorizontalAlignment.Center
ll.Padding = UDim.new(0, 8)
ll.SortOrder = Enum.SortOrder.LayoutOrder
ll.Parent = cardsF
local cards = {}

local function makeCard(idx)
	local f = Instance.new("Frame")
	f.Size = UDim2.fromOffset(132, 48)
	f.BackgroundColor3 = Color3.fromRGB(14, 14, 22)
	f.BackgroundTransparency = 0.3
	f.LayoutOrder = idx
	corner(f, 8)
	local st = Instance.new("UIStroke")
	st.Thickness = 2
	st.Parent = f
	local sw = Instance.new("Frame")
	sw.Size = UDim2.fromOffset(8, 40)
	sw.Position = UDim2.fromOffset(4, 4)
	sw.BorderSizePixel = 0
	corner(sw, 4)
	sw.Parent = f
	local name = label(f, "", 14, nil, {
		Position = UDim2.fromOffset(16, 3),
		Size = UDim2.new(1, -46, 0, 18),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextTruncate = Enum.TextTruncate.AtEnd,
	})
	local score = label(
		f,
		"0",
		20,
		Color3.fromRGB(255, 210, 58),
		{ Position = UDim2.new(1, -32, 0, 2), Size = UDim2.fromOffset(28, 22), TextXAlignment = Enum.TextXAlignment.Right }
	)
	local bar = Instance.new("Frame")
	bar.Position = UDim2.fromOffset(16, 26)
	bar.Size = UDim2.new(1, -22, 0, 9)
	bar.BackgroundColor3 = Color3.fromRGB(50, 20, 24)
	bar.BorderSizePixel = 0
	corner(bar, 4)
	bar.Parent = f
	local fill = Instance.new("Frame")
	fill.Size = UDim2.fromScale(1, 1)
	fill.BorderSizePixel = 0
	corner(fill, 4)
	fill.Parent = bar
	local sub = label(
		f,
		"",
		10,
		Color3.fromRGB(200, 200, 210),
		{ Position = UDim2.fromOffset(16, 35), Size = UDim2.new(1, -22, 0, 12), TextXAlignment = Enum.TextXAlignment.Left, TextStrokeTransparency = 1 }
	)
	f.Parent = cardsF
	return { f = f, st = st, sw = sw, name = name, score = score, fill = fill, sub = sub }
end

-- roster: list from the server; live: [idx] = snapshot fighter
function Hud.updateCards(roster, live, myIdx, wepName)
	local seen = {}
	for _, r in roster do
		seen[r.idx] = true
		local c = cards[r.idx]
		if not c then
			c = makeCard(r.idx)
			cards[r.idx] = c
		end
		local col = Core.hex(r.colorHex)
		c.sw.BackgroundColor3 = col
		c.fill.BackgroundColor3 = col
		c.name.Text = (r.vip and "★ " or "") .. r.name
		c.name.TextColor3 = r.vip and Color3.fromRGB(255, 220, 90) or Color3.new(1, 1, 1)
		local p = live[r.idx]
		c.score.Text = tostring(p and p.score or r.score or 0)
		local hp = p and p.alive and p.hp / math.max(1, p.maxhp) or 0
		c.fill.Size = UDim2.fromScale(math.clamp(hp, 0, 1), 1)
		c.f.BackgroundTransparency = (p and p.alive) and 0.3 or 0.7
		c.st.Color = r.idx == myIdx and Color3.new(1, 1, 1) or col
		c.st.Transparency = r.idx == myIdx and 0 or 0.6
		local sub = r.waiting and "next round"
			or (r.cpu and "bot" or ((r.rp or 0) > 0 and (Ranks.of(r.rp).name .. " · Lv " .. (r.level or 0)) or ("Lv " .. (r.level or 0))))
		if r.idx == myIdx and wepName then
			sub = wepName
		end
		c.sub.Text = sub
	end
	for idx, c in cards do
		if not seen[idx] then
			c.f:Destroy()
			cards[idx] = nil
		end
	end
end

---------------------------------------------------------------- big centre text
local big = label(
	gui,
	"",
	64,
	nil,
	{ AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.36), Size = UDim2.new(1, 0, 0, 80), TextStrokeTransparency = 0 }
)
local bigSub = label(
	gui,
	"",
	24,
	Color3.fromRGB(230, 230, 240),
	{ AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.36 + 0.07), Size = UDim2.new(1, 0, 0, 32) }
)
local bigT = 0
local bigScale = Instance.new("UIScale")
bigScale.Parent = big
function Hud.big(text, sub, col, dur)
	if Hud.menuMode then
		return
	end
	big.Text = text or ""
	bigSub.Text = sub or ""
	big.TextColor3 = col and Core.hex(col) or Color3.new(1, 1, 1)
	big.TextTransparency, big.TextStrokeTransparency = 0, 0
	bigSub.TextTransparency, bigSub.TextStrokeTransparency = 0, 0.35
	bigT = dur or 2
	bigScale.Scale = 1.6
	TweenService:Create(bigScale, TweenInfo.new(0.25, Enum.EasingStyle.Back), { Scale = 1 }):Play()
end

local banner = label(gui, "", 28, nil, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 104), Size = UDim2.new(1, 0, 0, 34) })
local bannerT = 0
function Hud.banner(text, col)
	if Hud.menuMode then
		return
	end
	banner.Text = text
	banner.TextColor3 = col and Core.hex(col) or Color3.new(1, 1, 1)
	bannerT = 2.2
end

---------------------------------------------------------------- tag timer / waiting note
local tagL = label(
	gui,
	"",
	30,
	Color3.fromRGB(255, 90, 90),
	{ AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 140), Size = UDim2.fromOffset(300, 34), Visible = false }
)
function Hud.tag(t, itName)
	if not t then
		tagL.Visible = false
		return
	end
	tagL.Visible = true
	tagL.Text = string.format("💣 %s · %d", itName or "?", math.ceil(t))
end
local waitL = label(
	gui,
	"",
	22,
	Color3.fromRGB(220, 220, 230),
	{ AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -24), Size = UDim2.fromOffset(600, 30), Visible = false }
)
function Hud.waiting(text)
	waitL.Visible = text ~= nil and not Hud.menuMode
	waitL.Text = text or ""
end

---------------------------------------------------------------- kill feed
local feed = Instance.new("Frame")
feed.BackgroundTransparency = 1
feed.AnchorPoint = Vector2.new(1, 0)
feed.Position = UDim2.new(1, -12, 0, 104)
feed.Size = UDim2.fromOffset(320, 200)
feed.Parent = gui
local fl = Instance.new("UIListLayout")
fl.HorizontalAlignment = Enum.HorizontalAlignment.Right
fl.Padding = UDim.new(0, 4)
fl.SortOrder = Enum.SortOrder.LayoutOrder
fl.Parent = feed
local feedN = 0
function Hud.feed(killer, victim, how)
	feedN += 1
	local f = Instance.new("Frame")
	f.Size = UDim2.fromOffset(320, 24)
	f.BackgroundColor3 = Color3.fromRGB(10, 10, 16)
	f.BackgroundTransparency = 0.35
	f.LayoutOrder = feedN
	corner(f, 6)
	local rt = label(
		f,
		"",
		15,
		nil,
		{ Size = UDim2.new(1, -12, 1, 0), Position = UDim2.fromOffset(6, 0), TextXAlignment = Enum.TextXAlignment.Right, RichText = true }
	)
	local function nm(p)
		if not p then
			return ""
		end
		return string.format('<font color="#%s">%s</font>', p.colorHex, p.name)
	end
	if killer and killer ~= victim then
		rt.Text = nm(killer) .. '  <font color="#bbbbbb">' .. (how or "×") .. "</font>  " .. nm(victim)
	else
		rt.Text = nm(victim) .. '  <font color="#bbbbbb">' .. (how or "fell") .. "</font>"
	end
	f.Parent = feed
	task.delay(5, function()
		f:Destroy()
	end)
	local kids = {}
	for _, c in feed:GetChildren() do
		if c:IsA("Frame") then
			table.insert(kids, c)
		end
	end
	if #kids > 6 then
		table.sort(kids, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		kids[1]:Destroy()
	end
end

---------------------------------------------------------------- toasts (coins earned, unlocks)
local toastF = Instance.new("Frame")
toastF.BackgroundTransparency = 1
toastF.AnchorPoint = Vector2.new(0.5, 1)
toastF.Position = UDim2.new(0.5, 0, 1, -70)
toastF.Size = UDim2.fromOffset(420, 160)
toastF.Parent = gui
local tl = Instance.new("UIListLayout")
tl.HorizontalAlignment = Enum.HorizontalAlignment.Center
tl.VerticalAlignment = Enum.VerticalAlignment.Bottom
tl.Padding = UDim.new(0, 4)
tl.Parent = toastF
function Hud.toast(text, col)
	local f = Instance.new("Frame")
	f.Size = UDim2.fromOffset(420, 30)
	f.BackgroundColor3 = Color3.fromRGB(20, 18, 30)
	f.BackgroundTransparency = 0.15
	corner(f, 8)
	local st = Instance.new("UIStroke")
	st.Color = col or Color3.fromRGB(255, 210, 58)
	st.Thickness = 2
	st.Parent = f
	label(f, text, 17, col or Color3.fromRGB(255, 225, 120), { Size = UDim2.fromScale(1, 1) })
	f.Parent = toastF
	task.delay(3.2, function()
		TweenService:Create(f, TweenInfo.new(0.3), { BackgroundTransparency = 1 }):Play()
		task.wait(0.3)
		f:Destroy()
	end)
end

---------------------------------------------------------------- coins, level, menu buttons (top left)
local topL = Instance.new("Frame")
topL.BackgroundTransparency = 1
topL.Position = UDim2.fromOffset(12, 104)
topL.Size = UDim2.fromOffset(240, 200)
topL.Parent = gui
local coinsL = label(topL, "🪙 0", 22, Color3.fromRGB(255, 214, 70), { Size = UDim2.fromOffset(240, 26), TextXAlignment = Enum.TextXAlignment.Left })
local lvL = label(topL, "LV 1", 15, nil, { Position = UDim2.fromOffset(0, 28), Size = UDim2.fromOffset(60, 16), TextXAlignment = Enum.TextXAlignment.Left })
local xpBar = Instance.new("Frame")
xpBar.Position = UDim2.fromOffset(50, 32)
xpBar.Size = UDim2.fromOffset(130, 9)
xpBar.BackgroundColor3 = Color3.fromRGB(30, 30, 44)
xpBar.BorderSizePixel = 0
corner(xpBar, 4)
xpBar.Parent = topL
local xpFill = Instance.new("Frame")
xpFill.BackgroundColor3 = Color3.fromRGB(120, 200, 255)
xpFill.BorderSizePixel = 0
xpFill.Size = UDim2.fromScale(0, 1)
corner(xpFill, 4)
xpFill.Parent = xpBar
local streakL = label(
	topL,
	"",
	13,
	Color3.fromRGB(255, 150, 90),
	{ Position = UDim2.fromOffset(0, 46), Size = UDim2.fromOffset(240, 16), TextXAlignment = Enum.TextXAlignment.Left }
)

local btnF = Instance.new("Frame")
btnF.BackgroundTransparency = 1
btnF.Position = UDim2.fromOffset(0, 68)
btnF.Size = UDim2.fromOffset(240, 130)
btnF.Parent = topL
local bl = Instance.new("UIGridLayout")
bl.CellSize = UDim2.fromOffset(112, 30)
bl.CellPadding = UDim2.fromOffset(6, 6)
bl.SortOrder = Enum.SortOrder.LayoutOrder
bl.Parent = btnF
Hud.onButton = function(_) end
local dots = {}
local function topBtn(name, text, col, order)
	local b = Instance.new("TextButton")
	b.Name = name
	b.Text = text
	b.Font = FONT
	b.TextSize = 15
	b.TextColor3 = Color3.new(1, 1, 1)
	b.BackgroundColor3 = col
	b.LayoutOrder = order
	b.AutoButtonColor = true
	corner(b, 8)
	local st = Instance.new("UIStroke")
	st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	st.Color = Color3.new(0, 0, 0)
	st.Thickness = 2
	st.Transparency = 0.5
	st.Parent = b
	local dot = Instance.new("Frame")
	dot.Size = UDim2.fromOffset(12, 12)
	dot.Position = UDim2.new(1, -8, 0, -4)
	dot.BackgroundColor3 = Color3.fromRGB(255, 60, 60)
	dot.Visible = false
	corner(dot, 6)
	dot.Parent = b
	dots[name] = dot
	b.Parent = btnF
	b.Activated:Connect(function()
		Hud.onButton(name)
	end)
	return b
end
topBtn("shop", "🛒 SHOP", Color3.fromRGB(60, 140, 255), 1)
topBtn("robux", "💎 ROBUX", Color3.fromRGB(40, 190, 110), 2)
topBtn("daily", "🎁 DAILY", Color3.fromRGB(255, 140, 40), 3)
topBtn("settings", "⚙ SETTINGS", Color3.fromRGB(90, 90, 110), 4)

function Hud.profile(v)
	coinsL.Text = "🪙 " .. tostring(v.coins)
	lvL.Text = "LV " .. v.level
	xpFill.Size = UDim2.fromScale(math.clamp(v.xpInto / math.max(1, v.xpNeed), 0, 1), 1)
	streakL.Text = (v.streak or 0) > 1 and ("🔥 " .. v.streak .. " day streak") or ""
	local doneCh = false
	for _, box in { v.ch and v.ch.d, v.ch and v.ch.w } do
		for _, c in box and box.list or {} do
			if c.p >= c.n and not c.claimed then
				doneCh = true
			end
		end
	end
	dots.daily.Visible = (not v.claimedToday) or doneCh
	Hud.dailyDot = dots.daily.Visible
end

---------------------------------------------------------------- main-menu mode: the menu has its own buttons
Hud.menuMode = false
function Hud.setMenuMode(on)
	Hud.menuMode = on
	cardsF.Visible = not on
	btnF.Visible = not on
	if on then
		topL.AnchorPoint = Vector2.new(1, 0)
		topL.Position = UDim2.new(1, -12, 0, 60)
		for _, c in topL:GetChildren() do
			if c:IsA("TextLabel") then
				c.TextXAlignment = Enum.TextXAlignment.Right
			end
		end
		xpBar.Position = UDim2.new(1, -130, 0, 32)
	else
		topL.AnchorPoint = Vector2.new(0, 0)
		topL.Position = UDim2.fromOffset(12, 104)
		for _, c in topL:GetChildren() do
			if c:IsA("TextLabel") then
				c.TextXAlignment = Enum.TextXAlignment.Left
			end
		end
		xpBar.Position = UDim2.fromOffset(50, 32)
	end
	if on then
		waitL.Visible = false
	end
end

---------------------------------------------------------------- boss health bar
local bossF = Instance.new("Frame")
bossF.AnchorPoint = Vector2.new(0.5, 0)
bossF.Position = UDim2.new(0.5, 0, 0, 100)
bossF.Size = UDim2.fromOffset(560, 40)
bossF.BackgroundTransparency = 1
bossF.Visible = false
bossF.Parent = gui
local bossName = label(bossF, "THE WARDEN", 18, Color3.fromRGB(255, 90, 120), { Size = UDim2.new(1, 0, 0, 20), TextXAlignment = Enum.TextXAlignment.Left })
local bossPhase = label(bossF, "", 15, Color3.new(1, 1, 1), { Size = UDim2.new(1, 0, 0, 20), TextXAlignment = Enum.TextXAlignment.Right })
local bossBar = Instance.new("Frame")
bossBar.Position = UDim2.fromOffset(0, 22)
bossBar.Size = UDim2.new(1, 0, 0, 14)
bossBar.BackgroundColor3 = Color3.fromRGB(30, 10, 16)
bossBar.BorderSizePixel = 0
corner(bossBar, 5)
local bbs = Instance.new("UIStroke")
bbs.Color = Color3.new(0, 0, 0)
bbs.Thickness = 2
bbs.Parent = bossBar
bossBar.Parent = bossF
local bossLag = Instance.new("Frame")
bossLag.BackgroundColor3 = Color3.fromRGB(255, 240, 200)
bossLag.BorderSizePixel = 0
bossLag.Size = UDim2.fromScale(1, 1)
corner(bossLag, 5)
bossLag.Parent = bossBar
local bossFill = Instance.new("Frame")
bossFill.BorderSizePixel = 0
bossFill.Size = UDim2.fromScale(1, 1)
corner(bossFill, 5)
bossFill.Parent = bossBar
local lagK = 1
local PH = { "VOLLEY", "SWEEP", "BARRAGE", "HUNT" }
function Hud.boss(B, coreHex, dt)
	if not B or Hud.menuMode then
		bossF.Visible = false
		return
	end
	bossF.Visible = true
	local k = math.clamp(B.hp / math.max(1, B.maxhp), 0, 1)
	lagK = k > lagK and k or lagK + (k - lagK) * math.min(1, (dt or 0.016) * 3)
	bossFill.Size = UDim2.fromScale(k, 1)
	bossLag.Size = UDim2.fromScale(lagK, 1)
	local c = Core.hex(coreHex or "#ff3d6a")
	bossFill.BackgroundColor3 = c
	bossName.Text = "THE WARDEN · LEVEL " .. tostring(B.level)
	bossName.TextColor3 = c
	bossPhase.Text = B.phase > 0 and ("PHASE " .. B.phase .. " · " .. PH[B.phase]) or "INCOMING"
end

---------------------------------------------------------------- full-screen flash (kills, explosions, the Warden going down)
local flashF = Instance.new("Frame")
flashF.Size = UDim2.fromScale(1, 1)
flashF.BackgroundColor3 = Color3.new(1, 1, 1)
flashF.BackgroundTransparency = 1
flashF.BorderSizePixel = 0
flashF.ZIndex = 0
flashF.Parent = gui
local flashA = 0
function Hud.flash(col, a)
	flashF.BackgroundColor3 = col or Color3.new(1, 1, 1)
	flashA = math.max(flashA, a or 0.4)
end

---------------------------------------------------------------- per-frame fades
local fpsL = Instance.new("TextLabel")
fpsL.Name = "FPS"
fpsL.BackgroundTransparency = 0.4
fpsL.BackgroundColor3 = Color3.fromRGB(10, 10, 20)
fpsL.TextColor3 = Color3.fromRGB(140, 255, 160)
fpsL.Font = Enum.Font.GothamBold
fpsL.TextSize = 14
fpsL.AnchorPoint = Vector2.new(1, 1)
fpsL.Position = UDim2.new(1, -8, 1, -8)
fpsL.Size = UDim2.fromOffset(74, 22)
fpsL.Visible = false
fpsL.Parent = gui
local fpsAcc, fpsN = 0, 0
function Hud.setFps(on)
	fpsL.Visible = on
end
function Hud.update(dt)
	if fpsL.Visible then
		fpsAcc += dt
		fpsN += 1
		if fpsAcc >= 0.5 then
			fpsL.Text = tostring(math.floor(fpsN / fpsAcc + 0.5)) .. " FPS"
			fpsAcc, fpsN = 0, 0
		end
	end
	if flashA > 0 then
		flashA = math.max(0, flashA - dt * 2.2)
		flashF.BackgroundTransparency = 1 - flashA
	end
	if bigT > 0 then
		bigT -= dt
		if bigT < 0.4 then
			local k = 1 - math.max(0, bigT) / 0.4
			big.TextTransparency, big.TextStrokeTransparency = k, k
			bigSub.TextTransparency, bigSub.TextStrokeTransparency = k, math.max(0.35, k)
		end
	end
	if bannerT > 0 then
		bannerT -= dt
		banner.TextTransparency = bannerT < 0.4 and 1 - bannerT / 0.4 or 0
	end
end

return Hud

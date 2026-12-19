--!nocheck
-- Main menu (over the live fight), online rooms, join by code, weapons and stages lists, controls,
-- host settings, the pause menu, the match winner screen and the sandbox toolbar.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local UIS = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Core = require(RS.Shared.Sim.Core)
local World = require(RS.Shared.Sim.World)

local MM = {}
local layoutFor -- defined at the bottom, used every frame
MM.inFight = false
MM.room = { room = false, code = "", mode = "versus", online = 0, wOff = {}, mOff = {} }
MM.mode = "versus" -- the mode the fight is in right now (from snapshots)
MM.paused = false
MM.invoke = function(...)
	return false
end -- set by Main: calls the server, returns ok, result
MM.openTab = function(_tab) end -- set by Main: opens the shop / locker window
MM.sfx = function(_name) end

local LP = Players.LocalPlayer
local FONT = Enum.Font.FredokaOne -- the UI pack's font: chunky and solid
local FONT2 = Enum.Font.GothamBold
local WHITE = Color3.new(1, 1, 1)
local GOLD = Color3.fromRGB(255, 210, 58)

local gui = Instance.new("ScreenGui")
gui.Name = "RagdollRumbleMain"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 5
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = LP:WaitForChild("PlayerGui")
MM.gui = gui

---------------------------------------------------------------- little builders
local function corner(o, r)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r or 6)
	c.Parent = o
end
local function stroke(o, col, th, tr)
	local s = Instance.new("UIStroke")
	s.Color = col or WHITE
	s.Thickness = th or 2
	s.Transparency = tr or 0
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Parent = o
	return s
end
local function grad(o, a, b, rot)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(a, b)
	g.Rotation = rot or 90
	g.Parent = o
	return g
end
local function label(parent, text, size, col, props)
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Font = FONT
	t.Text = text or ""
	t.TextSize = size or 18
	t.TextColor3 = col or WHITE
	for k, v in props or {} do
		t[k] = v
	end
	t.Parent = parent
	return t
end
local function frame(parent, props)
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	for k, v in props or {} do
		f[k] = v
	end
	f.Parent = parent
	return f
end
local function list(parent, pad, dir, align)
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, pad or 8)
	l.FillDirection = dir or Enum.FillDirection.Vertical
	l.HorizontalAlignment = align or Enum.HorizontalAlignment.Center
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = parent
	return l
end

local STYLES = {
	plain = { Color3.fromRGB(70, 70, 96), Color3.fromRGB(34, 34, 52), Color3.fromRGB(120, 120, 160) },
	primary = { Color3.fromRGB(255, 106, 60), Color3.fromRGB(194, 29, 29), Color3.fromRGB(255, 177, 153) },
	quick = { Color3.fromRGB(63, 208, 122), Color3.fromRGB(23, 138, 69), Color3.fromRGB(168, 255, 200) },
	blue = { Color3.fromRGB(70, 150, 255), Color3.fromRGB(30, 80, 200), Color3.fromRGB(170, 210, 255) },
	gold = { Color3.fromRGB(255, 224, 102), Color3.fromRGB(255, 138, 30), Color3.fromRGB(255, 255, 255) },
	red = { Color3.fromRGB(230, 70, 80), Color3.fromRGB(140, 20, 30), Color3.fromRGB(255, 160, 160) },
	off = { Color3.fromRGB(46, 46, 58), Color3.fromRGB(26, 26, 34), Color3.fromRGB(70, 70, 86) },
}
local function button(parent, text, style, size, props, onClick)
	local st = STYLES[style or "plain"]
	local b = Instance.new("TextButton")
	b.AutoButtonColor = false
	b.Text = text
	b.Font = FONT
	b.TextSize = 18
	b.TextColor3 = WHITE
	-- the colour lives on the background and the gradient is only white-to-grey shading: a UIGradient
	-- also tints the text, and a coloured one made the letters the same colour as the button
	b.BackgroundColor3 = st[1]:Lerp(st[2], 0.35)
	b.Size = size or UDim2.fromOffset(260, 46)
	b.TextStrokeTransparency = 0.25
	b.TextStrokeColor3 = Color3.fromRGB(10, 8, 20)
	corner(b, 6)
	local g = grad(b, WHITE, Color3.fromRGB(175, 175, 185), 90)
	local s = stroke(b, st[3], 2, 0.2)
	local sc = Instance.new("UIScale")
	sc.Parent = b
	for k, v in props or {} do
		b[k] = v
	end
	b.MouseEnter:Connect(function()
		TweenService:Create(sc, TweenInfo.new(0.1), { Scale = 1.05 }):Play()
		b.BackgroundColor3 = STYLES.gold[1]:Lerp(STYLES.gold[2], 0.35)
		b.TextColor3 = Color3.fromRGB(20, 8, 0)
		b.TextStrokeTransparency = 1
		s.Color = WHITE
	end)
	b.MouseLeave:Connect(function()
		TweenService:Create(sc, TweenInfo.new(0.1), { Scale = 1 }):Play()
		local cur = STYLES[b:GetAttribute("style") or style or "plain"]
		b.BackgroundColor3 = cur[1]:Lerp(cur[2], 0.35)
		b.TextColor3 = WHITE
		b.TextStrokeTransparency = 0.25
		s.Color = cur[3]
	end)
	b:SetAttribute("style", style or "plain")
	b.Activated:Connect(function()
		MM.sfx("button")
		if onClick then
			onClick(b)
		end
	end)
	b.Parent = parent
	return b
end
local function restyle(b, style)
	b:SetAttribute("style", style)
	local st = STYLES[style]
	local s = b:FindFirstChildOfClass("UIStroke")
	b.BackgroundColor3 = st[1]:Lerp(st[2], 0.35)
	if s then
		s.Color = st[3]
	end
end

local function toast(text)
	if MM.toast then
		MM.toast(text)
	end
end

-- call the server without freezing the UI
local function ask(what, a, b, cb)
	task.spawn(function()
		local ok, res = MM.invoke(what, a, b)
		if cb then
			cb(ok, res)
		elseif not ok and type(res) == "string" then
			toast(res)
		end
	end)
end
MM.ask = ask

local function isHost()
	return MM.room.room and MM.room.host == LP.UserId
end

local MODE_NAMES = { versus = "VERSUS", ranked = "RANKED", cage = "CAGE FIGHT", tag = "TAG", boss = "BOSS FIGHT", sandbox = "SANDBOX" }

---------------------------------------------------------------- MAIN SCREEN
local main = frame(gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(30, 16, 40), BackgroundTransparency = 0.55, ZIndex = 1 })
-- everything sits on a 1320 x 800 design canvas that scales to the screen
local stageF =
	frame(main, { BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(1320, 800) })
local colScale = Instance.new("UIScale")
colScale.Parent = stageF
local col =
	frame(stageF, { BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 40), Size = UDim2.fromOffset(560, 640) })
list(col, 8)

local logoBox = frame(col, { BackgroundTransparency = 1, Size = UDim2.fromOffset(560, 190), LayoutOrder = 1 })
-- the logo itself lives in a scaled frame so phones can shrink it without moving its letters
local logo =
	frame(logoBox, { BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0), Size = UDim2.fromOffset(560, 190) })
local logoScale = Instance.new("UIScale")
logoScale.Parent = logo
local function logoWord(text, y, size, c1, c2, c3, sc)
	-- three solid layers (drop shadow, thick outline, gradient fill) so the letters are never see-through
	local holder = frame(logo, { BackgroundTransparency = 1, Position = UDim2.fromOffset(0, y), Size = UDim2.new(1, 0, 0, size), Rotation = -3 })
	local shadow = label(holder, text, size, Color3.new(0, 0, 0), { Position = UDim2.fromOffset(5, 6), Size = UDim2.fromScale(1, 1), TextTransparency = 0.35 })
	shadow.ZIndex = 2
	local back = label(holder, text, size, sc, { Size = UDim2.fromScale(1, 1) })
	back.ZIndex = 3
	local s = Instance.new("UIStroke")
	s.Color = sc
	s.Thickness = 6
	s.LineJoinMode = Enum.LineJoinMode.Round
	s.Parent = back
	local t = label(holder, text, size, WHITE, { Size = UDim2.fromScale(1, 1) })
	t.ZIndex = 4
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0, WHITE),
		ColorSequenceKeypoint.new(0.45, c1),
		ColorSequenceKeypoint.new(0.8, c2),
		ColorSequenceKeypoint.new(1, c3),
	})
	g.Rotation = 90
	g.Parent = t
	return holder
end
local l1 = logoWord("RAGDOLL", 6, 84, Color3.fromRGB(255, 226, 122), Color3.fromRGB(255, 138, 46), Color3.fromRGB(255, 61, 61), Color3.fromRGB(26, 5, 5))
local l2 = logoWord("RUMBLE", 84, 100, Color3.fromRGB(122, 243, 255), Color3.fromRGB(46, 139, 255), Color3.fromRGB(107, 61, 255), Color3.fromRGB(5, 5, 26))
local subL = label(
	col,
	"ONLINE STICK BRAWLER · 1–8 PLAYERS",
	14,
	Color3.fromRGB(220, 220, 235),
	{ Size = UDim2.fromOffset(560, 20), LayoutOrder = 2, TextTransparency = 0.1 }
)
local onlineL = label(col, "● … ONLINE NOW", 15, Color3.fromRGB(110, 255, 150), { Size = UDim2.fromOffset(560, 20), LayoutOrder = 3 })

-- room badge (when this server is a room)
local roomBadge = frame(
	col,
	{ Size = UDim2.fromOffset(490, 58), LayoutOrder = 4, BackgroundColor3 = Color3.fromRGB(20, 20, 36), BackgroundTransparency = 0.1, Visible = false }
)
corner(roomBadge, 8)
stroke(roomBadge, Color3.fromRGB(255, 210, 58), 2, 0.2)
local roomCodeL =
	label(roomBadge, "", 24, GOLD, { Position = UDim2.fromOffset(14, 4), Size = UDim2.fromOffset(170, 30), TextXAlignment = Enum.TextXAlignment.Left })
local roomInfoL = label(roomBadge, "", 12, Color3.fromRGB(210, 210, 225), {
	Position = UDim2.fromOffset(14, 34),
	Size = UDim2.new(1, -28, 0, 18),
	TextXAlignment = Enum.TextXAlignment.Left,
	Font = FONT2,
	TextTruncate = Enum.TextTruncate.AtEnd,
})
local hostBtn = button(roomBadge, "HOST SETTINGS", "blue", UDim2.fromOffset(140, 26), { Position = UDim2.new(1, -296, 0, 7), TextSize = 13 })
local leaveRoomBtn = button(roomBadge, "LEAVE ROOM", "red", UDim2.fromOffset(140, 26), { Position = UDim2.new(1, -150, 0, 7), TextSize = 13 })

local btns = frame(col, { BackgroundTransparency = 1, Size = UDim2.fromOffset(560, 300), LayoutOrder = 5 })
list(btns, 8)
local function row(order, h, parent)
	local r = frame(parent or btns, { BackgroundTransparency = 1, Size = UDim2.fromOffset(490, h or 46), LayoutOrder = order })
	list(r, 8, Enum.FillDirection.Horizontal)
	return r
end

local soloBtn = button(btns, "SOLO VS BOTS", "primary", UDim2.fromOffset(490, 60), { TextSize = 28, LayoutOrder = 1 })
local rq = row(2, 50)
local quickBtn = button(rq, "QUICK JOIN", "quick", UDim2.fromOffset(241, 50), { TextSize = 22 })
local rankedBtn = button(rq, "RANKED", "gold", UDim2.fromOffset(241, 50), { TextSize = 22 })
local r2 = row(3)
local roomsBtn = button(r2, "ONLINE ROOMS", "plain", UDim2.fromOffset(241, 46))
local privBtn = button(r2, "PRIVATE ROOM", "plain", UDim2.fromOffset(241, 46))
local r3 = row(4)
local codeBtn = button(r3, "JOIN BY CODE", "plain", UDim2.fromOffset(241, 46))
local sandBtn = button(r3, "SANDBOX", "plain", UDim2.fromOffset(241, 46))
local r4 = row(5, 44)
local cageBtn = button(r4, "CAGE FIGHT", "plain", UDim2.fromOffset(158, 44), { TextSize = 16 })
local tagBtn = button(r4, "TAG", "plain", UDim2.fromOffset(158, 44), { TextSize = 16 })
local bossBtn = button(r4, "BOSS FIGHT", "plain", UDim2.fromOffset(158, 44), { TextSize = 16 })

-- the bottom bar: everything that is not a way to play (no leaderboard button: the boards are on screen)
local BAR_UP = 96 -- about an inch above the bottom edge
local bar = frame(
	stageF,
	{ BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -BAR_UP), Size = UDim2.fromOffset(1410, 44) }
)
list(bar, 8, Enum.FillDirection.Horizontal)
local barScale = Instance.new("UIScale")
barScale.Parent = bar
local function barBtn(text, style, w)
	return button(bar, text, style, UDim2.fromOffset(w or 108, 42), { TextSize = 14 })
end
local shopBtn = barBtn("ITEM SHOP", "quick")
local lockerBtn = barBtn("LOCKER")
local seasonBtn = barBtn("SEASON PASS", "plain", 118)
local chalBtn = barBtn("CHALLENGES", "plain", 118)
local robuxBtn = barBtn("ROBUX")
local donateBtn = barBtn("♥ DONATE", "red")
local wepBtn = barBtn("WEAPONS")
local stageBtn = barBtn("STAGES")
local setBtn = barBtn("SETTINGS")
local ctrlBtn = barBtn("CONTROLS")
local inviteBtn = barBtn("INVITE +20%", "blue", 124)
local codesBtn = barBtn("CODES", "gold", 90)
local chalDot = frame(
	chalBtn,
	{ Size = UDim2.fromOffset(12, 12), Position = UDim2.new(1, -8, 0, -4), BackgroundColor3 = Color3.fromRGB(255, 70, 70), Visible = false, ZIndex = 3 }
)
corner(chalDot, 6)

---------------------------------------------------------------- side boards
-- edit these two lists for each update
local NEWS = {
	{ "CODES ARE HERE!", "Redeem RUMBLE for 500 free coins" },
	{ "NEW UPDATE", "Scenery props on every stage!" },
	{ "WINTER SEASON", "Rank up the Season Pass!" },
	{ "6 NEW FINISHERS", "Decapitate, Impale, Neck Snap…" },
}
local PATCH = {
	title = "LATEST CHANGES & FIXES",
	lines = {
		"Themed background props on all stages",
		"6 new finishers in the shop",
		"Coin icons from the UI pack",
		"Season Pass and donation tiers",
		"New main menu layout",
	},
}
local PANEL_BG = Color3.fromRGB(26, 28, 44)
local ROW_BG = Color3.fromRGB(40, 42, 62)
local MEDAL = { Color3.fromRGB(255, 196, 46), Color3.fromRGB(205, 210, 222), Color3.fromRGB(228, 140, 70) }
local sidePanels = {} -- { frame, right side?, y on big screens }
local function sidePanel(x, y, w, h, title, icon)
	local p = frame(stageF, { Position = UDim2.fromOffset(x, y), Size = UDim2.fromOffset(w, h), BackgroundColor3 = PANEL_BG, BackgroundTransparency = 0.08 })
	table.insert(sidePanels, { f = p, right = x > 600, y = y, h = h })
	corner(p, 10)
	stroke(p, Color3.fromRGB(120, 126, 170), 2, 0.45)
	label(
		p,
		(icon and (icon .. " ") or "") .. title,
		24,
		GOLD,
		{ Position = UDim2.fromOffset(14, 8), Size = UDim2.new(1, -28, 0, 32), TextXAlignment = Enum.TextXAlignment.Left }
	)
	local body = frame(p, { BackgroundTransparency = 1, Position = UDim2.fromOffset(12, 46), Size = UDim2.new(1, -24, 1, -56) })
	list(body, 6)
	return p, body
end
-- a top-4 board; clicking it opens the full leaderboard
local function boardPanel(y, title, tab)
	local p, body = sidePanel(18, y, 258, 204, title)
	local hit = Instance.new("TextButton")
	hit.BackgroundTransparency = 1
	hit.Text = ""
	hit.Size = UDim2.fromScale(1, 1)
	hit.ZIndex = 5
	hit.Parent = p
	hit.Activated:Connect(function()
		MM.sfx("button")
		MM.openTab(tab)
	end)
	local rowsL = {}
	for i = 1, 4 do
		local r = frame(body, { Size = UDim2.new(1, 0, 0, 32), BackgroundColor3 = ROW_BG, BackgroundTransparency = 0.1, LayoutOrder = i })
		corner(r, 6)
		label(
			r,
			"#" .. i,
			16,
			MEDAL[i] or Color3.fromRGB(200, 200, 220),
			{ Position = UDim2.fromOffset(8, 0), Size = UDim2.fromOffset(28, 32), TextXAlignment = Enum.TextXAlignment.Left }
		)
		local n = label(r, i == 1 and "Loading…" or "", 15, WHITE, {
			Position = UDim2.fromOffset(38, 0),
			Size = UDim2.new(1, -150, 1, 0),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
		local v = label(
			r,
			"",
			14,
			WHITE,
			{ AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -8, 0, 0), Size = UDim2.fromOffset(110, 32), TextXAlignment = Enum.TextXAlignment.Right }
		)
		rowsL[i] = { n = n, v = v }
	end
	return rowsL
end
local donorRows = boardPanel(200, "DONATIONS", "donate")
local winRows = boardPanel(416, "WINS & KILLS", "boardWins")
local function fmt(n)
	local s = tostring(math.floor(tonumber(n) or 0))
	local out = s:reverse():gsub("(%d%d%d)", "%1,"):reverse()
	return (out:gsub("^,", ""))
end
local function fillBoard(rowsL, list_, val, empty)
	for i = 1, 4 do
		local e = list_[i]
		rowsL[i].n.Text = e and e.name or (i == 1 and empty or "—")
		rowsL[i].v.Text = e and val(e) or ""
	end
end
local boardsT = -1e9
local function refreshBoards()
	if os.clock() - boardsT < 60 then
		return
	end
	boardsT = os.clock()
	task.spawn(function()
		local ok, l = MM.invoke("top", "donors")
		if ok and type(l) == "table" then
			fillBoard(donorRows, l, function(e)
				return fmt(e.wins) .. " R$"
			end, "Be the first!")
		end
		local ok2, l2 = MM.invoke("top", "wins")
		if ok2 and type(l2) == "table" then
			fillBoard(winRows, l2, function(e)
				return fmt(e.wins) .. " W / " .. fmt(e.kills or 0) .. " K"
			end, "Be the first!")
		end
	end)
end

do -- news
	local _, body = sidePanel(1046, 202, 258, 226, "NEWS", "📣")
	for i, n in NEWS do
		local r = frame(body, { Size = UDim2.new(1, 0, 0, 52), BackgroundColor3 = ROW_BG, BackgroundTransparency = 0.1, LayoutOrder = i })
		corner(r, 6)
		label(r, n[1], 16, WHITE, { Position = UDim2.fromOffset(10, 4), Size = UDim2.new(1, -20, 0, 24), TextXAlignment = Enum.TextXAlignment.Left })
		label(r, "• " .. n[2], 12, Color3.fromRGB(210, 212, 230), {
			Position = UDim2.fromOffset(10, 28),
			Size = UDim2.new(1, -20, 0, 18),
			TextXAlignment = Enum.TextXAlignment.Left,
			Font = FONT2,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
	end
end
do -- patch notes
	local _, body = sidePanel(1046, 440, 258, 180, "PATCH NOTES", "☰")
	local r = frame(body, { Size = UDim2.new(1, 0, 0, 118), BackgroundColor3 = ROW_BG, BackgroundTransparency = 0.1 })
	corner(r, 6)
	label(r, PATCH.title, 15, WHITE, {
		Position = UDim2.fromOffset(10, 4),
		Size = UDim2.new(1, -20, 0, 22),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextTruncate = Enum.TextTruncate.AtEnd,
	})
	for i, t in PATCH.lines do
		label(r, "• " .. t, 11, Color3.fromRGB(210, 212, 230), {
			Position = UDim2.fromOffset(10, 10 + i * 17),
			Size = UDim2.new(1, -20, 0, 16),
			TextXAlignment = Enum.TextXAlignment.Left,
			Font = FONT2,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
	end
end

---------------------------------------------------------------- PANELS (modal windows over the menu)
local shade = frame(gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.45, Visible = false, ZIndex = 20 })
local panel = frame(shade, {
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.new(0.8, 0, 0.8, 0),
	BackgroundColor3 = Color3.fromRGB(16, 15, 26),
	ZIndex = 21,
})
corner(panel, 12)
stroke(panel, Color3.fromRGB(90, 90, 140), 2)
do
	local c = Instance.new("UISizeConstraint")
	c.MaxSize = Vector2.new(1000, 640)
	c.Parent = panel
end
local pTitle = label(
	panel,
	"",
	28,
	WHITE,
	{ Position = UDim2.fromOffset(20, 10), Size = UDim2.new(1, -90, 0, 36), TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 22 }
)
local pHint = label(panel, "", 14, Color3.fromRGB(190, 190, 210), {
	Position = UDim2.fromOffset(20, 46),
	Size = UDim2.new(1, -40, 0, 18),
	TextXAlignment = Enum.TextXAlignment.Left,
	Font = FONT2,
	ZIndex = 22,
	TextWrapped = true,
})
local pBody = frame(panel, { BackgroundTransparency = 1, Position = UDim2.fromOffset(16, 72), Size = UDim2.new(1, -32, 1, -88), ZIndex = 22 })
local pClose = button(panel, "✕", "red", UDim2.fromOffset(40, 36), { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 12), ZIndex = 23 })
local panelKind = nil
local function closePanel()
	shade.Visible = false
	panelKind = nil
end
pClose.Activated:Connect(closePanel)
local function clearBody()
	for _, c in pBody:GetChildren() do
		c:Destroy()
	end
end
local function scroller(parent, cellW, cellH)
	local sf = Instance.new("ScrollingFrame")
	sf.BackgroundTransparency = 1
	sf.BorderSizePixel = 0
	sf.Size = UDim2.fromScale(1, 1)
	sf.ScrollBarThickness = 8
	sf.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sf.CanvasSize = UDim2.new()
	sf.ZIndex = 22
	if cellW then
		local g = Instance.new("UIGridLayout")
		g.CellSize = UDim2.fromOffset(cellW, cellH)
		g.CellPadding = UDim2.fromOffset(8, 8)
		g.SortOrder = Enum.SortOrder.LayoutOrder
		g.Parent = sf
	else
		local l = list(sf, 8, nil, Enum.HorizontalAlignment.Left)
		local _ = l
	end
	sf.Parent = parent
	return sf
end
local function openPanel(kind, title, hint)
	panelKind = kind
	shade.Visible = true
	pTitle.Text = title
	pHint.Text = hint or ""
	clearBody()
end

local renderPanel -- forward

-------- online rooms
local function roomsPanel()
	openPanel("rooms", "ONLINE ROOMS", "Public rooms people are playing in right now. Make your own and anyone can join it from here.")
	local top = frame(pBody, { BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 44), ZIndex = 22 })
	list(top, 10, Enum.FillDirection.Horizontal, Enum.HorizontalAlignment.Left)
	button(top, "CREATE PUBLIC ROOM", "quick", UDim2.fromOffset(240, 40), { TextSize = 16, ZIndex = 23 }, function()
		closePanel()
		ask("create", "versus", "pub")
	end)
	button(top, "REFRESH", "plain", UDim2.fromOffset(140, 40), { TextSize = 16, ZIndex = 23 }, function()
		roomsPanel()
	end)
	local holder = frame(pBody, { BackgroundTransparency = 1, Position = UDim2.fromOffset(0, 54), Size = UDim2.new(1, 0, 1, -54), ZIndex = 22 })
	local note = label(holder, "Loading rooms…", 18, Color3.fromRGB(200, 200, 215), { Size = UDim2.new(1, 0, 0, 30), ZIndex = 22 })
	ask("rooms", nil, nil, function(ok, rooms)
		if panelKind ~= "rooms" or not holder.Parent then
			return
		end
		if not ok or type(rooms) ~= "table" then
			note.Text = "Couldn't load rooms right now."
			return
		end
		if #rooms == 0 then
			note.Text = "No public rooms right now. Make one, or hit QUICK JOIN to fight here."
			return
		end
		note:Destroy()
		local sf = scroller(holder)
		for i, r in rooms do
			local f = frame(sf, { Size = UDim2.new(1, -12, 0, 54), BackgroundColor3 = Color3.fromRGB(30, 30, 46), LayoutOrder = i, ZIndex = 22 })
			corner(f, 8)
			label(f, tostring(r.name or "Room"), 20, WHITE, {
				Position = UDim2.fromOffset(14, 4),
				Size = UDim2.new(0.5, 0, 0, 26),
				TextXAlignment = Enum.TextXAlignment.Left,
				ZIndex = 23,
				TextTruncate = Enum.TextTruncate.AtEnd,
			})
			label(
				f,
				tostring(r.mode or "") .. " · CODE " .. tostring(r.code or ""),
				13,
				Color3.fromRGB(190, 190, 210),
				{ Position = UDim2.fromOffset(14, 30), Size = UDim2.new(0.5, 0, 0, 18), TextXAlignment = Enum.TextXAlignment.Left, Font = FONT2, ZIndex = 23 }
			)
			label(
				f,
				tostring(r.n or 0) .. " / 8",
				20,
				GOLD,
				{ AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -150, 0.5, 0), Size = UDim2.fromOffset(80, 30), ZIndex = 23 }
			)
			button(
				f,
				r.here and "YOU'RE HERE" or "JOIN",
				r.here and "off" or "quick",
				UDim2.fromOffset(120, 38),
				{ AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -12, 0.5, 0), TextSize = 15, ZIndex = 23 },
				function()
					if r.here then
						closePanel()
						ask("play")
						return
					end
					closePanel()
					ask("join", r.code)
				end
			)
		end
	end)
end

-------- join by code
local function codePanel()
	openPanel("code", "JOIN BY CODE", "Type the 5-letter room code your friend sees on their screen.")
	local box = Instance.new("TextBox")
	box.Size = UDim2.fromOffset(320, 64)
	box.Position = UDim2.new(0.5, -230, 0, 30)
	box.BackgroundColor3 = Color3.fromRGB(30, 30, 46)
	box.TextColor3 = GOLD
	box.Font = FONT
	box.TextSize = 40
	box.PlaceholderText = "ABCDE"
	box.PlaceholderColor3 = Color3.fromRGB(90, 90, 110)
	box.Text = ""
	box.ClearTextOnFocus = false
	box.ZIndex = 23
	corner(box, 8)
	stroke(box, Color3.fromRGB(255, 210, 58), 2, 0.3)
	box.Parent = pBody
	box:GetPropertyChangedSignal("Text"):Connect(function()
		local t = string.upper(box.Text):gsub("[^A-Z]", "")
		t = string.sub(t, 1, 5)
		if t ~= box.Text then
			box.Text = t
		end
	end)
	local function go()
		if #box.Text ~= 5 then
			toast("Room codes are 5 letters")
			return
		end
		closePanel()
		ask("join", box.Text)
	end
	button(pBody, "JOIN", "quick", UDim2.fromOffset(130, 64), { Position = UDim2.new(0.5, 100, 0, 30), TextSize = 22, ZIndex = 23 }, go)
	box.FocusLost:Connect(function(enter)
		if enter then
			go()
		end
	end)
	task.defer(function()
		box:CaptureFocus()
	end)
end

-------- promo codes
local function codesPanel()
	openPanel("codes", "CODES", "Got a code from a video, Discord or the game page? Type it here for free coins.")
	local box = Instance.new("TextBox")
	box.Size = UDim2.fromOffset(320, 64)
	box.Position = UDim2.new(0.5, -230, 0, 30)
	box.BackgroundColor3 = Color3.fromRGB(30, 30, 46)
	box.TextColor3 = GOLD
	box.Font = FONT
	box.TextSize = 32
	box.PlaceholderText = "ENTER CODE"
	box.PlaceholderColor3 = Color3.fromRGB(90, 90, 110)
	box.Text = ""
	box.ClearTextOnFocus = false
	box.ZIndex = 23
	corner(box, 8)
	stroke(box, Color3.fromRGB(255, 210, 58), 2, 0.3)
	box.Parent = pBody
	box:GetPropertyChangedSignal("Text"):Connect(function()
		local t = string.upper(box.Text):gsub("[^A-Z0-9]", "")
		t = string.sub(t, 1, 24)
		if t ~= box.Text then
			box.Text = t
		end
	end)
	local busy = false
	local function go()
		if busy then
			return
		end
		if #box.Text == 0 then
			toast("Type a code first")
			return
		end
		busy = true
		ask("redeem", box.Text, nil, function(ok, res)
			busy = false
			if ok then
				closePanel()
			elseif type(res) == "string" then
				toast(res)
			end
		end)
	end
	button(pBody, "REDEEM", "gold", UDim2.fromOffset(130, 64), { Position = UDim2.new(0.5, 100, 0, 30), TextSize = 22, ZIndex = 23 }, go)
	box.FocusLost:Connect(function(enter)
		if enter then
			go()
		end
	end)
	task.defer(function()
		box:CaptureFocus()
	end)
end

-------- weapons
local function weaponsPanel()
	local host = isHost()
	openPanel(
		"weapons",
		"WEAPONS",
		host and "Click a weapon to turn it on or off in your room's crates." or "Every weapon that drops in crates. Room hosts can switch weapons on and off."
	)
	local off = {}
	for _, id in MM.room.wOff or {} do
		off[id] = true
	end
	if host then
		button(pBody, "ALL ON", "plain", UDim2.fromOffset(110, 30), { Position = UDim2.new(1, -112, 0, -40), TextSize = 13, ZIndex = 23 }, function()
			ask("host", "allWeapons")
		end)
	end
	local sf = scroller(pBody, 172, 74)
	for i, w in World.WEAPONS do
		local isOff = off[w.id] == true
		local b = Instance.new("TextButton")
		b.AutoButtonColor = host
		b.Text = ""
		b.BackgroundColor3 = isOff and Color3.fromRGB(34, 30, 36) or Color3.fromRGB(32, 34, 52)
		b.LayoutOrder = i
		b.ZIndex = 22
		corner(b, 8)
		stroke(b, isOff and Color3.fromRGB(120, 50, 60) or Color3.fromRGB(80, 90, 130), 2, 0.2)
		label(b, string.upper(w.name), 15, isOff and Color3.fromRGB(130, 120, 130) or WHITE, {
			Position = UDim2.fromOffset(10, 6),
			Size = UDim2.new(1, -20, 0, 20),
			TextXAlignment = Enum.TextXAlignment.Left,
			ZIndex = 23,
			TextScaled = false,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
		local kind = w.kind == "melee" and "MELEE" or string.upper(w.cat or w.kind or "")
		label(
			b,
			kind .. (w.dmg and (" · DMG " .. math.floor(w.dmg)) or "") .. (w.ammo and w.kind ~= "melee" and (" · " .. w.ammo .. " AMMO") or ""),
			11,
			Color3.fromRGB(180, 180, 200),
			{ Position = UDim2.fromOffset(10, 28), Size = UDim2.new(1, -20, 0, 16), TextXAlignment = Enum.TextXAlignment.Left, Font = FONT2, ZIndex = 23 }
		)
		label(
			b,
			isOff and "OFF" or "ON",
			12,
			isOff and Color3.fromRGB(255, 90, 90) or Color3.fromRGB(110, 255, 150),
			{ Position = UDim2.fromOffset(10, 48), Size = UDim2.new(1, -20, 0, 16), TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 23 }
		)
		b.Activated:Connect(function()
			if host then
				ask("host", "weapon", w.id)
			end
		end)
		b.Parent = sf
	end
end

-------- stages
local function stagesPanel()
	local host = isHost()
	openPanel(
		"stages",
		"STAGES",
		host and "Click a stage to take it out of (or back into) your room's rotation."
			or ("All " .. #World.MAPS .. " stages. Room hosts can choose which ones come up.")
	)
	local off = {}
	for _, id in MM.room.mOff or {} do
		off[id] = true
	end
	if host then
		button(pBody, "ALL ON", "plain", UDim2.fromOffset(110, 30), { Position = UDim2.new(1, -112, 0, -40), TextSize = 13, ZIndex = 23 }, function()
			ask("host", "allMaps")
		end)
	end
	local sf = scroller(pBody, 220, 70)
	for i, m in World.MAPS do
		local isOff = off[m.id] == true
		local b = Instance.new("TextButton")
		b.AutoButtonColor = host
		b.Text = ""
		b.BackgroundColor3 = isOff and Color3.fromRGB(34, 30, 36) or Color3.fromRGB(32, 34, 52)
		b.LayoutOrder = i
		b.ZIndex = 22
		corner(b, 8)
		stroke(b, isOff and Color3.fromRGB(120, 50, 60) or Color3.fromRGB(80, 90, 130), 2, 0.2)
		local tagT = m.boss and "BOSS" or m.tagOnly and "TAG" or m.cage and "CAGE" or m.liminal and "LIMINAL" or ""
		label(b, string.upper(m.name or m.id), 15, isOff and Color3.fromRGB(130, 120, 130) or WHITE, {
			Position = UDim2.fromOffset(10, 6),
			Size = UDim2.new(1, -20, 0, 20),
			TextXAlignment = Enum.TextXAlignment.Left,
			ZIndex = 23,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
		label(b, string.upper(m.gim or ""), 11, Color3.fromRGB(180, 180, 200), {
			Position = UDim2.fromOffset(10, 28),
			Size = UDim2.new(1, -20, 0, 16),
			TextXAlignment = Enum.TextXAlignment.Left,
			Font = FONT2,
			ZIndex = 23,
			TextTruncate = Enum.TextTruncate.AtEnd,
		})
		label(
			b,
			(isOff and "OFF" or "ON") .. (tagT ~= "" and ("  ·  " .. tagT) or ""),
			12,
			isOff and Color3.fromRGB(255, 90, 90) or Color3.fromRGB(110, 255, 150),
			{ Position = UDim2.fromOffset(10, 46), Size = UDim2.new(1, -20, 0, 16), TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 23 }
		)
		b.Activated:Connect(function()
			if host then
				ask("host", "map", m.id)
			end
		end)
		b.Parent = sf
	end
end

-------- controls
local CONTROLS = [[KEYBOARD AND MOUSE
Move: A / D   ·   Jump: W or Space (jump again in the air, grab ledges, wall-jump)
Punch / shoot: F, C or Left Mouse   ·   Block / parry: G, Shift or Right Mouse
Kick: X or Middle Mouse   ·   Uppercut: E   ·   Throw weapon: B or T   ·   Drop down: S
Aim with the mouse while holding a gun.   ·   P: pause   ·   Tab: shop

GAMEPAD
Left stick move · right stick aim · A jump · X / RT hit · B / LT block · RB kick · LB uppercut · Y throw

TOUCH
Left thumbstick moves · buttons on the right jump, hit, block, kick and throw. Drag on the right to aim.

HOW TO WIN
Last one standing takes the round. First to the win target takes the match.
Knock people off the map, into lava, saws and lasers. Block right as a hit lands to PARRY.
BOSS FIGHT: everyone teams up against The Warden. Clear a level and it comes back stronger.]]
local function controlsPanel()
	openPanel("controls", "CONTROLS", "")
	local sf = scroller(pBody)
	label(sf, CONTROLS, 16, Color3.fromRGB(220, 220, 235), {
		Size = UDim2.new(1, -16, 0, 470),
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		Font = FONT2,
		ZIndex = 23,
	})
end

-------- host settings
local function hostPanel()
	local R = MM.room
	if not R.room then
		openPanel("host", "HOST SETTINGS", "Make a PRIVATE ROOM or a public one from ONLINE ROOMS to get host controls.")
		return
	end
	local host = isHost()
	openPanel(
		"host",
		"ROOM " .. R.code,
		host and "You're the host. Changes apply straight away." or ("Host: " .. tostring(R.hostName) .. ". Only the host can change these.")
	)
	local sf = scroller(pBody)
	local order = 0
	local function line(name, h)
		order += 1
		local f = frame(sf, { BackgroundTransparency = 1, Size = UDim2.new(1, -16, 0, h or 44), LayoutOrder = order, ZIndex = 22 })
		label(f, name, 17, WHITE, { Size = UDim2.fromOffset(170, h or 44), TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 23 })
		local inner = frame(f, { BackgroundTransparency = 1, Position = UDim2.fromOffset(180, 0), Size = UDim2.new(1, -180, 1, 0), ZIndex = 22 })
		list(inner, 8, Enum.FillDirection.Horizontal, Enum.HorizontalAlignment.Left)
		return inner
	end
	local function opt(parent, text, on, w, onClick)
		return button(parent, text, on and "blue" or "plain", UDim2.fromOffset(w or 120, 38), { TextSize = 14, ZIndex = 23, AutoButtonColor = host }, function()
			if host then
				onClick()
			else
				toast("Only the host can change that")
			end
		end)
	end
	local m = line("MODE")
	for _, k in { "versus", "cage", "tag", "boss", "sandbox" } do
		opt(m, MODE_NAMES[k], R.mode == k, 112, function()
			ask("host", "mode", k)
		end)
	end
	local p = line("VISIBILITY")
	opt(p, "PUBLIC", R.pub, 120, function()
		ask("host", "pub", true)
	end)
	opt(p, "PRIVATE", not R.pub, 120, function()
		ask("host", "pub", false)
	end)
	label(p, "Code: " .. R.code, 18, GOLD, { Size = UDim2.fromOffset(200, 38), ZIndex = 23 })
	local b = line("BOTS")
	opt(b, "−", false, 50, function()
		ask("host", "bots", math.max(0, (R.bots or 3) - 1))
	end)
	label(b, tostring(R.bots or 3), 22, WHITE, { Size = UDim2.fromOffset(40, 38), ZIndex = 23 })
	opt(b, "+", false, 50, function()
		ask("host", "bots", math.min(7, (R.bots or 3) + 1))
	end)
	opt(b, "BOT LEVEL: " .. ({ "EASY", "NORMAL", "HARD", "BRUTAL" })[(R.cpu or 0) + 1], false, 200, function()
		ask("host", "cpu")
	end)
	local h = line("FIGHT")
	opt(h, "HEALTH " .. tostring(R.hp or 100), false, 150, function()
		ask("host", "hp")
	end)
	opt(h, (R.win or 0) > 0 and ("FIRST TO " .. R.win) or "ENDLESS", false, 150, function()
		ask("host", "win")
	end)
	opt(h, "CRATES ×" .. tostring(R.crate or 1), false, 130, function()
		ask("host", "crate")
	end)
	local s = line("ROUND")
	opt(s, "SKIP STAGE", false, 150, function()
		ask("host", "skip")
	end)
	opt(s, "WEAPONS…", false, 140, function()
		weaponsPanel()
	end)
	opt(s, "STAGES…", false, 140, function()
		stagesPanel()
	end)
end

renderPanel = function()
	if panelKind == "weapons" then
		weaponsPanel()
	elseif panelKind == "stages" then
		stagesPanel()
	elseif panelKind == "host" then
		hostPanel()
	end
end

---------------------------------------------------------------- main buttons
local function modeButton(mode)
	if isHost() then
		ask("host", "mode", mode, function(ok, res)
			if ok then
				ask("play")
			elseif type(res) == "string" then
				toast(res)
			end
		end)
	else
		ask("create", mode, "solo")
	end
end
soloBtn.Activated:Connect(function()
	if MM.room.room and MM.room.code == "SOLO" then
		ask("play")
	else
		ask("create", "versus", "solo")
	end
end)
quickBtn.Activated:Connect(function()
	ask("play")
end)
rankedBtn.Activated:Connect(function()
	ask("ranked")
end)
roomsBtn.Activated:Connect(roomsPanel)
privBtn.Activated:Connect(function()
	ask("create", "versus", "priv")
end)
codeBtn.Activated:Connect(codePanel)
codesBtn.Activated:Connect(codesPanel)
sandBtn.Activated:Connect(function()
	modeButton("sandbox")
end)
cageBtn.Activated:Connect(function()
	modeButton("cage")
end)
tagBtn.Activated:Connect(function()
	modeButton("tag")
end)
bossBtn.Activated:Connect(function()
	modeButton("boss")
end)
lockerBtn.Activated:Connect(function()
	MM.openTab("locker")
end)
shopBtn.Activated:Connect(function()
	MM.openTab("shop")
end)
seasonBtn.Activated:Connect(function()
	MM.openTab("season")
end)
robuxBtn.Activated:Connect(function()
	MM.openTab("robux")
end)
donateBtn.Activated:Connect(function()
	MM.openTab("donate")
end)
chalBtn.Activated:Connect(function()
	MM.openTab("daily")
end)
setBtn.Activated:Connect(function()
	MM.openTab("settings")
end)
ctrlBtn.Activated:Connect(controlsPanel)
wepBtn.Activated:Connect(weaponsPanel)
stageBtn.Activated:Connect(stagesPanel)
hostBtn.Activated:Connect(hostPanel)
leaveRoomBtn.Activated:Connect(function()
	ask("leaveRoom")
end)

---------------------------------------------------------------- PAUSE MENU (in a fight)
local pauseF = frame(gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.4, Visible = false, ZIndex = 15 })
local pauseCol = frame(
	pauseF,
	{ BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(360, 580), ZIndex = 15 }
)
list(pauseCol, 10)
label(pauseCol, "PAUSED", 54, WHITE, { Size = UDim2.fromOffset(360, 64), LayoutOrder = 0, ZIndex = 16 })
local pauseInfo = label(pauseCol, "", 15, GOLD, { Size = UDim2.fromOffset(360, 20), LayoutOrder = 1, ZIndex = 16 })
label(
	pauseCol,
	"(the fight keeps going online)",
	12,
	Color3.fromRGB(190, 190, 205),
	{ Size = UDim2.fromOffset(360, 16), LayoutOrder = 2, ZIndex = 16, Font = FONT2 }
)
local function pbtn(text, style, order, fn)
	return button(pauseCol, text, style, UDim2.fromOffset(320, 46), { LayoutOrder = order, ZIndex = 16 }, fn)
end
local function setPaused(on)
	MM.paused = on and MM.inFight
	pauseF.Visible = MM.paused
end
MM.setPaused = setPaused
pbtn("RESUME", "quick", 3, function()
	setPaused(false)
end)
local pSkip = pbtn("SKIP STAGE", "plain", 4, function()
	ask("host", "skip")
	setPaused(false)
end)
local pHost = pbtn("HOST SETTINGS", "blue", 5, function()
	hostPanel()
end)
pbtn("SETTINGS", "plain", 6, function()
	MM.openTab("settings")
end)
pbtn("CONTROLS", "plain", 7, function()
	controlsPanel()
end)
pbtn("INVITE FRIENDS · +20%", "blue", 10, function()
	if MM.invite then
		MM.invite()
	end
end)
pbtn("QUIT TO MENU", "red", 8, function()
	setPaused(false)
	ask("leave")
end)
local pLeave = pbtn("LEAVE ROOM", "red", 9, function()
	setPaused(false)
	ask("leaveRoom")
end)

local pauseBtn = button(
	gui,
	"❚❚",
	"plain",
	UDim2.fromOffset(44, 38),
	{ AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 52), TextSize = 16, Visible = false, ZIndex = 4 },
	function()
		setPaused(not MM.paused)
	end
)

---------------------------------------------------------------- MATCH WINNER SCREEN
local winF = frame(gui, { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.35, Visible = false, ZIndex = 30 })
local winTop = label(
	winF,
	"MATCH OVER",
	22,
	Color3.fromRGB(220, 220, 235),
	{ AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), Size = UDim2.new(1, 0, 0, 30), ZIndex = 31 }
)
local winName =
	label(winF, "", 84, WHITE, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.4), Size = UDim2.new(1, 0, 0, 100), ZIndex = 31 })
stroke(winName, Color3.new(0, 0, 0), 4).ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual
local winSub = label(
	winF,
	"WINS THE MATCH",
	30,
	GOLD,
	{ AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.49), Size = UDim2.new(1, 0, 0, 40), ZIndex = 31 }
)
local winBtns = frame(
	winF,
	{ BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.58), Size = UDim2.fromOffset(560, 56), ZIndex = 31 }
)
list(winBtns, 16, Enum.FillDirection.Horizontal)
local winT = 0
button(winBtns, "REMATCH", "quick", UDim2.fromOffset(250, 54), { TextSize = 22, ZIndex = 32 }, function()
	winF.Visible = false
	if not MM.inFight then
		ask("play")
	end
end)
button(winBtns, "MENU", "plain", UDim2.fromOffset(250, 54), { TextSize = 22, ZIndex = 32 }, function()
	winF.Visible = false
	if MM.inFight then
		ask("leave")
	end
end)
function MM.matchOver(name, colHex, isMe)
	winName.Text = isMe and "YOU" or name
	winName.TextColor3 = Core.hex(colHex or "#ffffff")
	winSub.Text = isMe and "WIN THE MATCH!" or "WINS THE MATCH"
	winTop.Text = "MATCH OVER · FIRST TO " .. tostring(MM.room.win or "")
	winF.Visible = true
	winT = 7
end

---------------------------------------------------------------- SANDBOX TOOLBAR
local sbx = frame(gui, {
	AnchorPoint = Vector2.new(0.5, 1),
	Position = UDim2.new(0.5, 0, 1, -12),
	Size = UDim2.fromOffset(980, 46),
	BackgroundColor3 = Color3.fromRGB(14, 14, 24),
	BackgroundTransparency = 0.2,
	Visible = false,
	ZIndex = 4,
})
corner(sbx, 10)
do
	local l = list(sbx, 6, Enum.FillDirection.Horizontal)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	local sc = Instance.new("UISizeConstraint")
	sc.MaxSize = Vector2.new(980, 46)
	sc.Parent = sbx
end
local sbxW = 1
local SBX_LIST = {}
for _, w in World.WEAPONS do
	table.insert(SBX_LIST, w)
end
local function sb(text, w, fn)
	return button(sbx, text, "plain", UDim2.fromOffset(w, 36), { TextSize = 12, ZIndex = 5 }, fn)
end
sb("RESPAWN DUMMIES", 140, function()
	ask("sbx", "respawn")
end)
sb("+ DUMMY", 76, function()
	ask("sbx", "add")
end)
sb("− DUMMY", 76, function()
	ask("sbx", "remove")
end)
local sbTime = sb("TIME 1×", 84, function()
	ask("sbx", "time")
end)
local sbGrav = sb("GRAVITY 1×", 100, function()
	ask("sbx", "grav")
end)
local sbWName
sb("◀", 30, function()
	sbxW = (sbxW - 2) % #SBX_LIST + 1
	sbWName.Text = string.upper(SBX_LIST[sbxW].name)
end)
sbWName = label(sbx, string.upper(SBX_LIST[1].name), 13, GOLD, { Size = UDim2.fromOffset(120, 36), ZIndex = 5, TextTruncate = Enum.TextTruncate.AtEnd })
sb("▶", 30, function()
	sbxW = sbxW % #SBX_LIST + 1
	sbWName.Text = string.upper(SBX_LIST[sbxW].name)
end)
sb("SPAWN", 64, function()
	ask("sbx", "give", SBX_LIST[sbxW].id)
end)
sb("DROP", 64, function()
	ask("sbx", "crate", SBX_LIST[sbxW].id)
end)
sb("NEXT STAGE", 96, function()
	ask("sbx", "stage")
end)

---------------------------------------------------------------- state from the server / main script
local function refresh()
	local R = MM.room
	main.Visible = not MM.inFight
	pauseBtn.Visible = MM.inFight
	if not MM.inFight then
		setPaused(false)
	end
	onlineL.Text = "● " .. tostring(R.online or 0) .. " ONLINE NOW"
	roomBadge.Visible = R.room == true
	if R.room then
		roomCodeL.Text = R.code == "SOLO" and "SOLO MATCH" or ("ROOM " .. R.code)
		roomInfoL.Text = (R.pub and "PUBLIC" or "PRIVATE")
			.. " · "
			.. (MODE_NAMES[R.mode] or "VERSUS")
			.. " · HOST "
			.. string.upper(tostring(R.hostName or ""))
		quickBtn.Text = "JUMP IN"
	else
		quickBtn.Text = "QUICK JOIN"
	end
	pSkip.Visible = isHost()
	pHost.Visible = R.room == true
	pLeave.Visible = R.room == true
	pauseInfo.Text = R.room and ((R.code == "SOLO" and "SOLO MATCH" or ("ROOM " .. R.code)) .. " · " .. (MODE_NAMES[R.mode] or "")) or "PUBLIC ARENA"
	sbx.Visible = MM.inFight and MM.mode == "sandbox"
	sbTime.Text = "TIME " .. tostring(R.ts or 1) .. "×"
	sbGrav.Text = "GRAVITY " .. tostring(R.grav or 1) .. "×"
	restyle(sbTime, (R.ts or 1) ~= 1 and "gold" or "plain")
	restyle(sbGrav, (R.grav or 1) ~= 1 and "gold" or "plain")
	if shade.Visible and (panelKind == "weapons" or panelKind == "stages" or panelKind == "host") then
		renderPanel()
	end
end
MM.refresh = refresh

function MM.setRoom(st)
	MM.room = st
	refresh()
end

function MM.setInFight(on)
	if on ~= MM.inFight then
		MM.inFight = on
		refresh()
	end
end

function MM.setMode(mode)
	if mode ~= MM.mode then
		MM.mode = mode
		refresh()
	end
end

function MM.setChallengeDot(on)
	chalDot.Visible = on
end

-- true while the menu covers the screen (inputs go to buttons, not the fighter)
function MM.blocking()
	return not MM.inFight or MM.paused or shade.Visible or winF.Visible
end

-- Big screens: the 1320 x 800 design scaled to fit. Phones (where that would make the text tiny):
-- a compact 560-tall layout (small logo, no subtitle, bar near the bottom), drawn much larger,
-- with the side boards pushed out to the screen edges.
local lastVp = nil
layoutFor = function(vp)
	if lastVp == vp then
		return
	end
	lastVp = vp
	local big = math.min(vp.X / 1320, vp.Y / 800)
	local phone = big < 0.72
	local sc, Wd, Hd
	if phone then
		sc = math.min(vp.Y / 560, vp.X / 1090)
		Wd, Hd = vp.X / sc, 560
	else
		sc = math.clamp(big, 0.4, 1.4)
		Wd, Hd = 1320, 800
	end
	colScale.Scale = sc
	stageF.Size = UDim2.fromOffset(Wd, Hd)
	col.Position = UDim2.new(0.5, 0, 0, phone and 4 or 40)
	logoBox.Size = UDim2.fromOffset(560, phone and 100 or 190)
	logoScale.Scale = phone and 100 / 190 or 1
	subL.Visible = not phone
	bar.Position = UDim2.new(0.5, 0, 1, phone and -30 or -BAR_UP)
	barScale.Scale = math.min(1, (Wd - 20) / 1402)
	-- side boards: two per side, stacked from the top
	local edge = phone and 10 or 18
	for _, P in sidePanels do
		P.f.Position = UDim2.fromOffset(P.right and (Wd - edge - 258) or edge, phone and (P.y - 140) or P.y)
	end
end

function MM.update(dt)
	local vp = workspace.CurrentCamera and workspace.CurrentCamera.ViewportSize or Vector2.new(1280, 720)
	layoutFor(vp)
	if main.Visible then
		refreshBoards()
	end
	local t = os.clock()
	l1.Rotation = -3 + math.sin(t * 1.3) * 0.6
	l2.Rotation = -3 + math.sin(t * 1.3 + 0.8) * 0.6
	if winF.Visible then
		winT -= dt
		if winT <= 0 then
			winF.Visible = false
		end
	end
end

UIS.InputBegan:Connect(function(io, gp)
	if gp then
		return
	end
	if io.KeyCode == Enum.KeyCode.P or io.KeyCode == Enum.KeyCode.ButtonStart then
		if shade.Visible then
			closePanel()
		elseif MM.inFight then
			setPaused(not MM.paused)
		end
	elseif io.KeyCode == Enum.KeyCode.Return and not MM.inFight and not shade.Visible then
		soloBtn:SetAttribute("_", 1)
		if MM.room.room then
			ask("play")
		else
			ask("create", "versus", "solo")
		end
	end
end)

---------------------------------------------------------------- friends: invite prompt and the friend bonus
local SocialService = game:GetService("SocialService")
local function invite()
	task.spawn(function()
		local ok, can = pcall(function()
			return SocialService:CanSendGameInviteAsync(LP)
		end)
		if ok and can then
			pcall(function()
				SocialService:PromptGameInvite(LP)
			end)
		else
			toast("Invites aren't available on this account right now")
		end
	end)
end
MM.invite = invite
inviteBtn.Activated:Connect(invite)
local function friendBadge()
	local n = LP:GetAttribute("RRFriends") or 0
	inviteBtn.Text = n > 0 and "FRIENDS +20% ✓" or "INVITE +20%"
	restyle(inviteBtn, n > 0 and "quick" or "blue")
end
LP:GetAttributeChangedSignal("RRFriends"):Connect(function()
	local had = inviteBtn.Text:find("✓") ~= nil
	friendBadge()
	if not had and (LP:GetAttribute("RRFriends") or 0) > 0 then
		toast("A FRIEND IS HERE · +20% COINS FROM FIGHTS")
	end
end)
friendBadge()

---------------------------------------------------------------- straight into the action
-- once the loading screen closes, a new player is dropped into the live fight (no menus first);
-- the menu is one tap away on the pause button or P
local autoJoined = false
local function autoJoin()
	if autoJoined or not LP:GetAttribute("RRLoaded") then
		return
	end
	autoJoined = true
	if MM.inFight or shade.Visible then
		return
	end
	task.delay(0.3, function()
		if not MM.inFight then
			ask("play")
			toast("FIGHT! · PRESS P OR ☰ FOR THE MENU")
		end
	end)
end
LP:GetAttributeChangedSignal("RRLoaded"):Connect(autoJoin)
autoJoin()

refresh()
return MM

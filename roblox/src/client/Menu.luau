--!nocheck
-- Shop / locker with a live try-on preview, Robux store, daily rewards and challenges, settings and controls.
local RS = game:GetService("ReplicatedStorage")
local UIS = game:GetService("UserInputService")
local Cos = require(RS.Shared.Data.Cosmetics)
local Products = require(RS.Shared.Products)
local Ranks = require(RS.Shared.Data.Ranks)
local Core = require(RS.Shared.Sim.Core)
local Player = require(RS.Shared.Sim.Player)
local Fighters = require(script.Parent.Fighters)
local Hud = require(script.Parent.Hud)
local Gfx = require(script.Parent.Gfx)

local Menu = {}
Menu.open = false
Menu.profile = nil
Menu.request = function(...) end -- set by Main
Menu.ask = function(...)
	return false
end -- set by Main: waits for the server's answer
Menu.onSetting = function(_, _) end

local label, corner = Hud.label, Hud.corner
local FONT = Enum.Font.FredokaOne
local GOLD = Color3.fromRGB(255, 210, 58)

local root = Instance.new("Frame")
root.Name = "Menu"
root.AnchorPoint = Vector2.new(0.5, 0.5)
root.Position = UDim2.fromScale(0.5, 0.53)
root.Size = UDim2.new(0.86, 0, 0.78, 0)
root.BackgroundColor3 = Color3.fromRGB(16, 15, 26)
root.BackgroundTransparency = 0.04
root.Visible = false
root.ZIndex = 10
corner(root, 14)
local rs = Instance.new("UIStroke")
rs.Color = Color3.fromRGB(80, 80, 120)
rs.Thickness = 2
rs.Parent = root
local sizeC = Instance.new("UISizeConstraint")
sizeC.MaxSize = Vector2.new(1100, 640)
sizeC.Parent = root
local menuGui = Instance.new("ScreenGui")
menuGui.Name = "RagdollRumbleShop"
menuGui.ResetOnSpawn = false
menuGui.IgnoreGuiInset = true
menuGui.DisplayOrder = 20
menuGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
menuGui.Parent = Hud.gui.Parent
root.Parent = menuGui

local function button(parent, text, col, props)
	local b = Instance.new("TextButton")
	b.Text = text
	b.Font = FONT
	b.TextSize = 15
	b.TextColor3 = Color3.new(1, 1, 1)
	b.BackgroundColor3 = col or Color3.fromRGB(60, 60, 90)
	b.AutoButtonColor = true
	corner(b, 8)
	for k, v in props or {} do
		b[k] = v
	end
	b.Parent = parent
	return b
end

local title = label(root, "SHOP", 26, nil, { Position = UDim2.fromOffset(18, 8), Size = UDim2.fromOffset(300, 34), TextXAlignment = Enum.TextXAlignment.Left })
local coinsL = label(
	root,
	"",
	22,
	GOLD,
	{ AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -60, 0, 10), Size = UDim2.fromOffset(200, 30), TextXAlignment = Enum.TextXAlignment.Right }
)
local close = button(
	root,
	"✕",
	Color3.fromRGB(200, 60, 70),
	{ AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 10), Size = UDim2.fromOffset(36, 32), TextSize = 18 }
)
close.Activated:Connect(function()
	Menu.hide()
end)

-- tabs
local tabs = Instance.new("Frame")
tabs.BackgroundTransparency = 1
tabs.Position = UDim2.fromOffset(14, 48)
tabs.Size = UDim2.new(1, -28, 0, 34)
tabs.Parent = root
local tll = Instance.new("UIListLayout")
tll.FillDirection = Enum.FillDirection.Horizontal
tll.Padding = UDim.new(0, 6)
tll.SortOrder = Enum.SortOrder.LayoutOrder
tll.Parent = tabs

local body = Instance.new("Frame")
body.BackgroundTransparency = 1
body.Position = UDim2.fromOffset(14, 90)
body.Size = UDim2.new(1, -28, 1, -104)
body.Parent = root

-- icons from the UI pack (ReplicatedStorage asset IDs)
local ICON = {
	shop = "rbxassetid://114314990844114",
	locker = "rbxassetid://120626253576363",
	season = "rbxassetid://89551707958993",
	daily = "rbxassetid://78666886648909",
	robux = "rbxassetid://132039502513294",
	board = "rbxassetid://72712419474456",
	settings = "rbxassetid://80078869653371",
	lock = "rbxassetid://112484290706454",
	check = "rbxassetid://79375303783769",
}
local function icon(parent, id, size, props)
	local im = Instance.new("ImageLabel")
	im.BackgroundTransparency = 1
	im.Image = id
	im.ScaleType = Enum.ScaleType.Fit
	im.Size = UDim2.fromOffset(size, size)
	for k, v in props or {} do
		im[k] = v
	end
	im.Parent = parent
	return im
end
Menu.icon = icon
Menu.ICON = ICON

local TABS = {
	{ "shop", "ITEM SHOP" },
	{ "locker", "LOCKER" },
	{ "season", "SEASON" },
	{ "daily", "CHALLENGES" },
	{ "robux", "ROBUX" },
	{ "board", "LEADERBOARD" },
	{ "settings", "SETTINGS" },
}
local tabBtns = {}
local current = "shop"
local render

local function majorOf(tab)
	return Cos.LIST[tab] and "locker" or tab
end

for i, t in TABS do
	local b = button(tabs, "", Color3.fromRGB(40, 40, 62), { Size = UDim2.new(1 / #TABS, -6, 0, 34), LayoutOrder = i, TextSize = 13 })
	icon(b, ICON[t[1]], 24, { Position = UDim2.fromOffset(6, 5) })
	label(
		b,
		t[2],
		14,
		nil,
		{ Position = UDim2.fromOffset(32, 0), Size = UDim2.new(1, -36, 1, 0), TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left, Font = FONT }
	)
	local mx = Instance.new("UITextSizeConstraint")
	mx.MaxTextSize = 15
	mx.Parent = b:FindFirstChildWhichIsA("TextLabel")
	tabBtns[t[1]] = b
	b.Activated:Connect(function()
		if t[1] == "locker" then
			if not Cos.LIST[current] then
				current = "hat"
			end
		else
			current = t[1]
		end
		render()
	end)
end

---------------------------------------------------------------- try-on preview
local vpf = Instance.new("ViewportFrame")
vpf.BackgroundColor3 = Color3.fromRGB(34, 32, 52)
vpf.Size = UDim2.new(0.3, 0, 1, -40)
vpf.Ambient = Color3.fromRGB(200, 200, 210)
vpf.LightColor = Color3.new(1, 1, 1)
vpf.LightDirection = Vector3.new(-0.3, -1, -1)
corner(vpf, 10)
local wm = Instance.new("WorldModel")
wm.Parent = vpf
local vcam = Instance.new("Camera")
vcam.FieldOfView = 20
vcam.Parent = vpf
vpf.CurrentCamera = vcam
local previewName = label(nil, "", 16, nil, { Size = UDim2.new(0.3, 0, 0, 34), Position = UDim2.new(0, 0, 1, -34), TextWrapped = true })

local pv = { look = nil, fighter = nil, sim = nil, tryKind = nil, tryIdx = nil, t = 0, finT = 0 }
local function eqLook()
	local P = Menu.profile
	local eq = P and P.eq or {}
	local pi = Cos.find("paint", eq.paint or "") or 1
	return {
		paint = pi,
		colorHex = Cos.PAINTS[pi].c,
		hat = Cos.find("hat", eq.hat or "") or 0,
		top = Cos.find("top", eq.top or "") or 1,
		shoe = Cos.find("shoe", eq.shoe or "") or 1,
		trail = Cos.find("trail", eq.trail or "") or 1,
		fin = Cos.find("fin", eq.fin or "") or 1,
	}
end
local function refreshPreview()
	local lk = eqLook()
	if pv.tryKind and pv.tryIdx and pv.tryKind ~= "trail" and pv.tryKind ~= "fin" then
		lk[pv.tryKind] = pv.tryIdx
		if pv.tryKind == "paint" then
			lk.colorHex = Cos.PAINTS[pv.tryIdx].c
		end
	end
	if not pv.fighter then
		pv.fighter = Fighters.new(wm, lk)
		pv.sim = Player.new(1, { colorHex = lk.colorHex })
		pv.sim.noBody = true
		pv.sim:reset(0, 0, 1)
	else
		pv.fighter:setLook(lk)
	end
	pv.sim.colorHex = lk.colorHex
end

local function drawPreview(dt)
	if not (Menu.open and vpf.Parent and pv.fighter) then
		return
	end
	pv.t += dt
	local p = pv.sim
	-- stroll back and forth on the spot so outfits and shoes show off
	local walk = math.sin(pv.t * 0.6) > -0.3
	p.vx = walk and 260 or 0
	p.grounded = true
	p.face = 1
	p.inp = {}
	local saveT = Core.G.t
	Core.G.t = pv.t
	p:computePose(dt)
	Core.G.t = saveT
	Fighters.flush()
	pv.fighter:draw(p.joints, { face = 1, t = pv.t, z = 0, vx = p.vx, grounded = true })
	Fighters.flushTo(wm)
	vcam.CFrame = CFrame.lookAt(Vector3.new(math.sin(-0.35) * 26, -40 * Gfx.S + 0.4, math.cos(0.35) * 26), Vector3.new(0, -42 * Gfx.S, 0))
end

---------------------------------------------------------------- item grid
local function clearBody()
	vpf.Parent = nil
	previewName.Parent = nil
	for _, c in body:GetChildren() do
		c:Destroy()
	end
end

local function itemLocked(kind, it)
	for _, r in Cos.LEVEL_REWARDS do
		if r.kind == kind and r.n == it.n then
			return r.lv
		end
	end
	return nil
end

local function subTabs()
	local row = Instance.new("Frame")
	row.BackgroundTransparency = 1
	row.Size = UDim2.new(1, 0, 0, 30)
	row.Parent = body
	local l = Instance.new("UIListLayout")
	l.FillDirection = Enum.FillDirection.Horizontal
	l.Padding = UDim.new(0, 6)
	l.Parent = row
	for _, kind in Cos.KINDS do
		local on = kind == current
		local b = button(row, Cos.TITLES[kind], on and GOLD or Color3.fromRGB(34, 34, 54), { Size = UDim2.fromOffset(112, 28), TextSize = 14 })
		if on then
			b.TextColor3 = Color3.fromRGB(30, 20, 10)
		end
		b.Activated:Connect(function()
			current = kind
			render()
		end)
	end
	local inner = Instance.new("Frame")
	inner.BackgroundTransparency = 1
	inner.Position = UDim2.fromOffset(0, 38)
	inner.Size = UDim2.new(1, 0, 1, -38)
	inner.Parent = body
	return inner
end

local function shopGrid(kind)
	local body = subTabs()
	vpf.Parent = body
	previewName.Parent = body
	local P = Menu.profile
	local list = Cos.LIST[kind]
	local sc = Instance.new("ScrollingFrame")
	sc.BackgroundTransparency = 1
	sc.Position = UDim2.new(0.31, 0, 0, 0)
	sc.Size = UDim2.new(0.69, 0, 1, 0)
	sc.ScrollBarThickness = 8
	sc.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sc.CanvasSize = UDim2.new()
	sc.Parent = body
	local g = Instance.new("UIGridLayout")
	g.CellSize = UDim2.fromOffset(128, 92)
	g.CellPadding = UDim2.fromOffset(8, 8)
	g.SortOrder = Enum.SortOrder.LayoutOrder
	g.Parent = sc
	local eqName = P and P.eq[kind] or ""
	if kind == "hat" then
		local b = button(sc, "NO HAT", eqName == "" and Color3.fromRGB(50, 80, 50) or Color3.fromRGB(32, 32, 50), { LayoutOrder = 0 })
		b.MouseEnter:Connect(function()
			pv.tryKind, pv.tryIdx = "hat", 0
			refreshPreview()
		end)
		b.Activated:Connect(function()
			Menu.request("equip", "hat", "")
		end)
	end
	for i, it in list do
		local owned = P and P.owned[kind] and (P.owned[kind][i] or P.owned[kind][tostring(i)])
		local equipped = it.n == eqName or (eqName == "" and i == 1 and kind ~= "hat")
		local lockLv = itemLocked(kind, it)
		local b = Instance.new("TextButton")
		b.Text = ""
		b.AutoButtonColor = true
		b.LayoutOrder = i
		b.BackgroundColor3 = equipped and Color3.fromRGB(50, 80, 50) or Color3.fromRGB(32, 32, 50)
		corner(b, 10)
		local st = Instance.new("UIStroke")
		st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		st.Thickness = equipped and 3 or 1
		st.Color = it.vip and GOLD or (equipped and Color3.fromRGB(120, 255, 120) or Color3.fromRGB(70, 70, 100))
		st.Parent = b
		-- swatch / icon
		local sw = Instance.new("Frame")
		sw.AnchorPoint = Vector2.new(0.5, 0)
		sw.Position = UDim2.new(0.5, 0, 0, 8)
		sw.Size = UDim2.fromOffset(40, 34)
		sw.BorderSizePixel = 0
		corner(sw, 8)
		local c = it.c or it.col or "#6a6a80"
		sw.BackgroundColor3 = Core.hex(c)
		if it.anim then
			local gr = Instance.new("UIGradient")
			gr.Color = ColorSequence.new({
				ColorSequenceKeypoint.new(0, Core.hex(c)),
				ColorSequenceKeypoint.new(0.5, Color3.new(1, 1, 1)),
				ColorSequenceKeypoint.new(1, Core.hex(it.glow or c)),
			})
			gr.Rotation = 45
			gr.Parent = sw
		end
		if kind == "fin" or kind == "trail" or kind == "hat" or kind == "shoe" then
			local icon = ({ fin = "💥", trail = "✨", hat = "🎩", shoe = "👟" })[kind]
			label(sw, i == 1 and kind ~= "hat" and "—" or icon, 20, nil, { Size = UDim2.fromScale(1, 1), TextStrokeTransparency = 1 })
		end
		sw.Parent = b
		label(b, it.n, 13, nil, { Position = UDim2.fromOffset(4, 46), Size = UDim2.new(1, -8, 0, 18), TextTruncate = Enum.TextTruncate.AtEnd })
		local status
		if equipped then
			status = "EQUIPPED"
		elseif owned then
			status = "OWNED"
		elseif it.vip then
			status = "★ VIP"
		elseif it.season then
			status = "SEASON"
		elseif lockLv then
			status = "🔒 LV " .. lockLv
		elseif (it.p or 0) == 0 then
			status = "FREE"
		else
			status = "🪙 " .. it.p
		end
		label(
			b,
			status,
			12,
			(owned or equipped) and Color3.fromRGB(150, 255, 150) or GOLD,
			{ Position = UDim2.fromOffset(4, 66), Size = UDim2.new(1, -8, 0, 18) }
		)
		b.MouseEnter:Connect(function()
			pv.tryKind, pv.tryIdx = kind, i
			previewName.Text = it.n
			refreshPreview()
		end)
		b.Activated:Connect(function()
			pv.tryKind, pv.tryIdx = kind, i
			previewName.Text = it.n
			refreshPreview()
			if equipped then
				return
			end
			if owned or (it.p or 0) == 0 and not it.vip and not it.season and not lockLv then
				Menu.request(owned and "equip" or "buy", kind, it.n)
			elseif it.vip then
				Menu.request("buyRobux", "VIP")
			elseif it.season then
				Hud.toast(it.n .. " is a Season Pass reward", Color3.fromRGB(255, 120, 120))
			elseif lockLv then
				Hud.toast("Reach level " .. lockLv .. " to unlock " .. it.n, Color3.fromRGB(150, 200, 255))
			else
				Menu.request("buy", kind, it.n)
			end
		end)
		b.Parent = sc
	end
	previewName.Text = Cos.TITLES[kind]
	pv.tryKind, pv.tryIdx = nil, nil
	refreshPreview()
end

---------------------------------------------------------------- Robux store
local function robuxTab()
	local P = Menu.profile
	local sc = Instance.new("ScrollingFrame")
	sc.BackgroundTransparency = 1
	sc.Size = UDim2.fromScale(1, 1)
	sc.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sc.CanvasSize = UDim2.new()
	sc.ScrollBarThickness = 8
	sc.Parent = body
	local g = Instance.new("UIGridLayout")
	g.CellSize = UDim2.fromOffset(240, 150)
	g.CellPadding = UDim2.fromOffset(10, 10)
	g.SortOrder = Enum.SortOrder.LayoutOrder
	g.Parent = sc
	local any = false
	local function card(order, name, desc, robux, owned, col, onBuy)
		any = true
		local f = Instance.new("Frame")
		f.LayoutOrder = order
		f.BackgroundColor3 = Color3.fromRGB(30, 30, 48)
		corner(f, 12)
		local st = Instance.new("UIStroke")
		st.Color = col
		st.Thickness = 2
		st.Parent = f
		label(f, name, 20, col, { Position = UDim2.fromOffset(10, 6), Size = UDim2.new(1, -20, 0, 26), TextXAlignment = Enum.TextXAlignment.Left })
		label(f, desc, 13, Color3.fromRGB(210, 210, 225), {
			Position = UDim2.fromOffset(10, 34),
			Size = UDim2.new(1, -20, 0, 66),
			TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Top,
			Font = Enum.Font.GothamMedium,
			TextStrokeTransparency = 1,
		})
		local b = button(
			f,
			owned and "OWNED ✓" or ("  " .. robux .. " Robux"),
			owned and Color3.fromRGB(60, 120, 60) or Color3.fromRGB(40, 190, 110),
			{ Position = UDim2.new(0, 10, 1, -42), Size = UDim2.new(1, -20, 0, 34), TextSize = 17 }
		)
		if not owned then
			b.Activated:Connect(onBuy)
		end
		f.Parent = sc
	end
	local passes = P and P.passes or {}
	for i, key in { "SEASON", "VIP", "FINISHERS", "COLOURS" } do
		local pr = Products[key]
		if pr.id ~= 0 then
			card(
				i,
				(key == "VIP" and "★ " or "") .. pr.name,
				pr.desc,
				pr.robux,
				passes[key] == true,
				key == "VIP" and GOLD or Color3.fromRGB(140, 200, 255),
				function()
					Menu.request("buyRobux", key)
				end
			)
		end
	end
	for i, pr in Products.COINS do
		if pr.id ~= 0 then
			card(
				10 + i,
				"🪙 " .. pr.coins .. " coins",
				pr.name .. ". Spend coins on hats, outfits, colours, trails and finishers." .. ((passes.VIP and "") or ""),
				pr.robux,
				false,
				GOLD,
				function()
					Menu.request("buyRobux", "COINS", i)
				end
			)
		end
	end
	for i, pr in Products.DONATE do
		if pr.id ~= 0 then
			card(
				30 + i,
				"♥ Donate " .. pr.robux,
				"Say thanks and climb the TOP DONORS board. You get a big thank-you, nothing else, and it really helps!",
				pr.robux,
				false,
				Color3.fromRGB(255, 120, 170),
				function()
					Menu.request("buyRobux", "DONATE", i)
				end
			)
		end
	end
	if not any then
		label(
			sc,
			"The Robux store opens soon!\n\nKeep playing to earn coins: kills, wins, daily rewards and challenges all pay out.",
			18,
			nil,
			{ Size = UDim2.new(1, 0, 0, 160), TextWrapped = true }
		)
	end
end

---------------------------------------------------------------- daily rewards, challenges, level rewards
local function dailyTab()
	local P = Menu.profile
	if not P then
		return
	end
	local sc = Instance.new("ScrollingFrame")
	sc.BackgroundTransparency = 1
	sc.Size = UDim2.fromScale(1, 1)
	sc.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sc.CanvasSize = UDim2.new()
	sc.ScrollBarThickness = 8
	sc.Parent = body
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, 8)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = sc
	local order = 0
	local function o()
		order += 1
		return order
	end
	-- streak row
	label(
		sc,
		"🔥 DAILY STREAK: DAY " .. (P.streak or 1),
		20,
		Color3.fromRGB(255, 160, 90),
		{ Size = UDim2.new(1, 0, 0, 26), LayoutOrder = o(), TextXAlignment = Enum.TextXAlignment.Left }
	)
	local row = Instance.new("Frame")
	row.BackgroundTransparency = 1
	row.Size = UDim2.new(1, 0, 0, 70)
	row.LayoutOrder = o()
	row.Parent = sc
	local rl = Instance.new("UIListLayout")
	rl.FillDirection = Enum.FillDirection.Horizontal
	rl.Padding = UDim.new(0, 6)
	rl.Parent = row
	local day = math.min(P.streak or 1, #Cos.STREAK)
	for i, amt in Cos.STREAK do
		local f = Instance.new("Frame")
		f.Size = UDim2.fromOffset(84, 66)
		f.BackgroundColor3 = i < day and Color3.fromRGB(50, 80, 50) or (i == day and Color3.fromRGB(110, 70, 30) or Color3.fromRGB(32, 32, 50))
		corner(f, 8)
		label(f, "DAY " .. i, 13, nil, { Size = UDim2.new(1, 0, 0, 22) })
		label(f, "🪙 " .. amt, 16, GOLD, { Position = UDim2.fromOffset(0, 24), Size = UDim2.new(1, 0, 0, 24) })
		f.Parent = row
	end
	local claim = button(
		sc,
		P.claimedToday and "Come back tomorrow for day " .. math.min((P.streak or 1) + 1, 7) or "CLAIM TODAY'S COINS",
		P.claimedToday and Color3.fromRGB(60, 60, 80) or Color3.fromRGB(255, 140, 40),
		{ Size = UDim2.fromOffset(340, 38), LayoutOrder = o(), TextSize = 17 }
	)
	if not P.claimedToday then
		claim.Activated:Connect(function()
			Menu.request("claimDaily")
		end)
	end
	-- challenges
	local function chList(titleText, box, key)
		label(sc, titleText, 20, nil, { Size = UDim2.new(1, 0, 0, 26), LayoutOrder = o(), TextXAlignment = Enum.TextXAlignment.Left })
		for i, c in box and box.list or {} do
			local f = Instance.new("Frame")
			f.Size = UDim2.new(1, -12, 0, 44)
			f.BackgroundColor3 = Color3.fromRGB(30, 30, 48)
			f.LayoutOrder = o()
			corner(f, 8)
			label(
				f,
				c.t,
				15,
				nil,
				{ Position = UDim2.fromOffset(10, 2), Size = UDim2.new(0.6, 0, 0, 22), TextXAlignment = Enum.TextXAlignment.Left, Font = Enum.Font.GothamBold }
			)
			local bar = Instance.new("Frame")
			bar.Position = UDim2.fromOffset(10, 28)
			bar.Size = UDim2.new(0.55, 0, 0, 8)
			bar.BackgroundColor3 = Color3.fromRGB(20, 20, 30)
			bar.BorderSizePixel = 0
			corner(bar, 4)
			bar.Parent = f
			local fill = Instance.new("Frame")
			fill.Size = UDim2.fromScale(math.clamp(c.p / c.n, 0, 1), 1)
			fill.BackgroundColor3 = Color3.fromRGB(120, 220, 120)
			fill.BorderSizePixel = 0
			corner(fill, 4)
			fill.Parent = bar
			label(
				f,
				math.min(c.p, c.n) .. " / " .. c.n,
				13,
				nil,
				{ Position = UDim2.new(0.57, 0, 0, 20), Size = UDim2.fromOffset(80, 20), TextXAlignment = Enum.TextXAlignment.Left }
			)
			local done = c.p >= c.n
			local b = button(
				f,
				c.claimed and "CLAIMED" or ("🪙 " .. c.c),
				c.claimed and Color3.fromRGB(50, 70, 50) or (done and Color3.fromRGB(40, 190, 110) or Color3.fromRGB(60, 60, 80)),
				{ AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -8, 0.5, 0), Size = UDim2.fromOffset(110, 32) }
			)
			if done and not c.claimed then
				b.Activated:Connect(function()
					Menu.request("claimCh", key, i)
				end)
			end
			f.Parent = sc
		end
	end
	chList("📅 TODAY'S CHALLENGES", P.ch and P.ch.d, "d")
	chList("🏆 THIS WEEK", P.ch and P.ch.w, "w")
	-- level road
	label(
		sc,
		"⭐ LEVEL REWARDS (you are level " .. P.level .. ")",
		20,
		nil,
		{ Size = UDim2.new(1, 0, 0, 26), LayoutOrder = o(), TextXAlignment = Enum.TextXAlignment.Left }
	)
	for _, r in Cos.LEVEL_REWARDS do
		local got = P.level >= r.lv
		label(
			sc,
			(got and "✅ " or "🔒 ") .. "Level " .. r.lv .. ": " .. r.n .. " (" .. string.lower(Cos.TITLES[r.kind]) .. ")",
			15,
			got and Color3.fromRGB(150, 255, 150) or Color3.fromRGB(200, 200, 215),
			{ Size = UDim2.new(1, 0, 0, 22), LayoutOrder = o(), TextXAlignment = Enum.TextXAlignment.Left, Font = Enum.Font.GothamBold }
		)
	end
	-- stats
	local s = P.stats or {}
	label(
		sc,
		string.format(
			"📊 Wins %d · Kills %d · Deaths %d · Rounds %d · Best streak %d",
			s.wins or 0,
			s.kills or 0,
			s.deaths or 0,
			s.rounds or 0,
			s.best or 0
		),
		15,
		Color3.fromRGB(190, 190, 210),
		{ Size = UDim2.new(1, 0, 0, 30), LayoutOrder = o(), TextXAlignment = Enum.TextXAlignment.Left }
	)
end

---------------------------------------------------------------- shared helpers for the new tabs
-- rarity by price, like a battle-royale item shop
local RARITY = {
	{ 0, "COMMON", Color3.fromRGB(120, 128, 140), Color3.fromRGB(60, 64, 74) },
	{ 200, "UNCOMMON", Color3.fromRGB(90, 200, 70), Color3.fromRGB(30, 90, 30) },
	{ 350, "RARE", Color3.fromRGB(60, 150, 255), Color3.fromRGB(20, 50, 130) },
	{ 550, "EPIC", Color3.fromRGB(190, 90, 255), Color3.fromRGB(70, 25, 120) },
	{ 800, "LEGENDARY", Color3.fromRGB(255, 170, 40), Color3.fromRGB(140, 60, 10) },
}
local SEASON_R = { "SEASON", Color3.fromRGB(255, 50, 70), Color3.fromRGB(70, 5, 15) }
local function rarity(it)
	if it.season then
		return SEASON_R[1], SEASON_R[2], SEASON_R[3]
	end
	local r = RARITY[1]
	for _, x in RARITY do
		if (it.was or it.p or 0) >= x[1] then
			r = x
		end
	end
	return r[2], r[3], r[4]
end
local function gradBg(parent, top, bot)
	-- the gradient lives on its own frame so it never tints text (that made the old letters see-through)
	local f = Instance.new("Frame")
	f.Size = UDim2.fromScale(1, 1)
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.ZIndex = parent.ZIndex
	corner(f, 10)
	local g = Instance.new("UIGradient")
	g.Rotation = 90
	g.Color = ColorSequence.new(top, bot)
	g.Parent = f
	f.Parent = parent
	return f
end
local function scroller(parent, props)
	local sc = Instance.new("ScrollingFrame")
	sc.BackgroundTransparency = 1
	sc.Size = UDim2.fromScale(1, 1)
	sc.AutomaticCanvasSize = Enum.AutomaticSize.Y
	sc.CanvasSize = UDim2.new()
	sc.ScrollBarThickness = 8
	sc.BorderSizePixel = 0
	for k, v in props or {} do
		sc[k] = v
	end
	sc.Parent = parent
	return sc
end
local KIND_NAME = { hat = "HAT", top = "OUTFIT", shoe = "SHOES", paint = "COLOUR", trail = "TRAIL", fin = "FINISHER" }
local function ownedBy(P, kind, name)
	local i = Cos.find(kind, name)
	return P and i and P.owned[kind] and (P.owned[kind][i] or P.owned[kind][tostring(i)]) or false
end
-- a small picture of any cosmetic: a colour swatch for colours, a 3D try-on for the rest
local function itemArt(parent, kind, name)
	local _, it = Cos.find(kind, name)
	if not it then
		return
	end
	local sw = Instance.new("Frame")
	sw.AnchorPoint = Vector2.new(0.5, 0.5)
	sw.Position = UDim2.fromScale(0.5, 0.42)
	sw.Size = UDim2.fromScale(0.5, 0.5)
	sw.BackgroundColor3 = Core.hex((it.c and it.c ~= "body" and it.c ~= "rainbow") and it.c or it.col or "#e0e0e8")
	sw.ZIndex = parent.ZIndex + 1
	corner(sw, 12)
	local ar = Instance.new("UIAspectRatioConstraint")
	ar.Parent = sw
	local st = Instance.new("UIStroke")
	st.Thickness = 3
	st.Color = Color3.new(1, 1, 1)
	st.Transparency = 0.3
	st.Parent = sw
	if it.anim or it.glow then
		local g = Instance.new("UIGradient")
		local c = sw.BackgroundColor3
		g.Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, c),
			ColorSequenceKeypoint.new(0.5, Color3.new(1, 1, 1)),
			ColorSequenceKeypoint.new(1, typeof(it.glow) == "string" and Core.hex(it.glow) or c),
		})
		g.Rotation = 45
		g.Parent = sw
	end
	if kind ~= "paint" then
		local mark = ({ hat = "🎩", top = "👕", shoe = "👟", trail = "✨", fin = "💥" })[kind]
		label(sw, mark, 30, nil, { Size = UDim2.fromScale(1, 1), TextScaled = true, TextStrokeTransparency = 1, ZIndex = sw.ZIndex + 1 })
	end
	sw.Parent = parent
	return sw
end

---------------------------------------------------------------- ITEM SHOP (rotates daily)
local function itemShopTab()
	local P = Menu.profile
	vpf.Parent = body
	previewName.Parent = body
	previewName.Text = "TRY IT ON"
	pv.tryKind, pv.tryIdx = nil, nil
	refreshPreview()
	local sc = scroller(body, { Position = UDim2.new(0.31, 0, 0, 0), Size = UDim2.new(0.69, 0, 1, 0) })
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, 8)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = sc
	if not P or not P.shop then
		label(sc, "Loading the shop...", 18, nil, { Size = UDim2.new(1, 0, 0, 40) })
		return
	end
	local ends = P.shopEnds or 0
	local function section(order, text, sub)
		local f = Instance.new("Frame")
		f.BackgroundTransparency = 1
		f.Size = UDim2.new(1, -10, 0, 30)
		f.LayoutOrder = order
		f.Parent = sc
		label(f, text, 24, GOLD, { Size = UDim2.new(0.6, 0, 1, 0), TextXAlignment = Enum.TextXAlignment.Left })
		if sub then
			label(f, sub, 14, Color3.fromRGB(200, 200, 215), {
				AnchorPoint = Vector2.new(1, 0),
				Position = UDim2.fromScale(1, 0),
				Size = UDim2.new(0.4, 0, 1, 0),
				TextXAlignment = Enum.TextXAlignment.Right,
			})
		end
	end
	local function card(parent, it, big)
		local idx = Cos.find(it.kind, it.n)
		local _, def = Cos.find(it.kind, it.n)
		local own = ownedBy(P, it.kind, it.n)
		local rName, top, bot = rarity(def or it)
		local b = Instance.new("TextButton")
		b.Text = ""
		b.AutoButtonColor = false
		b.BackgroundColor3 = bot
		corner(b, 10)
		gradBg(b, top, bot)
		local st = Instance.new("UIStroke")
		st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		st.Thickness = 3
		st.Color = top:Lerp(Color3.new(1, 1, 1), 0.3)
		st.Parent = b
		itemArt(b, it.kind, it.n)
		-- name strip
		local strip = Instance.new("Frame")
		strip.AnchorPoint = Vector2.new(0, 1)
		strip.Position = UDim2.fromScale(0, 1)
		strip.Size = UDim2.new(1, 0, 0, big and 64 or 52)
		strip.BackgroundColor3 = Color3.fromRGB(12, 12, 20)
		strip.BackgroundTransparency = 0.15
		strip.ZIndex = 3
		corner(strip, 10)
		strip.Parent = b
		label(strip, string.upper(it.n), big and 20 or 15, nil, {
			Position = UDim2.fromOffset(8, 2),
			Size = UDim2.new(1, -16, 0, big and 26 or 20),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextTruncate = Enum.TextTruncate.AtEnd,
			ZIndex = 4,
		})
		label(strip, rName .. " " .. KIND_NAME[it.kind], 11, top:Lerp(Color3.new(1, 1, 1), 0.4), {
			Position = UDim2.fromOffset(8, big and 28 or 22),
			Size = UDim2.new(0.6, 0, 0, 14),
			TextXAlignment = Enum.TextXAlignment.Left,
			ZIndex = 4,
		})
		local price = own and "OWNED" or ("🪙 " .. it.p)
		label(strip, price, big and 18 or 15, own and Color3.fromRGB(150, 255, 150) or GOLD, {
			AnchorPoint = Vector2.new(1, 1),
			Position = UDim2.new(1, -8, 1, -4),
			Size = UDim2.new(0.5, 0, 0, 22),
			TextXAlignment = Enum.TextXAlignment.Right,
			ZIndex = 4,
		})
		if it.was and not own then
			local was = label(strip, tostring(it.was), 12, Color3.fromRGB(200, 200, 210), {
				AnchorPoint = Vector2.new(1, 1),
				Position = UDim2.new(1, -8, 1, big and -26 or -24),
				Size = UDim2.new(0.5, 0, 0, 14),
				TextXAlignment = Enum.TextXAlignment.Right,
				ZIndex = 4,
			})
			local line = Instance.new("Frame")
			line.AnchorPoint = Vector2.new(1, 0.5)
			line.Position = UDim2.fromScale(1, 0.5)
			line.Size = UDim2.fromOffset(34, 2)
			line.BackgroundColor3 = Color3.fromRGB(255, 80, 80)
			line.BorderSizePixel = 0
			line.ZIndex = 5
			line.Parent = was
			local tag = label(b, "-25%", 16, Color3.new(1, 1, 1), {
				Position = UDim2.fromOffset(8, 8),
				Size = UDim2.fromOffset(56, 24),
				BackgroundTransparency = 0,
				BackgroundColor3 = Color3.fromRGB(230, 40, 60),
				ZIndex = 4,
			})
			corner(tag, 6)
		end
		b.MouseEnter:Connect(function()
			if idx and it.kind ~= "trail" then
				pv.tryKind, pv.tryIdx = it.kind, idx
				previewName.Text = it.n
				refreshPreview()
			end
		end)
		b.Activated:Connect(function()
			if idx then
				pv.tryKind, pv.tryIdx = it.kind, idx
				previewName.Text = it.n
				refreshPreview()
			end
			if own then
				Menu.request("equip", it.kind, it.n)
			else
				Menu.request("shopBuy", it.kind, it.n)
			end
		end)
		b.Parent = parent
		return b
	end
	section(1, "FEATURED", string.format("NEW ITEMS IN %dh %02dm", ends // 3600, (ends % 3600) // 60))
	local feat = Instance.new("Frame")
	feat.BackgroundTransparency = 1
	feat.Size = UDim2.new(1, -10, 0, 230)
	feat.LayoutOrder = 2
	feat.Parent = sc
	local fl = Instance.new("UIGridLayout")
	fl.CellSize = UDim2.new(0.5, -6, 1, 0)
	fl.CellPadding = UDim2.fromOffset(10, 0)
	fl.Parent = feat
	for _, it in P.shop.featured do
		card(feat, it, true)
	end
	section(3, "DAILY")
	local daily = Instance.new("Frame")
	daily.BackgroundTransparency = 1
	daily.Size = UDim2.new(1, -10, 0, 360)
	daily.LayoutOrder = 4
	daily.Parent = sc
	local dl = Instance.new("UIGridLayout")
	dl.CellSize = UDim2.new(0.25, -8, 0, 172)
	dl.CellPadding = UDim2.fromOffset(8, 10)
	dl.Parent = daily
	for _, it in P.shop.daily do
		card(daily, it, false)
	end
	label(sc, "Everything in your LOCKER can be bought any time at full price. Season items come from the SEASON tab.", 13, Color3.fromRGB(180, 180, 200), {
		Size = UDim2.new(1, -10, 0, 30),
		LayoutOrder = 5,
		TextWrapped = true,
		Font = Enum.Font.GothamMedium,
	})
end

---------------------------------------------------------------- SEASON PASS
local function seasonTab()
	local P = Menu.profile
	local S = Cos.SEASON
	if not P then
		return
	end
	local prem = P.passes and P.passes.SEASON
	local tier = P.tier or 0
	-- header
	local head = Instance.new("Frame")
	head.Size = UDim2.new(1, 0, 0, 88)
	head.BackgroundColor3 = Color3.fromRGB(40, 6, 14)
	corner(head, 12)
	gradBg(head, Color3.fromRGB(120, 14, 30), Color3.fromRGB(30, 4, 10))
	head.Parent = body
	label(head, S.name, 26, Color3.fromRGB(255, 220, 220), {
		Position = UDim2.fromOffset(16, 6),
		Size = UDim2.new(0.6, 0, 0, 32),
		TextXAlignment = Enum.TextXAlignment.Left,
		ZIndex = 2,
	})
	local into = (P.sxp or 0) - tier * S.xpPer
	label(head, tier >= S.tiers and "MAX TIER!" or ("TIER " .. tier .. "  ·  " .. into .. " / " .. S.xpPer .. " XP to tier " .. (tier + 1)), 15, nil, {
		Position = UDim2.fromOffset(16, 38),
		Size = UDim2.new(0.6, 0, 0, 20),
		TextXAlignment = Enum.TextXAlignment.Left,
		ZIndex = 2,
	})
	local bar = Instance.new("Frame")
	bar.Position = UDim2.fromOffset(16, 62)
	bar.Size = UDim2.new(0.55, 0, 0, 12)
	bar.BackgroundColor3 = Color3.fromRGB(20, 5, 8)
	bar.ZIndex = 2
	corner(bar, 6)
	bar.Parent = head
	local fill = Instance.new("Frame")
	fill.Size = UDim2.fromScale(tier >= S.tiers and 1 or math.clamp(into / S.xpPer, 0, 1), 1)
	fill.BackgroundColor3 = Color3.fromRGB(255, 70, 90)
	fill.ZIndex = 3
	corner(fill, 6)
	fill.Parent = bar
	local buy =
		button(head, prem and "PREMIUM ✓" or ("GET SEASON PASS · " .. Products.SEASON.robux .. " R$"), prem and Color3.fromRGB(60, 120, 60) or GOLD, {
			AnchorPoint = Vector2.new(1, 0.5),
			Position = UDim2.new(1, -16, 0.5, 0),
			Size = UDim2.fromOffset(290, 50),
			TextSize = 19,
			ZIndex = 2,
		})
	if not prem then
		buy.TextColor3 = Color3.fromRGB(40, 20, 0)
		buy.Activated:Connect(function()
			Menu.request("buyRobux", "SEASON")
		end)
	end
	label(
		body,
		"Earn season XP by playing (kills, rounds, wins and challenges). Premium gets a reward on every tier; free gets one every 4th tier.",
		13,
		Color3.fromRGB(200, 190, 200),
		{
			Position = UDim2.fromOffset(0, 92),
			Size = UDim2.new(1, 0, 0, 20),
			Font = Enum.Font.GothamMedium,
			TextXAlignment = Enum.TextXAlignment.Left,
		}
	)
	-- the track
	local sc = Instance.new("ScrollingFrame")
	sc.BackgroundTransparency = 1
	sc.Position = UDim2.fromOffset(0, 118)
	sc.Size = UDim2.new(1, 0, 1, -118)
	sc.ScrollingDirection = Enum.ScrollingDirection.X
	sc.AutomaticCanvasSize = Enum.AutomaticSize.X
	sc.CanvasSize = UDim2.new()
	sc.ScrollBarThickness = 10
	sc.BorderSizePixel = 0
	sc.Parent = body
	local hl = Instance.new("UIListLayout")
	hl.FillDirection = Enum.FillDirection.Horizontal
	hl.Padding = UDim.new(0, 8)
	hl.SortOrder = Enum.SortOrder.LayoutOrder
	hl.Parent = sc
	local claimed = P.sclaim or { f = {}, p = {} }
	local function box(parent, rw, track, t, y, h)
		local got = table.find(claimed[track] or {}, t) ~= nil
		local ready = tier >= t and not got and (track == "f" or prem)
		local f = Instance.new("TextButton")
		f.Text = ""
		f.AutoButtonColor = ready
		f.Position = UDim2.fromOffset(0, y)
		f.Size = UDim2.new(1, 0, 0, h)
		f.BackgroundColor3 = Color3.fromRGB(30, 30, 46)
		corner(f, 10)
		local top, bot
		if rw and rw.kind then
			local _, def = Cos.find(rw.kind, rw.n)
			_, top, bot = rarity(def or {})
		else
			top, bot = Color3.fromRGB(220, 170, 40), Color3.fromRGB(90, 60, 10)
		end
		if rw then
			gradBg(f, top, bot)
			if rw.kind then
				itemArt(f, rw.kind, rw.n)
			else
				label(f, "🪙", 30, nil, { Size = UDim2.new(1, 0, 0.7, 0), TextStrokeTransparency = 1, ZIndex = 3 })
			end
			label(f, rw.kind and rw.n or (rw.coins .. " COINS"), 12, nil, {
				AnchorPoint = Vector2.new(0, 1),
				Position = UDim2.new(0, 4, 1, -4),
				Size = UDim2.new(1, -8, 0, 28),
				TextWrapped = true,
				ZIndex = 4,
			})
		else
			f.BackgroundTransparency = 0.6
		end
		local st = Instance.new("UIStroke")
		st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		st.Thickness = ready and 3 or 1
		st.Color = ready and Color3.fromRGB(120, 255, 140) or Color3.fromRGB(70, 70, 100)
		st.Parent = f
		if rw and got then
			icon(f, ICON.check, 26, { Position = UDim2.new(1, -30, 0, 4), ZIndex = 5 })
		elseif rw and (tier < t or (track == "p" and not prem)) then
			icon(f, ICON.lock, 24, { Position = UDim2.new(1, -28, 0, 4), ZIndex = 5 })
			local dim = Instance.new("Frame")
			dim.Size = UDim2.fromScale(1, 1)
			dim.BackgroundColor3 = Color3.new(0, 0, 0)
			dim.BackgroundTransparency = 0.5
			dim.ZIndex = 4
			corner(dim, 10)
			dim.Parent = f
		end
		if rw then
			f.Activated:Connect(function()
				if ready then
					Menu.request("claimTier", track, t)
				elseif track == "p" and not prem then
					Menu.request("buyRobux", "SEASON")
				elseif tier < t then
					Hud.toast("Reach tier " .. t .. " first", Color3.fromRGB(255, 160, 120))
				end
				if rw.kind and rw.kind ~= "trail" and rw.kind ~= "fin" then
					local i = Cos.find(rw.kind, rw.n)
					pv.tryKind, pv.tryIdx = rw.kind, i
				end
			end)
		end
		f.Parent = parent
	end
	for t = 1, S.tiers do
		local col = Instance.new("Frame")
		col.BackgroundTransparency = 1
		col.Size = UDim2.new(0, 112, 1, -14)
		col.LayoutOrder = t
		col.Parent = sc
		label(col, "TIER " .. t, 14, tier >= t and Color3.fromRGB(255, 120, 140) or Color3.fromRGB(160, 160, 180), { Size = UDim2.new(1, 0, 0, 18) })
		label(col, t == 1 and "PREMIUM" or "", 10, GOLD, { Position = UDim2.fromOffset(0, 18), Size = UDim2.new(1, 0, 0, 12) })
		box(col, S.prem[t], "p", t, 32, 140)
		label(col, t == 1 and "FREE" or "", 10, Color3.fromRGB(180, 220, 255), { Position = UDim2.fromOffset(0, 176), Size = UDim2.new(1, 0, 0, 12) })
		box(col, S.free[t], "f", t, 190, 140)
	end
	task.defer(function()
		sc.CanvasPosition = Vector2.new(math.max(0, (tier - 2) * 120), 0)
	end)
end

---------------------------------------------------------------- LEADERBOARD (most wins, all servers)
local boardCache = {}
local boardMode = "week"
local function boardTab()
	local P = Menu.profile
	local sw = Instance.new("Frame")
	sw.BackgroundTransparency = 1
	sw.Size = UDim2.new(0.62, 0, 0, 32)
	sw.Parent = body
	for i, m in { { "week", "THIS WEEK" }, { "wins", "ALL-TIME" }, { "rp", "RANKED" }, { "donors", "TOP DONORS" } } do
		local on = boardMode == m[1]
		local b = button(
			sw,
			m[2],
			on and GOLD or Color3.fromRGB(34, 34, 54),
			{ Position = UDim2.fromOffset((i - 1) * 128, 0), Size = UDim2.fromOffset(122, 30), TextSize = 14 }
		)
		if on then
			b.TextColor3 = Color3.fromRGB(30, 20, 10)
		end
		b.Activated:Connect(function()
			boardMode = m[1]
			render()
		end)
	end
	local sc = scroller(body, { Position = UDim2.fromOffset(0, 38), Size = UDim2.new(0.62, 0, 1, -38) })
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, 6)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = sc
	local mode = boardMode
	label(
		sc,
		({ rp = "🏆 TOP 10 · HIGHEST RANK", donors = "♥ TOP 10 · MOST DONATED", week = "📅 TOP 10 · WINS THIS WEEK (NEW BOARD EVERY MONDAY)" })[mode]
			or "🏆 TOP 10 · MOST WINS",
		24,
		GOLD,
		{ Size = UDim2.new(1, -10, 0, 32), TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = 0 }
	)
	local function rows(list)
		for _, c in sc:GetChildren() do
			if c:IsA("Frame") then
				c:Destroy()
			end
		end
		if #list == 0 then
			local f = Instance.new("Frame")
			f.BackgroundTransparency = 1
			f.Size = UDim2.new(1, -10, 0, 60)
			f.LayoutOrder = 1
			f.Parent = sc
			label(
				f,
				mode == "donors" and "No donations yet. Be the first! ♥" or "Nobody on this board yet. Be the first!",
				17,
				nil,
				{ Size = UDim2.fromScale(1, 1) }
			)
		end
		local medal = { Color3.fromRGB(255, 205, 60), Color3.fromRGB(200, 205, 215), Color3.fromRGB(215, 140, 80) }
		for i, e in list do
			local f = Instance.new("Frame")
			f.Size = UDim2.new(1, -10, 0, 40)
			f.LayoutOrder = i
			f.BackgroundColor3 = i <= 3 and medal[i]:Lerp(Color3.fromRGB(30, 30, 48), 0.65) or Color3.fromRGB(30, 30, 48)
			corner(f, 8)
			label(f, "#" .. i, 20, medal[i] or Color3.fromRGB(200, 200, 220), { Size = UDim2.fromOffset(60, 40) })
			label(f, e.name, 18, nil, { Position = UDim2.fromOffset(64, 0), Size = UDim2.new(1, -230, 1, 0), TextXAlignment = Enum.TextXAlignment.Left })
			local rk = mode == "rp" and Ranks.of(e.rp or 0) or nil
			local txt = rk and (rk.name .. " · " .. rk.rp .. " RP") or (mode == "donors" and ("R$ " .. e.wins) or (e.wins .. " WINS"))
			label(f, txt, 17, rk and Core.hex(rk.color) or (mode == "donors" and Color3.fromRGB(255, 150, 190) or GOLD), {
				AnchorPoint = Vector2.new(1, 0),
				Position = UDim2.new(1, -12, 0, 0),
				Size = UDim2.fromOffset(200, 40),
				TextXAlignment = Enum.TextXAlignment.Right,
			})
			f.Parent = sc
		end
	end
	if boardCache[mode] then
		rows(boardCache[mode])
	else
		local f = Instance.new("Frame")
		f.BackgroundTransparency = 1
		f.Size = UDim2.new(1, -10, 0, 40)
		f.LayoutOrder = 1
		f.Parent = sc
		label(f, "Loading...", 17, nil, { Size = UDim2.fromScale(1, 1) })
	end
	task.spawn(function()
		local ok, list = Menu.ask("top", mode)
		if ok and type(list) == "table" then
			boardCache[mode] = list
			if sc.Parent and current == "board" and boardMode == mode then
				rows(list)
			end
		end
	end)
	-- your stats + donate
	local side = Instance.new("Frame")
	side.Position = UDim2.new(0.64, 0, 0, 0)
	side.Size = UDim2.new(0.36, 0, 1, 0)
	side.BackgroundColor3 = Color3.fromRGB(26, 26, 42)
	corner(side, 12)
	side.Parent = body
	local s = P and P.stats or {}
	label(side, "YOUR STATS", 22, nil, { Position = UDim2.fromOffset(14, 10), Size = UDim2.new(1, -28, 0, 28), TextXAlignment = Enum.TextXAlignment.Left })
	label(
		side,
		string.format(
			"Level %d\nWins %d\nKills %d\nDeaths %d\nRounds %d\nBest streak %d",
			P and P.level or 1,
			s.wins or 0,
			s.kills or 0,
			s.deaths or 0,
			s.rounds or 0,
			s.best or 0
		),
		17,
		Color3.fromRGB(210, 210, 225),
		{
			Position = UDim2.fromOffset(14, 44),
			Size = UDim2.new(1, -28, 0, 150),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Top,
			LineHeight = 1.05,
		}
	)
	local rk = Ranks.of(P and P.rp or 0)
	local rc = Instance.new("Frame")
	rc.Position = UDim2.fromOffset(14, 200)
	rc.Size = UDim2.new(1, -28, 0, 92)
	rc.BackgroundColor3 = Color3.fromRGB(16, 16, 28)
	corner(rc, 10)
	local rst = Instance.new("UIStroke")
	rst.Color = Core.hex(rk.color)
	rst.Thickness = 2
	rst.Parent = rc
	rc.Parent = side
	label(
		rc,
		"RANK",
		12,
		Color3.fromRGB(180, 180, 200),
		{ Position = UDim2.fromOffset(10, 4), Size = UDim2.new(1, -20, 0, 14), TextXAlignment = Enum.TextXAlignment.Left }
	)
	label(
		rc,
		rk.name,
		24,
		Core.hex(rk.color),
		{ Position = UDim2.fromOffset(10, 18), Size = UDim2.new(1, -20, 0, 28), TextXAlignment = Enum.TextXAlignment.Left }
	)
	label(
		rc,
		rk.need > 0 and (rk.into .. " / " .. rk.need .. " RP to next") or (rk.rp .. " RP"),
		13,
		nil,
		{ Position = UDim2.fromOffset(10, 48), Size = UDim2.new(1, -20, 0, 16), TextXAlignment = Enum.TextXAlignment.Left }
	)
	local rb = Instance.new("Frame")
	rb.Position = UDim2.fromOffset(10, 70)
	rb.Size = UDim2.new(1, -20, 0, 10)
	rb.BackgroundColor3 = Color3.fromRGB(40, 40, 60)
	corner(rb, 5)
	rb.Parent = rc
	local rf = Instance.new("Frame")
	rf.Size = UDim2.fromScale(rk.need > 0 and math.clamp(rk.into / rk.need, 0, 1) or 1, 1)
	rf.BackgroundColor3 = Core.hex(rk.color)
	corner(rf, 5)
	rf.Parent = rb
	label(
		side,
		"♥ DONATE (ROBUX)",
		18,
		Color3.fromRGB(255, 150, 190),
		{ Position = UDim2.new(0, 14, 1, -122), Size = UDim2.new(1, -28, 0, 24), TextXAlignment = Enum.TextXAlignment.Left }
	)
	local grid = Instance.new("Frame")
	grid.BackgroundTransparency = 1
	grid.Position = UDim2.new(0, 14, 1, -94)
	grid.Size = UDim2.new(1, -28, 0, 84)
	grid.Parent = side
	local gl = Instance.new("UIGridLayout")
	gl.CellSize = UDim2.new(1 / 3, -6, 0, 38)
	gl.CellPadding = UDim2.fromOffset(6, 6)
	gl.SortOrder = Enum.SortOrder.LayoutOrder
	gl.Parent = grid
	for i, pr in Products.DONATE do
		local b = button(grid, "R$ " .. pr.robux, Color3.fromRGB(230, 70, 130), { LayoutOrder = i, TextSize = 17 })
		b.Activated:Connect(function()
			Menu.request("buyRobux", "DONATE", i)
		end)
	end
end

---------------------------------------------------------------- settings and controls
local function settingsTab()
	local P = Menu.profile
	local st = P and P.settings or {}
	local DEF = { gore = 1, shake = 1, sound = 1, impact = 2, perf = 0, chunks = 1, killcam = 1, real = 1, fx = 2, fps = 0, tags = 1, look = 1, props = 1 }
	local body = scroller(body)
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, 6)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = body
	local order = 0
	local function heading(text)
		order += 1
		label(body, text, 22, Color3.fromRGB(255, 210, 58), {
			Size = UDim2.new(1, 0, 0, 34),
			LayoutOrder = order,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Bottom,
		})
	end
	-- one setting: name, buttons, and a line saying what it does (the same settings as the web game)
	local function choice(name, key, opts, desc)
		order += 1
		local f = Instance.new("Frame")
		f.BackgroundColor3 = Color3.fromRGB(30, 30, 48)
		f.BackgroundTransparency = 0.2
		f.Size = UDim2.new(1, -10, 0, desc and 58 or 40)
		f.LayoutOrder = order
		f.Parent = body
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(0, 8)
		c.Parent = f
		label(f, name, 17, nil, { Position = UDim2.fromOffset(12, 4), Size = UDim2.fromOffset(190, 32), TextXAlignment = Enum.TextXAlignment.Left })
		local cur = st[key]
		if cur == nil then
			cur = DEF[key]
		end
		-- the buttons share what is left of the row, so four of them still fit on a small phone
		local area = Instance.new("Frame")
		area.BackgroundTransparency = 1
		area.Position = UDim2.fromOffset(206, 5)
		area.Size = UDim2.new(1, -216, 0, 30)
		area.Parent = f
		local al = Instance.new("UIListLayout")
		al.FillDirection = Enum.FillDirection.Horizontal
		al.Padding = UDim.new(0, 6)
		al.SortOrder = Enum.SortOrder.LayoutOrder
		al.Parent = area
		for i, opt in opts do
			local on = cur == opt[2]
			local b = button(
				area,
				opt[1],
				on and Color3.fromRGB(60, 140, 255) or Color3.fromRGB(46, 46, 70),
				{ Size = UDim2.new(0.25, -6, 1, 0), TextSize = 14, LayoutOrder = i, TextScaled = false }
			)
			local cap = Instance.new("UISizeConstraint")
			cap.MaxSize = Vector2.new(106, 30)
			cap.Parent = b
			b.Activated:Connect(function()
				st[key] = opt[2]
				Menu.onSetting(key, opt[2])
				Menu.request("setting", key, opt[2])
				render()
			end)
		end
		if desc then
			label(f, desc, 12, Color3.fromRGB(190, 192, 212), {
				Position = UDim2.fromOffset(12, 38),
				Size = UDim2.new(1, -24, 0, 16),
				TextXAlignment = Enum.TextXAlignment.Left,
				TextTruncate = Enum.TextTruncate.AtEnd,
				Font = Enum.Font.GothamMedium,
			})
		end
	end
	local ONOFF = { { "On", 1 }, { "Off", 0 } }
	heading("GAMEPLAY")
	choice("Kill cam", "killcam", ONOFF, "Slow-motion camera that rides the bullet, fist or blade into the kill")
	choice(
		"Impact frames",
		"impact",
		{ { "Full", 2 }, { "Soft", 1 }, { "Off", 0 } },
		"Ink-style black & white flash frames on kills and huge hits (turn off if sensitive to flashing)"
	)
	choice("Screen shake", "shake", { { "Full", 1 }, { "Some", 0.5 }, { "Off", 0 } })
	choice("Health bars & tags", "tags", ONOFF, "Names and health bars over every fighter")
	heading("GORE")
	choice(
		"Blood",
		"gore",
		{ { "High", 3 }, { "Medium", 2 }, { "Low", 1 }, { "Off", 0 } },
		"High: dripping wounds and pools · Low: almost no blood · Off: no blood, bodies stay whole"
	)
	choice("Body chunks", "chunks", ONOFF, "Limbs and bits blown off on kills (blood stays either way)")
	heading("GRAPHICS")
	choice("Lighting", "real", { { "Realistic", 1 }, { "Flat", 0 } }, "Realistic: real shadows, glow, sun rays and depth of field · Flat: the plain look")
	choice("Stage look", "look", { { "Detailed", 1 }, { "Minimal", 0 } }, "Detailed textured stages, or minimal flat blocks (from the next stage)")
	choice("Background props", "props", ONOFF, "Themed scenery behind every stage (from the next stage)")
	choice("Effects detail", "fx", { { "High", 2 }, { "Medium", 1 }, { "Low", 0 } }, "Particles, sparks, smoke and splatter")
	choice("Performance mode", "perf", { { "Off", 0 }, { "On", 1 } }, "For slower phones and laptops: no shadows or glow, fewer effects, simpler scenery")
	choice("FPS counter", "fps", { { "Off", 0 }, { "On", 1 } }, "Shows frames per second in the corner")
	heading("AUDIO")
	choice("Sound", "sound", { { "On", 1 }, { "Quiet", 0.5 }, { "Off", 0 } })
	order += 1
	label(
		body,
		"Match rules (starting health, crate drops, bot skill, first-to wins) are in HOST SETTINGS when you host a room.",
		13,
		Color3.fromRGB(255, 200, 150),
		{
			Size = UDim2.new(1, -10, 0, 34),
			LayoutOrder = order,
			TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left,
			Font = Enum.Font.GothamMedium,
		}
	)
	local help = [[CONTROLS
Move: A / D   ·   Jump: W or Space (jump again in the air; grab ledges and wall-jump)
Punch / shoot: F, C or Left Mouse   ·   Block / parry: G, Shift or Right Mouse
Kick: X or Middle Mouse   ·   Uppercut: E   ·   Throw weapon: B or T   ·   Drop down: S
Aim with the mouse when holding a gun. Gamepad: left stick move, right stick aim, A jump, X/RT hit, B/LT block, RB kick, LB uppercut, Y throw.

Last one standing wins the round. Knock people off the map, into lava, saws and lasers.
Blood is always the colour of the fighter it came from.]]
	label(body, help, 14, Color3.fromRGB(210, 210, 225), {
		Size = UDim2.new(1, 0, 0, 200),
		LayoutOrder = 100,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		Font = Enum.Font.GothamMedium,
	})
end

---------------------------------------------------------------- open / close / refresh
render = function()
	clearBody()
	for k, b in tabBtns do
		b.BackgroundColor3 = k == majorOf(current) and Color3.fromRGB(60, 140, 255) or Color3.fromRGB(40, 40, 62)
	end
	local P = Menu.profile
	coinsL.Text = P and ("🪙 " .. P.coins) or ""
	if Cos.LIST[current] then
		title.Text = "LOCKER · " .. Cos.TITLES[current]
		shopGrid(current)
	elseif current == "shop" then
		title.Text = "ITEM SHOP"
		itemShopTab()
	elseif current == "season" then
		title.Text = "SEASON PASS"
		seasonTab()
	elseif current == "board" then
		title.Text = "LEADERBOARD"
		boardTab()
	elseif current == "robux" then
		title.Text = "ROBUX STORE"
		robuxTab()
	elseif current == "daily" then
		title.Text = "CHALLENGES"
		dailyTab()
	else
		title.Text = "SETTINGS"
		settingsTab()
	end
end

function Menu.show(tab)
	if tab == "donate" then
		boardMode = "donors"
		tab = "board"
	elseif tab == "boardWins" then
		boardMode = "wins"
		tab = "board"
	end
	if tab == "locker" then
		if not Cos.LIST[current] then
			current = "hat"
		end
	elseif tab then
		current = tab
	end
	Menu.open = true
	root.Visible = true
	render()
end

function Menu.hide()
	Menu.open = false
	root.Visible = false
end

function Menu.toggle(tab)
	if Menu.open and (not tab or tab == current or (tab == "locker" and Cos.LIST[current])) then
		Menu.hide()
	else
		Menu.show(tab)
	end
end

function Menu.setProfile(v)
	Menu.profile = v
	if Menu.open then
		local y = nil
		for _, c in body:GetChildren() do
			if c:IsA("ScrollingFrame") then
				y = c.CanvasPosition
			end
		end
		render()
		if y then
			for _, c in body:GetChildren() do
				if c:IsA("ScrollingFrame") then
					c.CanvasPosition = y
				end
			end
		end
	end
end

UIS.InputBegan:Connect(function(io, gp)
	if gp then
		return
	end
	if io.KeyCode == Enum.KeyCode.Tab or io.KeyCode == Enum.KeyCode.M then
		Menu.toggle("locker")
	elseif io.KeyCode == Enum.KeyCode.Escape and Menu.open then
		Menu.hide()
	end
end)

Menu.drawPreview = drawPreview

return Menu

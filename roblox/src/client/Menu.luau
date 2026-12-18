--!nocheck
-- Shop / locker with a live try-on preview, Robux store, daily rewards and challenges, settings and controls.
local RS = game:GetService("ReplicatedStorage")
local UIS = game:GetService("UserInputService")
local Cos = require(RS.Shared.Data.Cosmetics)
local Products = require(RS.Shared.Products)
local Core = require(RS.Shared.Sim.Core)
local Player = require(RS.Shared.Sim.Player)
local Fighters = require(script.Parent.Fighters)
local Hud = require(script.Parent.Hud)
local Gfx = require(script.Parent.Gfx)

local Menu = {}
Menu.open = false
Menu.profile = nil
Menu.request = function(...) end -- set by Main
Menu.onSetting = function(_, _) end

local label, corner = Hud.label, Hud.corner
local FONT = Enum.Font.GothamBlack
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

local TABS = {
	{ "hat", "HATS" },
	{ "top", "OUTFITS" },
	{ "shoe", "SHOES" },
	{ "paint", "COLOURS" },
	{ "trail", "TRAILS" },
	{ "fin", "FINISHERS" },
	{ "robux", "💎 ROBUX" },
	{ "daily", "🎁 DAILY" },
	{ "settings", "⚙ SETTINGS" },
}
local tabBtns = {}
local current = "hat"
local render

for i, t in TABS do
	local b = button(tabs, t[2], Color3.fromRGB(40, 40, 62), { Size = UDim2.fromOffset(t[1] == "settings" and 110 or 96, 32), LayoutOrder = i, TextSize = 13 })
	tabBtns[t[1]] = b
	b.Activated:Connect(function()
		current = t[1]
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
	for _, c in body:GetChildren() do
		if c ~= vpf and c ~= previewName then
			c:Destroy()
		end
	end
	vpf.Parent = nil
	previewName.Parent = nil
end

local function itemLocked(kind, it)
	for _, r in Cos.LEVEL_REWARDS do
		if r.kind == kind and r.n == it.n then
			return r.lv
		end
	end
	return nil
end

local function shopGrid(kind)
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
			if owned or (it.p or 0) == 0 and not it.vip and not lockLv then
				Menu.request(owned and "equip" or "buy", kind, it.n)
			elseif it.vip then
				Menu.request("buyRobux", "VIP")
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
		label(
			f,
			desc,
			13,
			Color3.fromRGB(210, 210, 225),
			{
				Position = UDim2.fromOffset(10, 34),
				Size = UDim2.new(1, -20, 0, 66),
				TextWrapped = true,
				TextXAlignment = Enum.TextXAlignment.Left,
				TextYAlignment = Enum.TextYAlignment.Top,
				Font = Enum.Font.GothamMedium,
				TextStrokeTransparency = 1,
			}
		)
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
	for i, key in { "VIP", "FINISHERS", "COLOURS" } do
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

---------------------------------------------------------------- settings and controls
local function settingsTab()
	local P = Menu.profile
	local st = P and P.settings or { gore = 2, shake = 1, sound = 1, music = 1 }
	local l = Instance.new("UIListLayout")
	l.Padding = UDim.new(0, 10)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = body
	local function choice(order, name, key, opts)
		local f = Instance.new("Frame")
		f.BackgroundTransparency = 1
		f.Size = UDim2.new(1, 0, 0, 36)
		f.LayoutOrder = order
		f.Parent = body
		label(f, name, 18, nil, { Size = UDim2.fromOffset(160, 36), TextXAlignment = Enum.TextXAlignment.Left })
		for i, opt in opts do
			local on = st[key] == opt[2]
			local b = button(
				f,
				opt[1],
				on and Color3.fromRGB(60, 140, 255) or Color3.fromRGB(40, 40, 62),
				{ Position = UDim2.fromOffset(170 + (i - 1) * 118, 2), Size = UDim2.fromOffset(110, 32) }
			)
			b.Activated:Connect(function()
				st[key] = opt[2]
				Menu.onSetting(key, opt[2])
				Menu.request("setting", key, opt[2])
			end)
		end
	end
	choice(1, "Blood", "gore", { { "Off", 0 }, { "Normal", 1 }, { "Extreme", 2 } })
	choice(2, "Screen shake", "shake", { { "Off", 0 }, { "Some", 0.5 }, { "Full", 1 } })
	choice(3, "Sound", "sound", { { "Off", 0 }, { "Quiet", 0.5 }, { "On", 1 } })
	local help = [[CONTROLS
Move: A / D   ·   Jump: W or Space (jump again in the air; grab ledges and wall-jump)
Punch / shoot: F, C or Left Mouse   ·   Block / parry: G, Shift or Right Mouse
Kick: X or Middle Mouse   ·   Uppercut: E   ·   Throw weapon: B or T   ·   Drop down: S
Aim with the mouse when holding a gun. Gamepad: left stick move, right stick aim, A jump, X/RT hit, B/LT block, RB kick, LB uppercut, Y throw.

Last one standing wins the round. Knock people off the map, into lava, saws and lasers.
Blood is always the colour of the fighter it came from.]]
	label(
		body,
		help,
		14,
		Color3.fromRGB(210, 210, 225),
		{
			Size = UDim2.new(1, 0, 0, 200),
			LayoutOrder = 4,
			TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Top,
			Font = Enum.Font.GothamMedium,
		}
	)
end

---------------------------------------------------------------- open / close / refresh
render = function()
	clearBody()
	for k, b in tabBtns do
		b.BackgroundColor3 = k == current and Color3.fromRGB(60, 140, 255) or Color3.fromRGB(40, 40, 62)
	end
	local P = Menu.profile
	coinsL.Text = P and ("🪙 " .. P.coins) or ""
	if Cos.LIST[current] then
		title.Text = "SHOP · " .. Cos.TITLES[current]
		shopGrid(current)
	elseif current == "robux" then
		title.Text = "ROBUX STORE"
		robuxTab()
	elseif current == "daily" then
		title.Text = "DAILY REWARDS"
		dailyTab()
	else
		title.Text = "SETTINGS"
		settingsTab()
	end
end

function Menu.show(tab)
	if tab and tab ~= "shop" then
		current = tab
	elseif tab == "shop" and not Cos.LIST[current] then
		current = "hat"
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
	if Menu.open and (not tab or tab == current or (tab == "shop" and Cos.LIST[current])) then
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
		Menu.toggle("shop")
	elseif io.KeyCode == Enum.KeyCode.Escape and Menu.open then
		Menu.hide()
	end
end)

Menu.drawPreview = drawPreview

return Menu

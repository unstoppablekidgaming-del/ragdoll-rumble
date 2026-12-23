--!nocheck
-- Saved progress: coins, XP/levels, owned and equipped cosmetics, stats, login streak, challenges, Robux purchases.
local DataStoreService = game:GetService("DataStoreService")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")

local Cos = require(RS.Shared.Data.Cosmetics)
local Products = require(RS.Shared.Products)
local Ranks = require(RS.Shared.Data.Ranks)
local Codes = require(script.Parent.Codes)

local Profiles = {}
local store = nil
local function getStore()
	if not store then
		pcall(function()
			store = DataStoreService:GetDataStore("RagdollRumble_v1")
		end)
	end
	return store
end
getStore()
local winsBoard = nil
pcall(function()
	winsBoard = DataStoreService:GetOrderedDataStore("RagdollRumble_Wins_v1")
end)

local killsBoard = nil -- kills per player, read for the menu's WINS & KILLS board
pcall(function()
	killsBoard = DataStoreService:GetOrderedDataStore("RagdollRumble_Kills_v1")
end)

-- weekly wins: a fresh board every Monday (UTC)
local function weekId()
	return math.floor((os.time() / 86400 + 3) / 7)
end
local weekBoards = {}
local function weekBoard(wk)
	if weekBoards[wk] == nil then
		weekBoards[wk] = false
		pcall(function()
			weekBoards[wk] = DataStoreService:GetOrderedDataStore("RagdollRumble_Week_" .. wk)
		end)
	end
	return weekBoards[wk] or nil
end

local rpBoard = nil
pcall(function()
	rpBoard = DataStoreService:GetOrderedDataStore("RagdollRumble_RP_v1")
end)

local donorBoard = nil
pcall(function()
	donorBoard = DataStoreService:GetOrderedDataStore("RagdollRumble_Donated_v1")
end)

local data = {} -- [player] = profile
local redeemT = {} -- [player] = last code attempt (os.clock)
local codeStats = nil -- how many times each code was used
pcall(function()
	codeStats = DataStoreService:GetDataStore("RagdollRumble_Codes_v1")
end)
Profiles.data = data
-- Players whose save could not be read. They play on a temporary profile that is NEVER written to the DataStore
-- (writing it would replace their real save with a blank one). What they earn is kept here and added to the
-- real save as soon as it can be read.
local waiting = {} -- [player] = { coins, xp, rp, bumps = { [stat] = n }, settings = { [key] = value } }
local RETRY = 15 -- seconds between attempts
local STUDIO = game:GetService("RunService"):IsStudio()
Profiles.onChange = nil -- set by Main: function(player)

local CH_DAY = {
	{ "kills", "Get 10 kills", 10, 60 },
	{ "rounds", "Win 4 rounds", 4, 60 },
	{ "melee", "Get 4 melee or fist kills", 4, 70 },
	{ "gun", "Get 8 kills with guns", 8, 60 },
	{ "boom", "Get 3 explosive kills", 3, 80 },
	{ "knock", "Knock 3 fighters off the stage", 3, 70 },
	{ "played", "Play 15 rounds", 15, 50 },
	{ "streak", "Win 3 rounds in a row", 1, 90 },
	{ "combo", "Land 3 combos", 3, 80 },
}
local CH_WEEK = {
	{ "kills", "Get 80 kills", 80, 400 },
	{ "rounds", "Win 35 rounds", 35, 400 },
	{ "streak", "Win 3 rounds in a row 5 times", 5, 600 },
	{ "played", "Play 150 rounds", 150, 400 },
	{ "melee", "Get 30 melee or fist kills", 30, 450 },
	{ "boom", "Get 20 explosive kills", 20, 450 },
	{ "knock", "Knock 20 fighters off the stage", 20, 450 },
	{ "combo", "Land 25 combos", 25, 450 },
}

local function today()
	return math.floor(os.time() / 86400)
end

local function pickCh(pool, seed)
	local rng = Random.new(seed)
	local a = table.clone(pool)
	for i = #a, 2, -1 do
		local j = rng:NextInteger(1, i)
		a[i], a[j] = a[j], a[i]
	end
	local out = {}
	for i = 1, 3 do
		local c = a[i]
		table.insert(out, { s = c[1], t = c[2], n = c[3], c = c[4], p = 0, claimed = false })
	end
	return out
end

local function fresh()
	return {
		v = 1,
		coins = 250,
		xp = 0,
		own = { hat = {}, top = {}, shoe = {}, paint = {}, trail = {}, fin = {} },
		eq = { hat = "", top = "Plain", shoe = "Bare", paint = "", trail = "None", fin = "Spine Rip" },
		stats = { kills = 0, deaths = 0, wins = 0, rounds = 0, best = 0 },
		streak = 0,
		lastDay = 0,
		claimedDay = 0,
		ch = {},
		receipts = {},
		redeemed = {},
		settings = {
			gore = 1,
			shake = 1,
			sound = 1,
			music = 1,
			impact = 2,
			perf = 0,
			chunks = 1,
			killcam = 1,
			real = 1,
			fx = 2,
			fps = 0,
			tags = 1,
			look = 1,
			props = 1,
		},
		season = Cos.SEASON.id,
		sxp = 0,
		sclaim = { f = {}, p = {} },
		donated = 0,
		rp = 0,
		rpBest = 0,
		ranked = { played = 0, won = 0 },
	}
end

function Profiles.level(xp)
	-- each level needs a little more XP than the last
	local lv, need = 1, 100
	while xp >= need do
		xp -= need
		lv += 1
		need = 100 + (lv - 1) * 25
	end
	return lv, xp, need
end

function Profiles.ensureCh(d)
	local day = today()
	local week = math.floor((day + 3) / 7)
	if not d.ch.d or d.ch.d.day ~= day then
		d.ch.d = { day = day, list = pickCh(CH_DAY, day * 7 + 1) }
	end
	if not d.ch.w or d.ch.w.week ~= week then
		d.ch.w = { week = week, list = pickCh(CH_WEEK, week * 13 + 5) }
	end
end

local function hasPass(pl, key)
	local P = Products[key]
	if not P or P.id == 0 then
		return false
	end
	local d = data[pl]
	if d and d.passes and d.passes[key] then
		return true
	end
	local ok, res = pcall(function()
		return MarketplaceService:UserOwnsGamePassAsync(pl.UserId, P.id)
	end)
	return ok and res
end
Profiles.hasPass = hasPass

function Profiles.isVip(pl)
	local d = data[pl]
	return d and d.passes and d.passes.VIP or false
end

-- does this player own this cosmetic?
function Profiles.owns(pl, kind, name)
	local d = data[pl]
	if not d then
		return false
	end
	local _, it = Cos.find(kind, name)
	if not it then
		return false
	end
	if it.vip then
		return d.passes.VIP == true
	end
	if it.season then
		return table.find(d.own[kind], name) ~= nil
	end
	for _, r in Cos.LEVEL_REWARDS do
		if r.kind == kind and r.n == name then
			return Profiles.level(d.xp) >= r.lv or table.find(d.own[kind], name) ~= nil
		end
	end
	if (it.p or 0) == 0 then
		return true
	end
	if kind == "fin" and d.passes.FINISHERS then
		return true
	end
	if kind == "paint" and d.passes.COLOURS then
		return true
	end
	return table.find(d.own[kind], name) ~= nil
end

-- read a save: ok is false when Roblox could not answer (very different from "this player has no save")
local function read(pl, tries)
	for i = 1, tries do
		if getStore() then
			local ok, res = pcall(function()
				return store:GetAsync("u" .. pl.UserId)
			end)
			if ok then
				return true, res
			end
		end
		if i < tries then
			task.wait(1)
		end
	end
	return false, nil
end

local function build(pl, d, passes)
	local base = fresh()
	if type(d) == "table" then
		for k, v in d do
			base[k] = v
		end
		for k, v in fresh().own do
			base.own[k] = base.own[k] or v
		end
		for k, v in fresh().eq do
			base.eq[k] = base.eq[k] or v
		end
		for k, v in fresh().settings do
			if base.settings[k] == nil then
				base.settings[k] = v
			end
		end
	else
		-- first visit: a random free colour so new players don't all look alike
		base.eq.paint = Cos.PAINTS[math.random(1, 8)].n
	end
	-- old effect finishers became cutscenes
	do
		local own = {}
		for _, n in base.own.fin or {} do
			local m = Cos.find("fin", n) and n or Cos.OLD_FIN[n]
			if m and not table.find(own, m) then
				table.insert(own, m)
			end
		end
		base.own.fin = own
		if not Cos.find("fin", base.eq.fin or "") then
			base.eq.fin = Cos.OLD_FIN[base.eq.fin or ""] or "Spine Rip"
		end
	end
	if base.eq.paint == "" then
		base.eq.paint = Cos.PAINTS[math.random(1, 8)].n
	end
	if base.season ~= Cos.SEASON.id then
		base.season, base.sxp, base.sclaim = Cos.SEASON.id, 0, { f = {}, p = {} }
	end
	base.sclaim = base.sclaim or { f = {}, p = {} }
	base.passes = passes or {}
	data[pl] = base
	for _, key in { "VIP", "FINISHERS", "COLOURS", "SEASON" } do
		task.spawn(function()
			if hasPass(pl, key) then
				base.passes[key] = true
				if Profiles.onChange then
					Profiles.onChange(pl)
				end
			end
		end)
	end
	-- login streak
	local day = today()
	if base.lastDay ~= day then
		if base.lastDay == day - 1 then
			base.streak += 1
		else
			base.streak = 1
		end
		base.lastDay = day
	end
	-- this week's wins are counted from where the week started
	local wk = weekId()
	if base.wk ~= wk then
		base.wk = wk
		base.wkBase = (base.stats and base.stats.wins) or 0
	end
	Profiles.ensureCh(base)
	return base
end

-- try once more to read a save that would not load; on success, add what was earned meanwhile
local function recover(pl, tries)
	local w = waiting[pl]
	if not w then
		return true
	end
	local ok, d = read(pl, tries or 1)
	local temp = data[pl]
	if not ok or waiting[pl] ~= w or not temp then
		return false
	end
	waiting[pl] = nil
	local base = build(pl, d, temp.passes)
	base.coins += w.coins
	for k, v in w.settings do
		base.settings[k] = v
	end
	for k, v in temp.stats do
		if k == "best" then
			base.stats.best = math.max(base.stats.best or 0, v)
		else
			base.stats[k] = (base.stats[k] or 0) + v
		end
	end
	base.ranked = base.ranked or { played = 0, won = 0 }
	base.ranked.played += temp.ranked.played
	base.ranked.won += temp.ranked.won
	for stat, n in w.bumps do
		Profiles.bump(pl, stat, n)
	end
	if w.xp > 0 then
		Profiles.addXp(pl, w.xp)
	end
	Profiles.addRp(pl, w.rp, nil)
	if Profiles.toast then
		Profiles.toast(pl, "YOUR SAVE IS BACK · EVERYTHING YOU EARNED WAS ADDED")
	end
	if Profiles.onChange then
		Profiles.onChange(pl)
	end
	return true
end

function Profiles.load(pl)
	local ok, d = read(pl, 3)
	if not ok then
		waiting[pl] = { coins = 0, xp = 0, rp = 0, bumps = {}, settings = {} }
	end
	local base = build(pl, d)
	if not ok then
		warn("Ragdoll Rumble: could not read the save of " .. pl.UserId .. "; playing on a temporary profile")
		-- in Studio without API access every read fails: play on, nothing is saved
		if not STUDIO then
			if Profiles.toast then
				Profiles.toast(pl, "YOUR SAVE IS SLOW TO LOAD · IT IS SAFE, KEEP PLAYING")
			end
			task.spawn(function()
				while waiting[pl] and pl.Parent do
					task.wait(RETRY)
					recover(pl)
				end
			end)
		end
	end
	return base
end

function Profiles.save(pl)
	local d = data[pl]
	if not d or not store or waiting[pl] then
		return -- never write a profile that did not come from the player's real save
	end
	local copy = table.clone(d)
	copy.passes = nil
	pcall(function()
		store:SetAsync("u" .. pl.UserId, copy)
	end)
	if winsBoard then
		pcall(function()
			winsBoard:SetAsync("u" .. pl.UserId, d.stats.wins)
		end)
	end
	local wk = weekId()
	if d.wk ~= wk then
		d.wk, d.wkBase = wk, d.stats.wins
	end
	local weekWins = d.stats.wins - (d.wkBase or d.stats.wins)
	local wb = weekBoard(wk)
	if wb and weekWins > 0 then
		pcall(function()
			wb:SetAsync("u" .. pl.UserId, weekWins)
		end)
	end
	if killsBoard and (d.stats.kills or 0) > 0 then
		pcall(function()
			killsBoard:SetAsync("u" .. pl.UserId, math.floor(d.stats.kills))
		end)
	end
	if rpBoard and (d.rp or 0) > 0 then
		pcall(function()
			rpBoard:SetAsync("u" .. pl.UserId, math.floor(d.rp))
		end)
	end
end

function Profiles.release(pl)
	if waiting[pl] and data[pl] and not STUDIO then
		recover(pl, 2) -- last chance to add what they earned
	end
	Profiles.save(pl)
	data[pl] = nil
	waiting[pl] = nil
	redeemT[pl] = nil
end

function Profiles.addCoins(pl, n, why)
	local d = data[pl]
	if not d or n == 0 then
		return 0
	end
	if d.passes.VIP and n > 0 and why ~= "purchase" then
		n *= 2
	end
	-- playing with a friend in the same server: +20% on everything earned in fights
	local friendly = n > 0
		and (pl:GetAttribute("RRFriends") or 0) > 0
		and why ~= "purchase"
		and why ~= "CHALLENGE"
		and not string.find(why or "", "STREAK")
		and not string.match(why or "", "^LEVEL %d+$")
	if friendly then
		n = math.ceil(n * 1.2)
		why = why and (why .. " · +20% FRIENDS") or nil
	end
	d.coins += n
	if waiting[pl] then
		waiting[pl].coins += n
	end
	if Profiles.toast and why then
		Profiles.toast(pl, "+" .. n .. " COINS · " .. why)
	end
	return n
end

-- rank points from ranked matches (never below 0)
function Profiles.addRp(pl, n, why)
	local d = data[pl]
	if not d or n == 0 then
		return
	end
	if waiting[pl] then
		waiting[pl].rp += n
		return
	end
	local before = Ranks.of(d.rp or 0)
	d.rp = math.max(0, (d.rp or 0) + n)
	d.rpBest = math.max(d.rpBest or 0, d.rp)
	local after = Ranks.of(d.rp)
	if Profiles.toast and why then
		Profiles.toast(pl, (n > 0 and "+" or "") .. n .. " RP · " .. why)
	end
	if Profiles.toast and after.name ~= before.name then
		if after.rp > before.rp then
			Profiles.toast(pl, "RANK UP! " .. after.name)
		else
			Profiles.toast(pl, "Rank down: " .. after.name)
		end
	end
end

function Profiles.tier(sxp)
	return math.min(Cos.SEASON.tiers, math.floor(sxp / Cos.SEASON.xpPer))
end

function Profiles.addXp(pl, n)
	local d = data[pl]
	if not d then
		return
	end
	if waiting[pl] then
		waiting[pl].xp += n -- counted on the real save later, so level rewards come out right
		return
	end
	local before = Profiles.level(d.xp)
	d.xp += n
	local after = Profiles.level(d.xp)
	if d.season ~= Cos.SEASON.id then
		d.season, d.sxp, d.sclaim = Cos.SEASON.id, 0, { f = {}, p = {} }
	end
	local tb = Profiles.tier(d.sxp or 0)
	d.sxp = (d.sxp or 0) + n
	local ta = Profiles.tier(d.sxp)
	if ta > tb and Profiles.toast then
		Profiles.toast(pl, "SEASON TIER " .. ta .. " REACHED · CLAIM IT IN SEASON PASS")
	end
	if after > before then
		Profiles.addCoins(pl, 50 + after * 10, "LEVEL " .. after)
		for _, r in Cos.LEVEL_REWARDS do
			if r.lv > before and r.lv <= after and Profiles.toast then
				Profiles.toast(pl, "UNLOCKED " .. string.upper(r.n) .. "!")
			end
		end
	end
end

function Profiles.bump(pl, stat, n)
	local d = data[pl]
	if not d then
		return
	end
	if waiting[pl] then
		local w = waiting[pl].bumps
		w[stat] = (w[stat] or 0) + (n or 1)
		return
	end
	Profiles.ensureCh(d)
	for _, b in { d.ch.d, d.ch.w } do
		for _, c in b.list do
			if c.s == stat and c.p < c.n then
				c.p = math.min(c.n, c.p + (n or 1))
				if c.p >= c.n and Profiles.toast then
					Profiles.toast(pl, "CHALLENGE DONE · " .. string.upper(c.t) .. " · CLAIM IT")
				end
			end
		end
	end
end

---------------------------------------------------------------- requests from the shop / locker UI
-- promo codes (the list is in Codes.luau)
local function codeExpired(c)
	if type(c.expires) ~= "string" then
		return false
	end
	local y, m, dd = string.match(c.expires, "^(%d+)-(%d+)-(%d+)$")
	if not y then
		return false
	end
	local t = os.time({ year = tonumber(y), month = tonumber(m), day = tonumber(dd), hour = 0 })
	return os.time() >= t
end
function Profiles.redeem(pl, text)
	local d = data[pl]
	if not d then
		return false, "Loading..."
	end
	-- a short cooldown so nobody can guess codes by spamming
	local now = os.clock()
	if redeemT[pl] and now - redeemT[pl] < 2 then
		return false, "Slow down, try again in a second"
	end
	redeemT[pl] = now
	local key = string.upper(tostring(text or "")):gsub("[^A-Z0-9]", "")
	if #key == 0 or #key > 24 then
		return false, "Type a code first"
	end
	local c = Codes[key]
	if type(c) ~= "table" then
		return false, "That code doesn't exist"
	end
	if codeExpired(c) then
		return false, "That code has expired"
	end
	d.redeemed = d.redeemed or {}
	if d.redeemed[key] then
		return false, "You already used that code"
	end
	d.redeemed[key] = true
	if codeStats then
		task.spawn(pcall, function()
			codeStats:IncrementAsync(key, 1)
		end)
	end
	if c.coins and c.coins > 0 then
		d.coins += c.coins
		if Profiles.toast then
			Profiles.toast(pl, "CODE " .. key .. " · +" .. c.coins .. " COINS!")
		end
	end
	Profiles.save(pl)
	return true, c.coins or 0
end

function Profiles.request(pl, what, a, b)
	local d = data[pl]
	if not d then
		return false, "Loading..."
	end
	-- nothing may be bought, claimed or equipped on a temporary profile
	if waiting[pl] and not STUDIO and what ~= "setting" and what ~= "top" then
		return false, "Your save is still loading. Try again soon"
	end
	if what == "redeem" then
		return Profiles.redeem(pl, a)
	end
	if what == "buy" then
		local _, it = Cos.find(a, b)
		if not it then
			return false, "Unknown item"
		end
		if Profiles.owns(pl, a, b) then
			return false, "Already yours"
		end
		if it.vip then
			return false, "VIP only"
		end
		if it.season then
			return false, "Season Pass reward"
		end
		for _, r in Cos.LEVEL_REWARDS do
			if r.kind == a and r.n == b then
				return false, "Reach level " .. r.lv
			end
		end
		if d.coins < it.p then
			return false, "Not enough coins"
		end
		d.coins -= it.p
		table.insert(d.own[a], b)
		d.eq[a] = b
		return true
	elseif what == "equip" then
		if a == "hat" and b == "" then
			d.eq.hat = ""
			return true
		end
		if not Profiles.owns(pl, a, b) then
			return false, "Not owned"
		end
		d.eq[a] = b
		return true
	elseif what == "claimDaily" then
		if d.claimedDay == today() then
			return false, "Come back tomorrow"
		end
		d.claimedDay = today()
		local amt = Cos.STREAK[math.min(d.streak, #Cos.STREAK)]
		Profiles.addCoins(pl, amt, "DAY " .. d.streak .. " STREAK")
		return true
	elseif what == "claimCh" then
		Profiles.ensureCh(d)
		local box = a == "w" and d.ch.w or d.ch.d
		local c = box.list[tonumber(b) or 0]
		if not c or c.claimed or c.p < c.n then
			return false, "Not done yet"
		end
		c.claimed = true
		Profiles.addCoins(pl, c.c, "CHALLENGE")
		Profiles.addXp(pl, 40)
		return true
	elseif what == "setting" then
		if type(a) == "string" and d.settings[a] ~= nil and type(b) == "number" then
			d.settings[a] = b
			if waiting[pl] then
				waiting[pl].settings[a] = b
			end
		end
		return true
	elseif what == "shopBuy" then
		-- the Item Shop: only today's items, at today's price
		local shop = Cos.shopToday(today())
		local found = nil
		for _, list in { shop.featured, shop.daily } do
			for _, it in list do
				if it.kind == a and it.n == b then
					found = it
				end
			end
		end
		if not found then
			return false, "Not in today's shop"
		end
		if Profiles.owns(pl, a, b) then
			return false, "Already yours"
		end
		if d.coins < found.p then
			return false, "Not enough coins"
		end
		d.coins -= found.p
		table.insert(d.own[a], b)
		d.eq[a] = b
		if Profiles.toast then
			Profiles.toast(pl, "BOUGHT " .. string.upper(b) .. "!")
		end
		return true
	elseif what == "claimTier" then
		local track = a == "p" and "p" or "f"
		local t = tonumber(b) or 0
		local S = Cos.SEASON
		local rw = (track == "p" and S.prem or S.free)[t]
		if not rw then
			return false, "No reward"
		end
		if Profiles.tier(d.sxp or 0) < t then
			return false, "Reach tier " .. t .. " first"
		end
		if track == "p" and not d.passes.SEASON then
			if Products.SEASON.id ~= 0 then
				MarketplaceService:PromptGamePassPurchase(pl, Products.SEASON.id)
			end
			return false, "Needs the Season Pass"
		end
		d.sclaim[track] = d.sclaim[track] or {}
		if table.find(d.sclaim[track], t) then
			return false, "Already claimed"
		end
		table.insert(d.sclaim[track], t)
		if rw.coins then
			d.coins += rw.coins
			if Profiles.toast then
				Profiles.toast(pl, "+" .. rw.coins .. " COINS · TIER " .. t)
			end
		elseif not table.find(d.own[rw.kind], rw.n) then
			table.insert(d.own[rw.kind], rw.n)
			if Profiles.toast then
				Profiles.toast(pl, "UNLOCKED " .. string.upper(rw.n) .. "!")
			end
		end
		return true
	elseif what == "top" then
		if a == "rp" then
			return true, Profiles.topRp()
		elseif a == "donors" then
			return true, Profiles.topDonors()
		elseif a == "week" then
			return true, Profiles.topWeek()
		end
		return true, Profiles.topWins()
	elseif what == "buyRobux" then
		local key = a
		local P = Products[key]
		if key == "DONATE" then
			P = Products.DONATE[tonumber(b) or 1]
			if P and P.id ~= 0 then
				MarketplaceService:PromptProductPurchase(pl, P.id)
				return true
			end
			return false, "Donations open soon"
		elseif key == "SEASON" and P.id == 0 then
			return false, "The Season Pass opens soon"
		elseif key == "COINS" then
			P = Products.COINS[tonumber(b) or 0]
			if P and P.id ~= 0 then
				MarketplaceService:PromptProductPurchase(pl, P.id)
				return true
			end
		elseif P and P.id ~= 0 then
			MarketplaceService:PromptGamePassPurchase(pl, P.id)
			return true
		end
		return false, "Not set up yet"
	end
	return false, "?"
end

---------------------------------------------------------------- Robux
MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(pl, passId, bought)
	if not bought then
		return
	end
	for _, key in { "VIP", "FINISHERS", "COLOURS", "SEASON" } do
		if Products[key].id == passId and data[pl] then
			data[pl].passes[key] = true
			if Profiles.toast then
				Profiles.toast(pl, "THANK YOU! " .. Products[key].name .. " UNLOCKED")
			end
			if Profiles.onChange then
				Profiles.onChange(pl)
			end
		end
	end
end)

MarketplaceService.ProcessReceipt = function(info)
	local pl = Players:GetPlayerByUserId(info.PlayerId)
	if not pl or not data[pl] or waiting[pl] then
		return Enum.ProductPurchaseDecision.NotProcessedYet -- Roblox asks again later, so a purchase is never lost
	end
	local d = data[pl]
	if table.find(d.receipts, info.PurchaseId) then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	local granted = false
	for _, P in Products.COINS do
		if P.id ~= 0 and P.id == info.ProductId then
			d.coins += P.coins
			granted = true
			if Profiles.toast then
				Profiles.toast(pl, "+" .. P.coins .. " COINS · THANK YOU!")
			end
		end
	end
	for _, P in Products.DONATE do
		if P.id ~= 0 and info.ProductId == P.id then
			d.donated = (d.donated or 0) + P.robux
			granted = true
			if Profiles.toast then
				Profiles.toast(pl, "THANK YOU FOR DONATING " .. P.robux .. " ROBUX! ♥")
			end
			if donorBoard then
				task.spawn(function()
					pcall(function()
						donorBoard:SetAsync("u" .. pl.UserId, d.donated)
					end)
				end)
			end
		end
	end
	if not granted then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	table.insert(d.receipts, info.PurchaseId)
	while #d.receipts > 50 do
		table.remove(d.receipts, 1)
	end
	local ok = pcall(function()
		local copy = table.clone(d)
		copy.passes = nil
		if store then
			store:SetAsync("u" .. pl.UserId, copy)
		end
	end)
	if Profiles.onChange then
		Profiles.onChange(pl)
	end
	return ok and Enum.ProductPurchaseDecision.PurchaseGranted or Enum.ProductPurchaseDecision.NotProcessedYet
end

local tops = {}
local function topOf(board, key)
	if not board then
		return {}
	end
	local c = tops[key]
	if c and os.clock() - c.t < 60 then
		return c.list
	end
	local ok, pages = pcall(function()
		return board:GetSortedAsync(false, 10)
	end)
	if not ok then
		return c and c.list or {}
	end
	local out = {}
	for _, e in pages:GetCurrentPage() do
		local id = tonumber(string.sub(e.key, 2))
		local name = "?"
		pcall(function()
			name = Players:GetNameFromUserIdAsync(id)
		end)
		local kills = nil
		if key == "wins" and killsBoard then
			pcall(function()
				kills = killsBoard:GetAsync(e.key)
			end)
		end
		table.insert(out, { name = name, wins = e.value, rp = e.value, kills = kills or 0 })
	end
	tops[key] = { t = os.clock(), list = out }
	return out
end
-- top 10 across all servers, refreshed at most once a minute
function Profiles.topWins()
	return topOf(winsBoard, "wins")
end
function Profiles.topRp()
	return topOf(rpBoard, "rp")
end
function Profiles.topWeek()
	local wk = weekId()
	return topOf(weekBoard(wk), "week" .. wk)
end
-- who has a friend in this server (for the friend bonus); called when anyone joins or leaves
local friendCache = {}
function Profiles.updateFriends()
	local list = Players:GetPlayers()
	for _, a in list do
		local n = 0
		for _, b in list do
			if a ~= b then
				local key = math.min(a.UserId, b.UserId) .. ":" .. math.max(a.UserId, b.UserId)
				if friendCache[key] == nil then
					local ok, yes = pcall(function()
						return a:IsFriendsWithAsync(b.UserId)
					end)
					friendCache[key] = ok and yes or false
				end
				if friendCache[key] then
					n += 1
				end
			end
		end
		if a.Parent then
			a:SetAttribute("RRFriends", n)
		end
	end
end
function Profiles.topDonors()
	return topOf(donorBoard, "donors")
end

return Profiles

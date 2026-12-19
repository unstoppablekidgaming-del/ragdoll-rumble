--!nocheck
-- Ranked: rank points (RP) earned in RANKED matches. Each rank has three divisions (III, II, I).
local R = {}
R.LIST = {
	{ n = "BRONZE", rp = 0, c = "#d08a50" },
	{ n = "SILVER", rp = 300, c = "#c8d0dc" },
	{ n = "GOLD", rp = 750, c = "#ffcc33" },
	{ n = "PLATINUM", rp = 1350, c = "#4ff0c8" },
	{ n = "DIAMOND", rp = 2100, c = "#7ac8ff" },
	{ n = "CHAMPION", rp = 3000, c = "#ff4b6a" },
	{ n = "LEGEND", rp = 4200, c = "#ffd23a", top = true },
}
local DIV = { "III", "II", "I" }

-- points for things that happen in a ranked match. Against only bots, gains are halved.
R.PTS = { kill = 6, killHuman = 10, death = -5, roundWin = 18, roundLoss = -4, matchWin = 45, matchLoss = -10 }

-- returns { name = "GOLD II", rank = "GOLD", idx, div, color = "#hex", into, need, rp }
function R.of(rp)
	rp = math.max(0, rp or 0)
	local idx = 1
	for i, r in R.LIST do
		if rp >= r.rp then
			idx = i
		end
	end
	local r = R.LIST[idx]
	if r.top then
		return { name = r.n, rank = r.n, idx = idx, div = 0, color = r.c, into = rp - r.rp, need = 0, rp = rp }
	end
	local span = R.LIST[idx + 1].rp - r.rp
	local step = span / 3
	local d = math.min(3, math.floor((rp - r.rp) / step) + 1)
	local lo = r.rp + (d - 1) * step
	return {
		name = r.n .. " " .. DIV[d],
		rank = r.n,
		idx = idx,
		div = d,
		color = r.c,
		into = math.floor(rp - lo),
		need = math.floor(step),
		rp = rp,
	}
end

return R

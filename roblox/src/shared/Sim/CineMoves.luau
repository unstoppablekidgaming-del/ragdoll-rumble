--!nocheck
-- Finisher cutscenes shared by the server (timing, where the killer stands) and the client (the animation).
-- None of them take anyone apart: bodies stay in one piece.
local M = {}

-- off: how far in front of the victim the killer ends up
M.LIST = {
	{ id = "uppercut", name = "SKY HIGH", dur = 2.7, off = 30 },
	{ id = "stomp", name = "LIGHTS OUT", dur = 3.0, off = 34 },
	{ id = "slash", name = "CLEAN CUT", dur = 2.6, off = 58 },
	{ id = "execute", name = "POINT BLANK", dur = 2.8, off = 70 },
	{ id = "suplex", name = "TOUCHDOWN", dur = 2.9, off = 22 },
}

-- the move suits what the killer is holding
function M.choose(killer, fin)
	local w = killer.weapon
	if w and w.kind == "melee" then
		return 3
	elseif w and w.kind ~= "throw" and w.kind ~= "beam" then
		return 4
	end
	local bare = { 1, 2, 5 }
	return bare[(fin or 1) % #bare + 1]
end

local function ez(t)
	return t * t * (3 - 2 * t)
end
M.ez = ez
function M.sg(t, a, b)
	return math.clamp((t - a) / (b - a), 0, 1)
end

-- the killer's dash into place: from (kx0, ky0) to (kx, y) in the first 0.45 s, with a hop
function M.kPos(c, t)
	local s = ez(M.sg(t, 0, 0.45))
	local dx, dy = c.kx - c.kx0, c.y - c.ky0
	return c.kx0 + dx * s, c.ky0 + dy * s - math.sin(math.pi * s) * math.min(90, math.abs(dx) * 0.25 + math.max(0, -dy) * 0.3), s
end

return M

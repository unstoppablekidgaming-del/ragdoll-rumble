--!nocheck
-- Finisher cutscenes shared by the server (timing, where the killer stands) and the client (the animation).
-- The same twelve as the web version; the finisher the killer has equipped picks the move.
local M = {}

-- off: how far from the victim the killer ends up; conv: when the posed victim turns into a ragdoll
M.LIST = {
	{ id = "spine", name = "SPINE RIP", dur = 4.3, off = 30, conv = 3.55 },
	{ id = "halve", name = "HALVED", dur = 3.9, off = 46, conv = 2.7 },
	{ id = "jaw", name = "JAW BREAKER", dur = 4.6, off = 28, conv = 3.45 },
	{ id = "cleave", name = "CLEAVED", dur = 4.1, off = 40, conv = 99 },
	{ id = "heart", name = "HEART RIPPER", dur = 4.1, off = 30, conv = 2.85 },
	{ id = "stomp", name = "CURB STOMP", dur = 3.9, off = 50, conv = 2.75 },
	{ id = "decap", name = "DECAPITATED", dur = 4.0, off = 44, conv = 2.6 },
	{ id = "exec", name = "EXECUTED", dur = 4.2, off = 34, conv = 3.0 },
	{ id = "impale", name = "IMPALED", dur = 4.4, off = 40, conv = 3.1 },
	{ id = "armrip", name = "DISARMED", dur = 4.4, off = 26, conv = 3.4 },
	{ id = "snap", name = "NECK SNAP", dur = 3.6, off = 22, conv = 2.5 },
	{ id = "gut", name = "EVISCERATED", dur = 4.4, off = 26, conv = 3.3 },
}

-- the move is the finisher equipped (Cosmetics.FINISHERS has the same order)
function M.choose(_, fin)
	fin = tonumber(fin) or 1
	if fin < 1 or fin > #M.LIST then
		fin = 1
	end
	return fin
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

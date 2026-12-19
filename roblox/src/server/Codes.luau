-- Promo codes players can redeem from the CODES button for free coins.
-- These live on the server only, so nobody can dig them out of the game files.
--
-- To add a code: copy a line, change the code and the reward, then push.
--   coins   = coins to give
--   expires = optional "YYYY-MM-DD" (the code stops working at the start of that day, UTC)
-- Codes are not case sensitive. Each player can use each code once.

return {
	RUMBLE = { coins = 500 },
	LAUNCH = { coins = 300, expires = "2027-02-01" },
	RAGDOLL = { coins = 250 },
	SHORTS = { coins = 200 },
}

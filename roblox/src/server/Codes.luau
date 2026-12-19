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
	-- one code per YouTube Short, so the use counts show which video brings players in
	-- (counts: DataStoreService:GetDataStore("RagdollRumble_Codes_v1"):GetAsync("BETRAYAL") in Studio's command bar)
	BETRAYAL = { coins = 250 }, -- Short 1: "Trust me bro"
	DUMBEST = { coins = 250 }, -- Short 2: ranking my dumbest deaths
	SMARTAI = { coins = 250 }, -- Short 3: the AI is getting too smart
	CLUTCH = { coins = 250 }, -- Short 4: the 1 HP boss clutch
	NOGRAVITY = { coins = 250 }, -- Short 5: breaking physics in Sandbox
	DEVLOSES = { coins = 250 }, -- Short 6: I made this game and I still lose
}

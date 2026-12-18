--!nocheck
-- Robux purchases. Create these on create.roblox.com (your game > Monetization), then paste each ID here.
-- An ID of 0 hides that button in the shop, so the game works before you set them up.
return {
	-- Game passes (bought once, kept forever)
	VIP = { id = 0, robux = 199, name = "VIP", desc = "2x coins forever, a gold VIP tag, and VIP-only hat, colours, outfit, shoes, trail and finisher." },
	FINISHERS = { id = 0, robux = 249, name = "All Finishers", desc = "Unlocks every finisher, including future ones." },
	COLOURS = { id = 0, robux = 149, name = "All Colours", desc = "Unlocks every colour you can buy with coins." },
	-- Developer products (can be bought again)
	COINS = {
		{ id = 0, robux = 25, coins = 500, name = "Pouch of Coins" },
		{ id = 0, robux = 75, coins = 1800, name = "Bag of Coins" },
		{ id = 0, robux = 200, coins = 6000, name = "Chest of Coins" },
		{ id = 0, robux = 450, coins = 15000, name = "Vault of Coins" },
	},
}

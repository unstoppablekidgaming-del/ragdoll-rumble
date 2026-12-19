--!nocheck
-- Robux purchases. Create these on create.roblox.com (your game > Monetization), then paste each ID here.
-- An ID of 0 hides that button in the shop, so the game works before you set them up.
return {
	-- Game passes (bought once, kept forever)
	VIP = {
		id = 2129467033,
		robux = 199,
		name = "VIP",
		desc = "2x coins forever, a gold VIP tag, and VIP-only hat, colours, outfit, shoes, trail and finisher.",
	},
	FINISHERS = { id = 2132450814, robux = 249, name = "All Finishers", desc = "Unlocks every finisher, including future ones." },
	COLOURS = { id = 2128831007, robux = 149, name = "All Colours", desc = "Unlocks every colour you can buy with coins." },
	SEASON = {
		id = 0, -- TODO: create a 99 Robux game pass named "Season Pass" and paste its ID here
		robux = 99,
		name = "Season Pass",
		desc = "Unlocks the premium track: a reward on all 40 tiers (the free track gets 10). Season-only colours, hoods, cloaks, boots and trails.",
	},
	-- Developer products (can be bought again)
	-- Donations: create one developer product per amount (named e.g. "Donate 10") and paste each ID here.
	DONATE = {
		{ id = 3747882547, robux = 1 },
		{ id = 3747883318, robux = 10 },
		{ id = 3747882854, robux = 50 },
		{ id = 3747882955, robux = 100 },
		{ id = 3747883067, robux = 500 },
		{ id = 3747883193, robux = 1000 },
	},
	COINS = {
		{ id = 3747743719, robux = 25, coins = 500, name = "Pouch of Coins" },
		{ id = 3747743912, robux = 75, coins = 1800, name = "Bag of Coins" },
		{ id = 3747744073, robux = 200, coins = 6000, name = "Chest of Coins" },
		{ id = 3747744237, robux = 450, coins = 15000, name = "Vault of Coins" },
	},
}

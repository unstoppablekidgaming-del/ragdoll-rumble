--!nocheck
-- Every cosmetic in the Roblox version: hats, outfits, shoes, paints (colours), trails and finishers.
-- Names match the web version. Prices are in coins (earned by playing). vip = VIP game pass only.
-- Shapes are drawn around the head (hats), the spine (outfits) or the feet (shoes) in web pixels:
--   x = forward (the way the fighter faces), y = down, z = toward the camera. size = {w, h, depth}.
local C = {}

-- shape helpers: B = block, S = sphere, Y = cylinder lying along x, W = wedge, N = neon block
local function B(x, y, w, h, col, rot, z, d)
	return { "B", x, y, w, h, col, rot or 0, z or 0, d or 18 }
end
local function S(x, y, r, col, z)
	return { "S", x, y, r * 2, r * 2, col, 0, z or 0, r * 2 }
end
local function Y(x, y, len, dia, col, rot, z)
	return { "Y", x, y, len, dia, col, rot or 0, z or 0, dia }
end
local function W(x, y, w, h, col, rot, z, d)
	return { "W", x, y, w, h, col, rot or 0, z or 0, d or 18 }
end
local function N(x, y, w, h, col, rot, z, d)
	return { "N", x, y, w, h, col, rot or 0, z or 0, d or 18 }
end
C.shape = { B = B, S = S, Y = Y, W = W, N = N }

-- "body" in a colour means the fighter's own paint
C.HATS = {
	{ n = "Cap", p = 0, parts = { B(0, -6, 21, 8, "body"), B(9, -3, 12, 3, "body") } },
	{ n = "Beanie", p = 0, parts = { B(0, -6, 22, 10, "#3a3d46"), S(0, -13, 3, "#ff3c3c") } },
	{ n = "Top Hat", p = 0, parts = { B(0, -9, 26, 3, "#1b1b22"), B(0, -18, 16, 16, "#1b1b22"), B(0, -12, 16, 3, "#c8303a") } },
	{ n = "Cowboy", p = 0, parts = { B(0, -8, 34, 3, "#8a5a2e"), B(0, -14, 18, 10, "#8a5a2e") } },
	{ n = "Party Hat", p = 0, parts = { W(0, -17, 14, 20, "#3d8cff"), S(0, -28, 2.5, "#ffd23a") } },
	{ n = "Tiara", p = 0, parts = { B(0, -9, 20, 3, "#ffd23a"), W(0, -14, 6, 8, "#ffd23a"), S(0, -12, 1.6, "#ff3c8a", 6) } },
	{ n = "Viking", p = 0, parts = { B(0, -6, 23, 9, "#9aa3ad"), W(-12, -14, 5, 12, "#eee6cc", -30), W(12, -14, 5, 12, "#eee6cc", 30) } },
	{ n = "Chef", p = 0, parts = { B(0, -10, 17, 6, "#ffffff"), S(-4, -17, 6, "#ffffff"), S(4, -17, 6, "#ffffff") } },
	{ n = "Wizard", p = 0, parts = { B(0, -8, 30, 3, "#4a2f8a"), W(0, -20, 16, 22, "#4a2f8a", -8), S(2, -18, 1.8, "#ffd23a", 6) } },
	{ n = "Headband", p = 0, parts = { B(0, -3, 21, 4, "#ff3c3c"), B(-12, -1, 6, 3, "#ff3c3c", 25) } },
	{ n = "Bunny Ears", p = 0, parts = { B(-4, -18, 5, 16, "#f2f2f2", -10), B(4, -18, 5, 16, "#f2f2f2", 10) } },
	{ n = "Cat Ears", p = 0, parts = { W(-6, -11, 7, 8, "body"), W(6, -11, 7, 8, "body") } },
	{ n = "Propeller", p = 0, parts = { B(0, -6, 21, 8, "#3d8cff"), Y(0, -12, 4, 2, "#ffd23a", 90), B(0, -14, 22, 2, "#ff3c3c") } },
	{ n = "Halo", p = 0, parts = { N(0, -19, 20, 2, "#fff6a0") } },
	{ n = "Horns", p = 0, parts = { W(-8, -11, 5, 10, "#d8d0c0", -25), W(8, -11, 5, 10, "#d8d0c0", 25) } },
	{ n = "Pirate", p = 0, parts = { B(0, -10, 30, 7, "#1b1b22"), S(0, -11, 2.4, "#f2f2f2", 9) } },
	{ n = "Hard Hat", p = 0, parts = { B(0, -6, 23, 9, "#ffc81e"), B(0, -2, 28, 2, "#ffc81e") } },
	{ n = "Beret", p = 0, parts = { B(-2, -8, 24, 5, "#c8303a", -6) } },
	{ n = "Mohawk", p = 0, parts = { B(-2, -13, 4, 9, "#ff3c8a"), B(3, -14, 4, 11, "#ff3c8a"), B(-6, -11, 4, 7, "#ff3c8a") } },
	{ n = "Fez", p = 0, parts = { B(0, -13, 12, 12, "#b8262f"), Y(5, -15, 6, 1.4, "#1b1b22", -60) } },
	-- new in this update (also added to the web version)
	{
		n = "Crown",
		p = 900,
		parts = {
			B(0, -10, 20, 6, "#ffd23a"),
			W(-7, -16, 5, 7, "#ffd23a"),
			W(0, -17, 5, 8, "#ffd23a"),
			W(7, -16, 5, 7, "#ffd23a"),
			S(0, -10, 1.8, "#ff3c3c", 8),
		},
	},
	{ n = "Ninja Mask", p = 250, parts = { B(0, -1, 22, 7, "#1b1b22"), B(-12, 1, 8, 3, "#c8303a", 25) } },
	{ n = "Astronaut", p = 600, parts = { S(0, 0, 13, "#eef2f6", -2), B(5, 0, 12, 10, "#2a3a6a", 0, 4, 6) } },
	{
		n = "Antlers",
		p = 300,
		parts = { B(-7, -14, 3, 12, "#8a5a2e", -20), B(-11, -17, 3, 6, "#8a5a2e", -70), B(7, -14, 3, 12, "#8a5a2e", 20), B(11, -17, 3, 6, "#8a5a2e", 70) },
	},
	{ n = "Santa Hat", p = 300, parts = { B(0, -6, 23, 4, "#ffffff"), W(-3, -13, 18, 12, "#d8182e", -25), S(-10, -17, 3, "#ffffff") } },
	{ n = "Pumpkin", p = 450, parts = { S(0, -1, 13, "#ff8a1a", -1), B(0, -14, 3, 4, "#4a8a2a"), W(5, -3, 4, 4, "#1b1b22", 0, 12, 2) } },
	{ n = "Sombrero", p = 350, parts = { B(0, -8, 42, 3, "#e0b450"), B(0, -14, 16, 10, "#e0b450"), B(0, -10, 16, 2, "#c8303a") } },
	{ n = "Grad Cap", p = 300, parts = { B(0, -7, 18, 6, "#1b1b22"), B(0, -11, 26, 2, "#1b1b22"), B(-10, -6, 1.5, 9, "#ffd23a") } },
	{ n = "Headphones", p = 350, parts = { B(0, -11, 23, 3, "#1b1b22"), B(0, 0, 6, 10, "#ff3c3c", 0, 10, 4), B(0, 0, 6, 10, "#ff3c3c", 0, -10, 4) } },
	{ n = "Afro", p = 300, parts = { S(0, -6, 15, "#2a1a10", -3) } },
	{
		n = "Samurai",
		p = 650,
		parts = { B(0, -7, 24, 9, "#3a2a2a"), W(-6, -16, 4, 10, "#ffd23a", -35), W(6, -16, 4, 10, "#ffd23a", 35), B(0, -2, 30, 3, "#3a2a2a") },
	},
	{ n = "Traffic Cone", p = 250, parts = { W(0, -17, 16, 22, "#ff7a1a"), B(0, -13, 11, 3, "#ffffff"), B(0, -7, 22, 3, "#ff7a1a") } },
	{ n = "Flower Crown", p = 300, parts = { S(-8, -9, 3, "#ff6bd0"), S(-3, -11, 3, "#ffd23a"), S(3, -11, 3, "#7ac8ff"), S(8, -9, 3, "#ff3c3c") } },
	{ n = "Bucket", p = 150, parts = { B(0, -11, 20, 13, "#9aa3ad") } },
	{ n = "Unicorn Horn", p = 500, parts = { W(4, -18, 5, 14, "#ffe6f8", 18), N(4, -18, 1, 12, "#ff9af0", 18, 1, 2) } },
	{ n = "Golden Halo", p = 0, vip = true, parts = { N(0, -19, 22, 3, "#ffd23a"), N(0, -19, 14, 1, "#fff6a0", 0, 2, 2) } },
	{ n = "Flame Head", p = 0, vip = true, parts = { N(0, -10, 14, 12, "#ff6a1a"), N(-4, -16, 6, 8, "#ffd23a", -15), N(4, -18, 6, 10, "#ffb347", 15) } },
}

-- outfits sit along the spine (neck to hip, about 25 px)
C.TOPS = {
	{ n = "Plain", p = 0, col = nil },
	{ n = "T-Shirt", p = 0, col = "#f2f2f2" },
	{ n = "Hoodie", p = 0, col = "#5a6170", wide = 1.15 },
	{ n = "Tank Top", p = 0, col = "#ffffff", wide = 0.8 },
	{ n = "Suit", p = 0, col = "#2b2f3a", acc = "#f2f2f2" },
	{ n = "Tuxedo", p = 0, col = "#15151c", acc = "#f2f2f2", bow = "#1b1b22" },
	{ n = "Cape", p = 0, cape = "#c8303a" },
	{ n = "Scarf", p = 0, scarf = "#ff3c3c" },
	{ n = "Vest", p = 0, col = "#8a5a2e" },
	{ n = "Armour", p = 0, col = "#a8b0ba", wide = 1.2, acc = "#6a7380" },
	{ n = "Jersey", p = 0, col = "body", acc = "#ffffff" },
	{ n = "Stripes", p = 0, col = "#f2f2f2", stripe = "#1b1b22" },
	{ n = "Overalls", p = 0, col = "#3a64b8", acc = "#f2f2f2" },
	{ n = "Robe", p = 0, col = "#6a3aa8", long = 16 },
	{ n = "Lab Coat", p = 0, col = "#f8f8f8", long = 12 },
	{ n = "Poncho", p = 0, col = "#c87a2e", wide = 1.4, stripe = "#3a8a5a" },
	{ n = "Bandolier", p = 0, sash = "#5a3a1e" },
	{ n = "Leather Jacket", p = 0, col = "#1e1e24", acc = "#9aa3ad" },
	{ n = "Life Vest", p = 0, col = "#ff7a1a", wide = 1.2 },
	{ n = "Bow Tie", p = 0, bow = "#ff3c3c" },
	{ n = "Karate Gi", p = 0, col = "#f8f8f8", belt = "#1b1b22" },
	{ n = "Camo", p = 150, col = "#5a6a3a", stripe = "#3a4426" },
	{ n = "Hawaiian", p = 150, col = "#ff7a3a", acc = "#ffe14a" },
	{ n = "Ninja", p = 250, col = "#1b1b22", belt = "#c8303a" },
	{ n = "Space Suit", p = 350, col = "#eef2f6", wide = 1.25, acc = "#3d8cff" },
	{ n = "Police", p = 200, col = "#1e3a78", acc = "#ffd23a" },
	{ n = "Firefighter", p = 250, col = "#c8b020", stripe = "#e0e0e0" },
	{ n = "Scrubs", p = 150, col = "#3ac8b0" },
	{ n = "Biker Vest", p = 200, col = "#2a2224", acc = "#c0c4cc" },
	{ n = "Royal Robe", p = 600, col = "#8a1a3a", cape = "#8a1a3a", acc = "#f2f2f2" },
	{ n = "Knight Tabard", p = 450, col = "#a8b0ba", acc = "#3a64b8" },
	{ n = "Sailor", p = 200, col = "#f2f2f2", acc = "#1e3a78" },
	{ n = "Referee", p = 200, col = "#f2f2f2", stripe = "#1b1b22" },
	{ n = "Raincoat", p = 250, col = "#ffd23a", long = 10 },
	{ n = "Puffer Jacket", p = 300, col = "#ff5a3c", wide = 1.35 },
	{ n = "Gold Chain", p = 400, chain = "#ffd23a" },
	{ n = "Tie-Dye", p = 250, col = "#ff6bd0", acc = "#4dd0ff" },
	{ n = "Skeleton", p = 350, col = "#15151c", stripe = "#f2f2f2" },
	{ n = "Superhero", p = 600, col = "#3d8cff", cape = "#ff3c3c", acc = "#ffd23a" },
	{ n = "Prisoner", p = 200, col = "#ff8a2e" },
	{ n = "Mech Armour", p = 750, col = "#5a606b", wide = 1.35, acc = "#2ef4ff" },
	-- new in this update
	{ n = "Pajamas", p = 200, col = "#7ac8ff", stripe = "#f2f2f2" },
	{ n = "Tracksuit", p = 250, col = "#c8303a", stripe = "#ffffff" },
	{ n = "Denim Jacket", p = 300, col = "#3a64b8", acc = "#2a4a88" },
	{ n = "Varsity Jacket", p = 400, col = "#8a1a3a", acc = "#f2f2f2" },
	{ n = "Hazmat Suit", p = 450, col = "#ffd23a", wide = 1.3, acc = "#1b1b22" },
	{ n = "Pirate Coat", p = 500, col = "#5a1a1a", long = 12, acc = "#ffd23a" },
	{ n = "Samurai Armour", p = 700, col = "#3a2a2a", wide = 1.3, acc = "#c8303a" },
	{ n = "Lifeguard", p = 200, col = "#ff3c3c", acc = "#ffffff" },
	{ n = "Wizard Cloak", p = 550, col = "#2a1a5a", cape = "#2a1a5a", acc = "#ffd23a" },
	{ n = "Neon Suit", p = 0, vip = true, col = "#15121e", glow = "#2ef4ff" },
}

C.SHOES = {
	{ n = "Bare", p = 0, col = nil },
	{ n = "Sneakers", p = 0, col = "#f2f2f2" },
	{ n = "Boots", p = 0, col = "#5a3a1e", tall = 1 },
	{ n = "High-Tops", p = 0, col = "#c8303a", tall = 1 },
	{ n = "Flippers", p = 0, col = "#3ad0a0", long = 1.8 },
	{ n = "Roller Skates", p = 0, col = "#ff7cc8", wheels = true },
	{ n = "Slippers", p = 0, col = "#ff9ac8" },
	{ n = "Cowboy Boots", p = 0, col = "#8a5a2e", tall = 1.4 },
	{ n = "Clogs", p = 0, col = "#ffc81e" },
	{ n = "Rocket Boots", p = 0, col = "#9aa3ad", flame = true, tall = 1 },
	{ n = "Skis", p = 0, col = "#3d8cff", long = 2.2 },
	{ n = "Sandals", p = 0, col = "#8a5a2e", flat = true },
	{ n = "Socks", p = 0, col = "#f2f2f2", tall = 1 },
	{ n = "Bunny Slippers", p = 0, col = "#f2f2f2", ears = true },
	{ n = "Steel Toes", p = 0, col = "#3a2412" },
	{ n = "Moon Boots", p = 0, col = "#eef2f6", tall = 1.5 },
	{ n = "Platforms", p = 0, col = "#ff3c8a", tall = 0.6 },
	{ n = "Wooden Sandals", p = 0, col = "#b88a4a", flat = true },
	{ n = "Cleats", p = 0, col = "#1b1b22" },
	{ n = "Snowshoes", p = 0, col = "#5a3a1e", long = 1.9 },
	{ n = "Gold Kicks", p = 0, col = "#ffc81e" },
	-- new
	{ n = "Clown Shoes", p = 250, col = "#ff3c3c", long = 2 },
	{ n = "Ninja Tabi", p = 200, col = "#1b1b22" },
	{ n = "Ice Skates", p = 300, col = "#f2f2f2", blade = true, tall = 1 },
	{ n = "Hover Boots", p = 0, vip = true, col = "#2ef4ff", glow = true, tall = 1 },
}

-- paints: the fighter's colour (and blood colour). The first 8 are free.
C.PAINTS = {
	{ n = "Yellow", c = "#ffc81e", p = 0 },
	{ n = "Blue", c = "#3d8cff", p = 0 },
	{ n = "Red", c = "#ff3c3c", p = 0 },
	{ n = "Green", c = "#4ccf3a", p = 0 },
	{ n = "Purple", c = "#b56bff", p = 0 },
	{ n = "Orange", c = "#ff9a2e", p = 0 },
	{ n = "Pink", c = "#ff6bd0", p = 0 },
	{ n = "White", c = "#eef2f6", p = 0 },
	{ n = "Crimson", c = "#d8182e", p = 120 },
	{ n = "Mint", c = "#5af0b4", p = 120 },
	{ n = "Sky", c = "#7ac8ff", p = 120 },
	{ n = "Hot Pink", c = "#ff2e9a", p = 150 },
	{ n = "Lime", c = "#a8ff2e", p = 150 },
	{ n = "Charcoal", c = "#3a3d46", p = 150 },
	{ n = "Ruby", c = "#b3123a", p = 180 },
	{ n = "Emerald", c = "#14a85a", p = 180 },
	{ n = "Sapphire", c = "#1f4fd1", p = 180 },
	{ n = "Amethyst", c = "#7a3ad1", p = 180 },
	{ n = "Peach", c = "#ffb08a", p = 150 },
	{ n = "Lavender", c = "#c8a8ff", p = 150 },
	{ n = "Teal", c = "#1fb8b0", p = 150 },
	{ n = "Coral", c = "#ff6a5a", p = 150 },
	{ n = "Bone", c = "#e8e0c8", p = 150 },
	{ n = "Midnight", c = "#1c2448", p = 200 },
	{ n = "Bubblegum", c = "#ff9ad8", p = 200 },
	{ n = "Gold", c = "#ffcc33", glow = "#ffd23a", p = 450 },
	{ n = "Neon Cyan", c = "#2ef4ff", glow = "#2ef4ff", p = 400 },
	{ n = "Toxic", c = "#7dff2e", glow = "#7dff2e", p = 400 },
	{ n = "Shadow", c = "#15121e", glow = "#8a4dff", p = 550 },
	{ n = "Ice", c = "#bff4ff", glow = "#9ef0ff", p = 500 },
	{ n = "Void", c = "#0a0a10", glow = "#ff2e6a", p = 650 },
	{ n = "Chrome", c = "#c8ccd4", anim = "chrome", p = 600 },
	{ n = "Lava", c = "#ff5a1a", anim = "lava", glow = "#ff5a1a", p = 700 },
	{ n = "Sunset", c = "#ff7a5a", anim = "sunset", p = 700 },
	{ n = "Aurora", c = "#5af0b4", anim = "aurora", glow = "#5af0ff", p = 850 },
	{ n = "Rainbow", c = "#ff3c3c", anim = "rainbow", p = 800 },
	{ n = "Galaxy", c = "#6a3ad1", anim = "galaxy", glow = "#b56bff", p = 900 },
	{ n = "Plasma", c = "#ff2ef4", anim = "plasma", glow = "#ff2ef4", p = 0, vip = true },
	{ n = "Diamond", c = "#e8fbff", anim = "chrome", glow = "#ffffff", p = 0, vip = true },
}

C.TRAILS = {
	{ n = "None", p = 0 },
	{ n = "Dust", c = "#d8d0c0", p = 0 },
	{ n = "Speed Lines", c = "#ffffff", p = 150 },
	{ n = "Sparks", c = "#ffd27a", p = 250, glow = true },
	{ n = "Bubbles", c = "#9ae0ff", p = 250 },
	{ n = "Hearts", c = "#ff4b8a", p = 300 },
	{ n = "Fire", c = "#ff7a1a", p = 400, glow = true },
	{ n = "Frost", c = "#bff4ff", p = 400, glow = true },
	{ n = "Notes", c = "#ffd23a", p = 350 },
	{ n = "Leaves", c = "#6ac83a", p = 250 },
	{ n = "Pixels", c = "rainbow", p = 450 },
	{ n = "Lightning", c = "#9fe8ff", p = 550, glow = true },
	{ n = "Paint Drip", c = "body", p = 300 },
	{ n = "Stardust", c = "#fff6a0", p = 0, vip = true, glow = true },
}

-- finishers: a close-up cutscene on the last kill of a round (the same six as the web version)
C.FINISHERS = {
	{ n = "Spine Rip", p = 0, cine = "spine" },
	{ n = "Halved", p = 400, cine = "halve" },
	{ n = "Jaw Breaker", p = 600, cine = "jaw" },
	{ n = "Cleaved", p = 500, cine = "cleave" },
	{ n = "Heart Ripper", p = 550, cine = "heart" },
	{ n = "Curb Stomp", p = 350, cine = "stomp" },
	{ n = "Decapitate", p = 650, cine = "decap" },
	{ n = "Execution", p = 700, cine = "exec" },
	{ n = "Impale", p = 750, cine = "impale" },
	{ n = "Arm Rip", p = 600, cine = "armrip" },
	{ n = "Neck Snap", p = 300, cine = "snap" },
	{ n = "Eviscerate", p = 800, cine = "gut" },
}
-- finishers from before the cutscenes: owners get the cutscene that replaces each one
C.OLD_FIN = {
	Thunderclap = "Halved",
	["Firework Show"] = "Jaw Breaker",
	["Black Hole"] = "Cleaved",
	["Confetti Storm"] = "Heart Ripper",
	["Spirit Rise"] = "Curb Stomp",
	["Ice Shatter"] = "Halved",
	["Inferno Pillar"] = "Jaw Breaker",
	["Gold Rush"] = "Cleaved",
	["Orbital Strike"] = "Heart Ripper",
	["Pixel Delete"] = "Curb Stomp",
	["Galaxy Swirl"] = "Jaw Breaker",
	Meteor = "Cleaved",
	["Blood Geyser"] = "Heart Ripper",
	["Paint Bomb"] = "Curb Stomp",
	Spotlight = "Halved",
	["Disco Fever"] = "Jaw Breaker",
	Heartbreak = "Heart Ripper",
	Tornado = "Cleaved",
	["Rocket Ride"] = "Curb Stomp",
	Shockwave = "Curb Stomp",
	["Royal Decree"] = "Spine Rip",
	None = "Spine Rip",
}

---------------------------------------------------------------- Season 1 + item shop update
-- New items are appended (never inserted) so saved indexes stay the same.
-- season = true: only from the Season Pass (cannot be bought). Everything else with a price can be
-- bought in the locker at full price, or in the rotating Item Shop (featured items are on sale).
local function addAll(list, items)
	for _, it in items do
		table.insert(list, it)
	end
end
addAll(C.HATS, {
	{ n = "Space Helmet", p = 700, parts = { S(0, -1, 14, "#dfe6ee", -2), B(6, -1, 12, 11, "#ff9a2e", 0, 5, 5) } },
	{ n = "Knight Helm", p = 650, parts = { B(0, -4, 24, 18, "#a8b0ba"), B(6, -3, 4, 10, "#1b1b22", 0, 9, 2), W(0, -16, 4, 8, "#c8303a") } },
	{ n = "Ushanka", p = 300, parts = { B(0, -8, 26, 10, "#6a4a2e"), B(-12, 0, 6, 12, "#6a4a2e"), B(12, 0, 6, 12, "#6a4a2e") } },
	{ n = "Bowler", p = 250, parts = { B(0, -8, 28, 2, "#1b1b22"), S(0, -12, 8, "#1b1b22") } },
	{
		n = "Jester",
		p = 450,
		parts = { W(-8, -16, 8, 14, "#c8303a", -35), W(8, -16, 8, 14, "#3d8cff", 35), S(-13, -22, 2.5, "#ffd23a"), S(13, -22, 2.5, "#ffd23a") },
	},
	{ n = "Pilot Goggles", p = 300, parts = { B(0, -6, 22, 7, "#6a4a2e"), S(4, -4, 3.5, "#9ef0ff", 9), S(-4, -4, 3.5, "#9ef0ff", 9) } },
	{ n = "Bandana", p = 150, parts = { B(0, -5, 22, 7, "#c8303a"), B(-12, -2, 7, 3, "#c8303a", 30) } },
	{ n = "Snorkel", p = 200, parts = { B(4, -2, 18, 6, "#ffd23a"), Y(-8, -10, 14, 2.5, "#ff7a1a", 90) } },
	{ n = "Shark Fin", p = 400, parts = { W(-2, -16, 10, 14, "#7a8a9a", -20) } },
	{ n = "Ice Crown", p = 750, parts = { B(0, -10, 20, 5, "#bff4ff"), N(-7, -16, 3, 8, "#9ef0ff"), N(0, -17, 3, 10, "#9ef0ff"), N(7, -16, 3, 8, "#9ef0ff") } },
	{ n = "Toaster", p = 350, parts = { B(0, -11, 20, 12, "#c8ccd4"), B(-3, -18, 3, 3, "#d8b070"), B(3, -18, 3, 3, "#d8b070") } },
	{ n = "Mushroom", p = 300, parts = { S(0, -10, 13, "#d8182e", -6), S(-5, -15, 2.5, "#ffffff", 4), S(5, -14, 2, "#ffffff", 4) } },
	{ n = "Graduation Wreath", p = 250, parts = { S(-8, -8, 3, "#4a8a2a"), S(-3, -10, 3, "#5a9a3a"), S(3, -10, 3, "#4a8a2a"), S(8, -8, 3, "#5a9a3a") } },
	{ n = "Rubber Duck", p = 450, parts = { S(0, -14, 7, "#ffd23a"), S(4, -20, 5, "#ffd23a"), B(9, -19, 5, 3, "#ff7a1a") } },
	-- season exclusives
	{ n = "Blood Moon Hood", p = 0, season = true, parts = { B(0, -4, 26, 20, "#3a0a12"), W(0, -16, 18, 10, "#3a0a12"), N(6, -3, 6, 2, "#ff2e3a", 0, 9, 2) } },
	{ n = "Reaper Cowl", p = 0, season = true, parts = { B(0, -3, 28, 22, "#15121e"), W(0, -17, 20, 12, "#15121e"), N(6, -3, 3, 2, "#9a4dff", 0, 10, 2) } },
	{
		n = "Demon Horns",
		p = 0,
		season = true,
		parts = { W(-9, -14, 6, 14, "#8a0a1a", -30), W(9, -14, 6, 14, "#8a0a1a", 30), N(-12, -21, 2, 3, "#ff5a1a"), N(12, -21, 2, 3, "#ff5a1a") },
	},
	{
		n = "Bone Crown",
		p = 0,
		season = true,
		parts = {
			B(0, -10, 20, 5, "#e8e0c8"),
			W(-7, -16, 4, 8, "#e8e0c8"),
			W(0, -18, 4, 10, "#e8e0c8"),
			W(7, -16, 4, 8, "#e8e0c8"),
			S(0, -10, 2, "#ff2e3a", 8),
		},
	},
	{
		n = "Plague Mask",
		p = 0,
		season = true,
		parts = { B(0, -7, 26, 4, "#1b1b22"), B(0, -12, 16, 8, "#1b1b22"), W(12, -1, 14, 6, "#e8e0c8", -90), S(5, -3, 2.5, "#ffd23a", 9) },
	},
	{ n = "Inferno Halo", p = 0, season = true, parts = { N(0, -19, 24, 3, "#ff5a1a"), N(0, -19, 16, 2, "#ffd23a", 0, 2, 2) } },
	{ n = "Vampire Collar", p = 0, season = true, parts = { W(-10, 8, 8, 12, "#8a0a1a", -20), W(10, 8, 8, 12, "#8a0a1a", 20) } },
	{ n = "Skull Mask", p = 0, season = true, parts = { S(0, 0, 12, "#e8e0c8", 1), S(4, -2, 2.5, "#15121e", 10), S(-4, -2, 2.5, "#15121e", 10) } },
	{ n = "Moonlit Visor", p = 0, season = true, parts = { B(4, -3, 20, 6, "#15121e"), N(6, -3, 16, 2, "#ff2e3a", 0, 9, 2) } },
	{ n = "Eclipse Crown", p = 0, season = true, parts = { B(0, -10, 22, 6, "#15121e"), N(0, -18, 12, 12, "#ff2e3a"), S(0, -18, 4, "#0a0a10", 4) } },
})
addAll(C.TOPS, {
	{ n = "Kimono", p = 450, col = "#c8303a", long = 10, belt = "#ffd23a" },
	{ n = "Bomber Jacket", p = 350, col = "#4a5a3a", acc = "#c87a2e", wide = 1.2 },
	{ n = "Chef Coat", p = 250, col = "#f8f8f8", acc = "#1b1b22" },
	{ n = "Trench Coat", p = 450, col = "#8a6a4a", long = 16, acc = "#5a4a3a" },
	{ n = "Racing Suit", p = 400, col = "#ff3c3c", stripe = "#ffffff", acc = "#1b1b22" },
	{ n = "Diver Suit", p = 350, col = "#1b1b22", stripe = "#ffd23a" },
	{ n = "Cheerleader", p = 300, col = "#ff3c8a", acc = "#ffffff" },
	{ n = "Rocker Tee", p = 200, col = "#1b1b22", acc = "#ff3c3c" },
	{ n = "Lumberjack", p = 250, col = "#c8303a", stripe = "#1b1b22" },
	{ n = "Gold Armour", p = 900, col = "#ffcc33", wide = 1.25, acc = "#c89a1a" },
	{ n = "Ice Armour", p = 850, col = "#bff4ff", wide = 1.25, glow = "#9ef0ff" },
	{ n = "Astronaut Pack", p = 600, col = "#eef2f6", wide = 1.3, acc = "#ff9a2e" },
	-- season exclusives
	{ n = "Blood Moon Cloak", p = 0, season = true, col = "#3a0a12", cape = "#5a0a1a", acc = "#ff2e3a" },
	{ n = "Reaper Robe", p = 0, season = true, col = "#15121e", long = 18, glow = "#9a4dff" },
	{ n = "Bone Armour", p = 0, season = true, col = "#e8e0c8", wide = 1.25, stripe = "#3a2a2a" },
	{ n = "Hellfire Suit", p = 0, season = true, col = "#2a0a0a", glow = "#ff5a1a", acc = "#ffd23a" },
	{ n = "Vampire Coat", p = 0, season = true, col = "#15121e", cape = "#8a0a1a", acc = "#f2f2f2" },
	{ n = "Plague Coat", p = 0, season = true, col = "#1b1b22", long = 16, belt = "#6a4a2e" },
	{ n = "Werewolf Fur", p = 0, season = true, col = "#5a4a3a", wide = 1.35, stripe = "#3a2a1e" },
	{ n = "Eclipse Armour", p = 0, season = true, col = "#0a0a10", wide = 1.3, glow = "#ff2e3a" },
})
addAll(C.SHOES, {
	{ n = "Flip Flops", p = 100, col = "#3d8cff", flat = true },
	{ n = "Combat Boots", p = 300, col = "#3a3d2a", tall = 1.3 },
	{ n = "Ballet Shoes", p = 250, col = "#ffb0d0", flat = true },
	{ n = "Golden Boots", p = 650, col = "#ffcc33", tall = 1.2, glow = true },
	{ n = "Spring Shoes", p = 450, col = "#9aa3ad", tall = 1.6 },
	{ n = "Jet Skates", p = 550, col = "#ff3c3c", wheels = true, flame = true },
	-- season exclusives
	{ n = "Blood Moon Boots", p = 0, season = true, col = "#5a0a1a", tall = 1.3, glow = true },
	{ n = "Bone Feet", p = 0, season = true, col = "#e8e0c8" },
	{ n = "Hellfire Boots", p = 0, season = true, col = "#2a0a0a", flame = true, tall = 1.2 },
})
addAll(C.PAINTS, {
	{ n = "Maroon", c = "#7a1a2a", p = 150 },
	{ n = "Olive", c = "#7a8a3a", p = 150 },
	{ n = "Navy", c = "#1e3a78", p = 150 },
	{ n = "Tan", c = "#d8b48a", p = 120 },
	{ n = "Brown", c = "#7a4a2a", p = 120 },
	{ n = "Slate", c = "#6a7a8a", p = 120 },
	{ n = "Salmon", c = "#ff8a7a", p = 150 },
	{ n = "Lemon", c = "#fff04a", p = 150 },
	{ n = "Forest", c = "#2a6a3a", p = 150 },
	{ n = "Turquoise", c = "#2ae0d0", p = 180 },
	{ n = "Magenta", c = "#e02ad0", p = 180 },
	{ n = "Cobalt", c = "#2a5aff", p = 180 },
	{ n = "Tangerine", c = "#ff7a1a", p = 150 },
	{ n = "Rose", c = "#ff7aa0", p = 150 },
	{ n = "Ash", c = "#9a9aa0", p = 120 },
	{ n = "Ivory", c = "#fff8e0", p = 150 },
	{ n = "Plum", c = "#6a2a6a", p = 180 },
	{ n = "Cherry", c = "#e0103a", p = 200 },
	{ n = "Electric Blue", c = "#2ac8ff", glow = "#2ac8ff", p = 450 },
	{ n = "Radioactive", c = "#c8ff1a", glow = "#c8ff1a", p = 450 },
	{ n = "Hot Magenta", c = "#ff1ac8", glow = "#ff1ac8", p = 450 },
	{ n = "Copper", c = "#c87a4a", anim = "chrome", p = 550 },
	{ n = "Rose Gold", c = "#e8a090", anim = "chrome", glow = "#ffd0c0", p = 650 },
	{ n = "Ocean", c = "#1f8ad1", anim = "aurora", glow = "#5af0ff", p = 750 },
	{ n = "Candy", c = "#ff9ad8", anim = "rainbow", p = 700 },
	{ n = "Nebula", c = "#3a1a8a", anim = "galaxy", glow = "#ff6bd0", p = 900 },
	-- season exclusives
	{ n = "Blood Moon", c = "#8a0a1a", glow = "#ff2e3a", p = 0, season = true },
	{ n = "Bone White", c = "#e8e0c8", p = 0, season = true },
	{ n = "Ectoplasm", c = "#5aff9a", glow = "#5aff9a", p = 0, season = true },
	{ n = "Hellfire", c = "#ff3a1a", anim = "lava", glow = "#ff5a1a", p = 0, season = true },
	{ n = "Midnight Violet", c = "#2a0a4a", glow = "#9a4dff", p = 0, season = true },
	{ n = "Eclipse", c = "#0a0a10", anim = "galaxy", glow = "#ff2e3a", p = 0, season = true },
	{ n = "Wraith", c = "#c8d0e0", anim = "chrome", glow = "#9ef0ff", p = 0, season = true },
	{ n = "Venom", c = "#3aff1a", anim = "plasma", glow = "#3aff1a", p = 0, season = true },
})
addAll(C.TRAILS, {
	{ n = "Embers", c = "#ff7a1a", p = 350, glow = true, fx = "Sparks" },
	{ n = "Confetti", c = "rainbow", p = 400, fx = "Pixels" },
	{ n = "Snow", c = "#ffffff", p = 300, fx = "Frost" },
	{ n = "Ink", c = "#15121e", p = 300, fx = "Paint Drip" },
	{ n = "Gold Dust", c = "#ffd23a", p = 550, glow = true, fx = "Stardust" },
	-- season exclusives
	{ n = "Blood Moon Mist", c = "#ff2e3a", p = 0, season = true, glow = true, fx = "Stardust" },
	{ n = "Soul Fire", c = "#9a4dff", p = 0, season = true, glow = true, fx = "Sparks" },
	{ n = "Bone Dust", c = "#e8e0c8", p = 0, season = true, fx = "Dust" },
	{ n = "Red Lightning", c = "#ff2e3a", p = 0, season = true, glow = true, fx = "Lightning" },
})

C.KINDS = { "hat", "top", "shoe", "paint", "trail", "fin" }
C.LIST = { hat = C.HATS, top = C.TOPS, shoe = C.SHOES, paint = C.PAINTS, trail = C.TRAILS, fin = C.FINISHERS }
C.TITLES = { hat = "HATS", top = "OUTFITS", shoe = "SHOES", paint = "COLOURS", trail = "TRAILS", fin = "FINISHERS" }

-- Season pass: one tier per SEASON.xpPer season XP (earned with normal XP).
-- Premium (the 99 Robux pass) gets a reward on every tier; free gets one every 4th tier (10 vs 40).
C.SEASON = { id = "S1", name = "SEASON 1 · BLOOD MOON", tiers = 40, xpPer = 250, free = {}, prem = {} }
do
	local S = C.SEASON
	local FREE_ITEMS = { { "paint", "Bone White" }, { "hat", "Skull Mask" }, { "trail", "Bone Dust" }, { "shoe", "Bone Feet" }, { "top", "Bone Armour" } }
	local isFree = {}
	for _, f in FREE_ITEMS do
		isFree[f[1] .. "/" .. f[2]] = true
	end
	-- premium items, kinds interleaved so every few tiers brings something different
	local byKind = {}
	for _, kind in { "paint", "hat", "trail", "top", "shoe" } do
		byKind[kind] = {}
		for _, it in C.LIST[kind] do
			if it.season and not isFree[kind .. "/" .. it.n] then
				table.insert(byKind[kind], it.n)
			end
		end
	end
	local prem = {}
	local more = true
	while more do
		more = false
		for _, kind in { "paint", "hat", "top", "trail", "hat", "shoe" } do
			local n = table.remove(byKind[kind], 1)
			if n then
				table.insert(prem, { kind = kind, n = n })
				more = true
			end
		end
	end
	local COIN_TIERS =
		{ [2] = 150, [5] = 200, [9] = 250, [12] = 250, [15] = 300, [19] = 300, [22] = 350, [25] = 400, [29] = 400, [32] = 450, [35] = 500, [38] = 600 }
	for t = 1, S.tiers do
		if COIN_TIERS[t] then
			S.prem[t] = { coins = COIN_TIERS[t] }
		else
			S.prem[t] = table.remove(prem, 1) or { coins = 300 }
		end
		if t % 4 == 0 then
			local k = t / 4
			if k % 2 == 0 then
				local f = FREE_ITEMS[k / 2]
				S.free[t] = { kind = f[1], n = f[2] }
			else
				S.free[t] = { coins = 100 + k * 20 }
			end
		end
	end
end

-- Item Shop: a new set every day (UTC), the same for everyone. Featured items are 25% off.
function C.shopToday(day)
	local pool = {}
	for _, kind in C.KINDS do
		if kind ~= "fin" then
			for _, it in C.LIST[kind] do
				local lvl = false
				for _, r in C.LEVEL_REWARDS do
					if r.kind == kind and r.n == it.n then
						lvl = true
					end
				end
				if (it.p or 0) > 0 and not it.vip and not it.season and not lvl then
					table.insert(pool, { kind = kind, n = it.n, p = it.p })
				end
			end
		end
	end
	local rng = Random.new(day * 7919 + 17)
	for i = #pool, 2, -1 do
		local j = rng:NextInteger(1, i)
		pool[i], pool[j] = pool[j], pool[i]
	end
	-- featured: the two most expensive of the first ten, on sale
	local first = {}
	for i = 1, 10 do
		table.insert(first, pool[i])
	end
	table.sort(first, function(a, b)
		return a.p > b.p
	end)
	local out = { featured = {}, daily = {} }
	local used = {}
	for i = 1, 2 do
		local it = table.clone(first[i])
		it.was = it.p
		it.p = math.floor(it.p * 0.75 / 10) * 10
		table.insert(out.featured, it)
		used[it.kind .. "/" .. it.n] = true
	end
	for _, it in pool do
		if #out.daily >= 8 then
			break
		end
		if not used[it.kind .. "/" .. it.n] then
			table.insert(out.daily, it)
		end
	end
	return out
end

-- free rewards for logging in on consecutive days (day 7 repeats)
C.STREAK = { 50, 75, 100, 125, 150, 200, 400 }
-- every 5 levels unlocks one of these for free (they cannot be bought)
C.LEVEL_REWARDS = {
	{ lv = 5, kind = "trail", n = "Speed Lines" },
	{ lv = 10, kind = "hat", n = "Crown" },
	{ lv = 15, kind = "trail", n = "Sparks" },
	{ lv = 20, kind = "paint", n = "Galaxy" },
	{ lv = 25, kind = "top", n = "Samurai Armour" },
	{ lv = 30, kind = "trail", n = "Lightning" },
}

function C.find(kind, name)
	for i, it in C.LIST[kind] do
		if it.n == name then
			return i, it
		end
	end
	return nil
end

return C

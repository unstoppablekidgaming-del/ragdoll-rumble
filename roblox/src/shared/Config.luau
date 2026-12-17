-- Ragdoll Rumble: shared tuning (moves, weapons, rounds)
local Config = {}

Config.WalkSpeed = 22
Config.JumpHeight = 10
Config.BotFill = 4 -- bots join until there are this many fighters
Config.RoundTime = 120
Config.SpawnInvuln = 1.2

-- unarmed moves. range/height in studs, kx/ky knockback in studs/second
Config.Moves = {
	jab = { dmg = 8, range = 5, height = 5, cd = 0.28, kx = 22, ky = 10, stun = 0.15 },
	kick = { dmg = 12, range = 6, height = 5, cd = 0.5, kx = 60, ky = 32, stun = 0.5, down = 0.5 },
	upper = { dmg = 12, range = 5, height = 6, cd = 0.55, kx = 8, ky = 58, stun = 0.45 },
}

Config.Weapons = {
	pistol = { kind = "gun", name = "Pistol", dmg = 22, cd = 0.3, ammo = 12, range = 300, spread = 0.02, pellets = 1, kx = 22, ky = 8 },
	rifle = { kind = "gun", name = "Rifle", dmg = 11, cd = 0.09, ammo = 30, range = 300, spread = 0.05, pellets = 1, kx = 12, ky = 4, auto = true },
	shotgun = { kind = "gun", name = "Shotgun", dmg = 9, cd = 0.8, ammo = 6, range = 90, spread = 0.16, pellets = 7, kx = 14, ky = 6 },
	katana = { kind = "melee", name = "Katana", dmg = 34, cd = 0.42, range = 8, height = 6, kx = 38, ky = 16, stun = 0.25 },
	bat = { kind = "melee", name = "Bat", dmg = 24, cd = 0.5, range = 7, height = 6, kx = 85, ky = 36, stun = 0.6, down = 0.6 },
}
Config.WeaponList = { "pistol", "rifle", "shotgun", "katana", "bat" }

Config.ThrowDamage = 25
Config.BlockFactor = 0.25 -- damage taken while blocking
Config.ParryWindow = 0.2 -- block this soon before a hit to parry it

return Config

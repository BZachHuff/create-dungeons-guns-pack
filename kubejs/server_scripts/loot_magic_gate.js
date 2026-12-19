// LootJS 2.x (Minecraft 1.20.1 Forge) - Dungeon-Only Magic Gating

LootJS.modifiers(event => {
    if (!Platform.isLoaded('irons_spellbooks')) return

    // 1. Strip Iron's Spells items from surface/village/early-game chests
    const blockedSurfaceTables = [
        /minecraft:chests\/village\/.*/,
        "minecraft:chests/spawn_bonus_chest",
        "minecraft:chests/ruined_portal",
        /minecraft:chests\/shipwreck_.*/
    ]

    for (const table of blockedSurfaceTables) {
        event.addLootTableModifier(table).removeLoot(/^irons_spellbooks:.*/)
    }

    // 2. Reward Arcane Essence & Scrolls inside Dimensional Dungeons
    if (Platform.isLoaded('dimdungeons')) {
        event.addLootTableModifier(/dimdungeons:chests\/.*/)
            .randomChance(0.45)
            .addLoot("irons_spellbooks:arcane_essence")

        event.addLootTableModifier(/dimdungeons:chests\/.*hard.*/)
            .randomChance(0.25)
            .addLoot("irons_spellbooks:scroll")
    }
})

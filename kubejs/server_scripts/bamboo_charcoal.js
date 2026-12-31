// KubeJS 6 (1.20.1 Forge) - Allow smelting Blocks of Bamboo (and Stripped Bamboo Blocks) into Charcoal
// Also works automatically with Create's Encased Fan Bulk Smelting.

ServerEvents.recipes(event => {
    event.smelting('minecraft:charcoal', '#minecraft:bamboo_blocks')
        .xp(0.15)
        .cookingTime(200)
        .id('pack:smelting/bamboo_blocks_to_charcoal')
})

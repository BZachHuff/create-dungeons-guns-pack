// KubeJS 6 (1.20.1 Forge) - Craftable Grass Blocks
// Shapeless: Dirt + Any Seed (#forge:seeds) + Bone Meal -> 1x Grass Block

ServerEvents.recipes(event => {
    event.shapeless('minecraft:grass_block', [
        'minecraft:dirt',
        '#forge:seeds',
        'minecraft:bone_meal'
    ]).id('pack:qol/grass_block_from_dirt')
})

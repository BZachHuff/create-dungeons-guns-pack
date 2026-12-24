// KubeJS 6 (1.20.1 Forge) - Craft Wooden Slabs back into Planks
// 2 matching wooden slabs stacked vertically (one on top of the other) -> 1 plank.
// Moves vanilla Bamboo Mosaic to 2 Bamboo Slabs side-by-side so it remains craftable.

ServerEvents.recipes(event => {
    var woods = [
        'oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak',
        'mangrove', 'cherry', 'bamboo', 'crimson', 'warped'
    ]

    event.remove({ id: 'minecraft:bamboo_mosaic' })
    event.shaped('minecraft:bamboo_mosaic', [
        'SS'
    ], {
        S: 'minecraft:bamboo_slab'
    }).id('pack:qol/bamboo_mosaic_horizontal')

    woods.forEach(wood => {
        event.shaped(`minecraft:${wood}_planks`, [
            'S',
            'S'
        ], {
            S: `minecraft:${wood}_slab`
        }).id(`pack:qol/${wood}_slabs_to_planks`)
    })
})

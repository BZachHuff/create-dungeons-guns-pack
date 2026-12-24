// KubeJS 6 (1.20.1 Forge) - Craft Wooden Slabs back into Planks
// 2 matching wooden slabs placed side-by-side -> 1 plank (avoids conflict with vertical bamboo_mosaic).

ServerEvents.recipes(event => {
    var woods = [
        'oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak',
        'mangrove', 'cherry', 'bamboo', 'crimson', 'warped'
    ]

    woods.forEach(wood => {
        event.shaped(`minecraft:${wood}_planks`, [
            'SS'
        ], {
            S: `minecraft:${wood}_slab`
        }).id(`pack:qol/${wood}_slabs_to_planks`)
    })
})

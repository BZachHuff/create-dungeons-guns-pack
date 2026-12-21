// KubeJS 6 (1.20.1 Forge) - Right-Click Crop Harvesting & Replanting

const CROP_MAX_AGE = {
    'minecraft:wheat': 7,
    'minecraft:carrots': 7,
    'minecraft:potatoes': 7,
    'minecraft:beetroots': 3,
    'minecraft:nether_wart': 3,
    'minecraft:cocoa': 2
}

BlockEvents.rightClicked(event => {
    if (event.hand != 'MAIN_HAND') return

    const blk = event.block
    const maxAge = CROP_MAX_AGE[blk.id]
    if (maxAge === undefined) return

    const props = blk.properties
    if (!props || props.age === undefined) return

    const age = parseInt(props.age)
    if (age < maxAge) return

    event.level.destroyBlock(blk.pos, true, event.player)
    blk.set(blk.id, { age: '0' })
    event.player.swing()
    event.cancel()
})

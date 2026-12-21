// KubeJS 6 (1.20.1 Forge) - Custom Utility Cantrip Items
// Staged in kubejs_pending/ until next server + client restart.

StartupEvents.registry('item', event => {
    event.create('cantrip_light')
        .displayName('Cantrip: Mage Light')
        .maxStackSize(1)
        .texture('minecraft:item/glowstone_dust')
        .glow(true)

    event.create('cantrip_featherstep')
        .displayName('Cantrip: Featherstep')
        .maxStackSize(1)
        .texture('minecraft:item/feather')
        .glow(true)

    event.create('cantrip_spark')
        .displayName('Cantrip: Spark')
        .maxStackSize(1)
        .texture('minecraft:item/blaze_powder')
        .glow(true)

    event.create('cantrip_prestidigitation')
        .displayName('Cantrip: Prestidigitation')
        .maxStackSize(1)
        .texture('minecraft:item/prismarine_crystals')
        .glow(true)

    event.create('cantrip_purify')
        .displayName('Cantrip: Purify')
        .maxStackSize(1)
        .texture('minecraft:item/amethyst_shard')
        .glow(true)
})

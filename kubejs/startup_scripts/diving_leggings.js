// KubeJS 6 (1.20.1 Forge) - Custom Copper & Netherite Diving Leggings
// Completes Create's Diving Suit with Iron-tier Copper Diving Leggings and Netherite-tier upgrade.
// Worn armor textures: kubejs/assets/kubejs/textures/models/armor/{copper,netherite}_diving_layer_2.png

ItemEvents.armorTierRegistry(event => {
    event.add('copper_diving', 'iron', tier => {
        tier.durabilityMultiplier = 15        // 225 durability on leggings (matches Iron Leggings)
        tier.slotProtections = [2, 5, 6, 2]   // [boots, leggings, chest, helmet] -> 5 armor on leggings
        tier.enchantmentValue = 12
        tier.toughness = 0.0
        tier.knockbackResistance = 0.0
        tier.repairIngredient = '#forge:ingots/copper'
    })

    event.add('netherite_diving', 'netherite', tier => {
        tier.durabilityMultiplier = 37        // 555 durability on leggings (matches Netherite Leggings)
        tier.slotProtections = [3, 6, 8, 3]   // 6 armor on leggings
        tier.enchantmentValue = 15
        tier.toughness = 3.0
        tier.knockbackResistance = 0.1
        tier.repairIngredient = '#forge:ingots/netherite'
    })
})

StartupEvents.registry('item', event => {
    event.create('copper_diving_leggings', 'leggings')
        .tier('kubejs:copper_diving')
        .displayName('Copper Diving Leggings')
        .texture('kubejs:item/copper_diving_leggings')
        .tooltip(Text.gray('Full Diving Set Bonus: ').append(Text.aqua('3x Backtank Air Duration')))
        .tooltip(Text.darkGray('Wear with Diving Helmet, Backtank & Diving Boots'))

    event.create('netherite_diving_leggings', 'leggings')
        .tier('kubejs:netherite_diving')
        .displayName('Netherite Diving Leggings')
        .texture('kubejs:item/netherite_diving_leggings')
        .fireResistant(true)
        .tooltip(Text.gray('Full Diving Set Bonus: ').append(Text.aqua('3x Backtank Air Duration')))
        .tooltip(Text.darkGray('Fireproof - works with Netherite Lava Diving'))
})

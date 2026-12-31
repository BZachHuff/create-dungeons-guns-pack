// KubeJS 6 (1.20.1 Forge) - Curios Back Slot for Create Backtanks
// Create 6.0.8 already scans all Curios slots for #create:pressurized_air_sources;
// tagging the Copper & Netherite Backtanks into curios:back lets players equip them
// in the Curios back (backpack) slot while keeping their chestplate on.

ServerEvents.tags('item', event => {
    event.add('curios:back', 'create:copper_backtank')
    event.add('curios:back', 'create:netherite_backtank')
})

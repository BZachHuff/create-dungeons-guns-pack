// KubeJS 6 (1.20.1 Forge) - Custom Diving Leggings Recipes & 3x Full-Set Air Bonus
// Full Diving Set (Diving Helmet + Backtank [Chest or Curios Back] + Diving Leggings + Diving Boots)
// cuts underwater / lava air consumption to 1/3 (3x duration: 45 min base, 90 min with Capacity III).

var BacktankUtil = Java.loadClass('com.simibubi.create.content.equipment.armor.BacktankUtil')
var BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')

var DIVING_HELMETS = {
    'create:copper_diving_helmet': true,
    'create:netherite_diving_helmet': true
}
var DIVING_LEGGINGS = {
    'kubejs:copper_diving_leggings': true,
    'kubejs:netherite_diving_leggings': true
}
var DIVING_BOOTS = {
    'create:copper_diving_boots': true,
    'create:netherite_diving_boots': true
}

// Tracks each player's last observed backtank air to refund 2/3 of underwater/lava breathing drain.
var lastAirByPlayer = {}

ServerEvents.recipes(event => {
    if (!Item.exists('kubejs:copper_diving_leggings') || !Item.exists('kubejs:netherite_diving_leggings')) {
        return
    }

    event.shaped('kubejs:copper_diving_leggings', [
        'CCC',
        'CAC',
        'C C'
    ], {
        C: '#forge:ingots/copper',
        A: 'create:andesite_alloy'
    }).id('pack:equipment/copper_diving_leggings')

    event.smithing(
        'kubejs:netherite_diving_leggings',
        'minecraft:netherite_upgrade_smithing_template',
        'kubejs:copper_diving_leggings',
        '#forge:ingots/netherite'
    ).id('pack:equipment/netherite_diving_leggings')

    event.smithing(
        'kubejs:netherite_diving_leggings',
        'minecraft:netherite_upgrade_smithing_template',
        'minecraft:netherite_leggings',
        'kubejs:copper_diving_leggings'
    ).id('pack:equipment/netherite_diving_leggings_from_netherite')
})

PlayerEvents.loggedOut(event => {
    var uuid = String(event.player.stringUUID)
    delete lastAirByPlayer[uuid]
})

PlayerEvents.tick(event => {
    var server = event.server
    if (!server || (server.tickCount % 10) !== 0) return

    var player = event.player
    if (!player || player.isCreative() || player.isSpectator()) return

    var uuid = String(player.stringUUID)

    var headId = String(player.headArmorItem.id)
    var legsId = String(player.legsArmorItem.id)
    var feetId = String(player.feetArmorItem.id)

    if (!DIVING_HELMETS[headId] || !DIVING_LEGGINGS[legsId] || !DIVING_BOOTS[feetId]) {
        delete lastAirByPlayer[uuid]
        return
    }

    var tanks = BacktankUtil.getAllWithAir(player)
    if (!tanks || tanks.isEmpty()) {
        delete lastAirByPlayer[uuid]
        return
    }

    var tank = tanks.get(0)
    var curAir = Number(BacktankUtil.getAir(tank))
    var maxAir = Number(BacktankUtil.maxAir(tank))
    var tankId = String(BuiltInRegistries.ITEM.getKey(tank.getItem()))

    var prev = lastAirByPlayer[uuid]
    if (prev && prev.tankId === tankId && prev.maxAir === maxAir) {
        var delta = prev.air - curAir
        // Normal Create diving breathing consumes 1.0 air/sec; only refund when actively diving
        if (delta > 0.01 && delta <= 2.5 && (player.isUnderWater() || player.isInLava())) {
            var refund = delta * (2.0 / 3.0)
            var newAir = curAir + refund
            if (newAir > maxAir) newAir = maxAir
            tank.getOrCreateTag().putFloat('Air', newAir)
            prev.air = newAir
        } else {
            prev.air = curAir
        }
    } else {
        lastAirByPlayer[uuid] = {
            air: curAir,
            maxAir: maxAir,
            tankId: tankId
        }
    }
})

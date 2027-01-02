// KubeJS 6 (1.20.1 Forge) - Custom Diving Leggings Recipes & 3x Full-Set Air Bonus
// Full Diving Set (Diving Helmet + Backtank [Chest or Curios Back] + Diving Leggings + Diving Boots)
// cuts underwater / lava air consumption to 1/3 (3x duration: 45 min base, 90 min with Capacity III).
// NOTE: Avoids reflecting Create's BacktankUtil on dedicated server because its client-only
// bar-color lambdas reference LocalPlayer and cause Rhino to fail reflecting its methods.

var CuriosApi = Java.loadClass('top.theillusivec4.curios.api.CuriosApi')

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
var BACKTANK_IDS = {
    'create:copper_backtank': true,
    'create:netherite_backtank': true
}

// Tracks each player's last observed backtank air to refund 2/3 of underwater/lava breathing drain.
var lastAirByPlayer = {}

function getTankAir(stack) {
    var tag = stack.nbt
    if (!tag || !tag.contains('Air')) return 0
    return Number(tag.getFloat('Air'))
}

function getTankMaxAir(stack) {
    var capLvl = 0
    var tag = stack.nbt
    if (tag && tag.contains('Enchantments')) {
        var enchants = tag.getList('Enchantments', 10)
        var n = enchants.size()
        for (var i = 0; i < n; i++) {
            var entry = enchants.getCompound(i)
            if (String(entry.getString('id')) === 'create:capacity') {
                var lvl = Number(entry.getInt('lvl'))
                if (lvl > capLvl) capLvl = lvl
            }
        }
    }
    return 900 + (300 * capLvl)
}

function findActiveBacktank(player) {
    var best = null
    var bestAir = 1e9

    // 1. Check chestplate armor slot
    var chest = player.chestArmorItem
    if (chest && !chest.empty) {
        var chestId = String(chest.id)
        if (BACKTANK_IDS[chestId]) {
            var cAir = getTankAir(chest)
            if (cAir > 0 && cAir < bestAir) {
                best = chest
                bestAir = cAir
            }
        }
    }

    // 2. Check all Curios slots (e.g. Curios Back slot)
    var opt = CuriosApi.getCuriosInventory(player)
    if (opt && opt.isPresent()) {
        var curiosInv = opt.orElse(null)
        if (curiosInv) {
            var equipped = curiosInv.getEquippedCurios()
            if (equipped) {
                var slots = equipped.getSlots()
                for (var i = 0; i < slots; i++) {
                    var st = equipped.getStackInSlot(i)
                    if (!st || st.empty) continue
                    var stId = String(st.id)
                    if (!BACKTANK_IDS[stId]) continue
                    var sAir = getTankAir(st)
                    if (sAir > 0 && sAir < bestAir) {
                        best = st
                        bestAir = sAir
                    }
                }
            }
        }
    }

    return best
}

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

    var tank = findActiveBacktank(player)
    if (!tank) {
        delete lastAirByPlayer[uuid]
        return
    }

    var curAir = getTankAir(tank)
    var maxAir = getTankMaxAir(tank)
    var tankId = String(tank.id)
    var submerged = Boolean(player.isUnderWater() || player.isInLava())

    var prev = lastAirByPlayer[uuid]
    if (prev && prev.tankId === tankId && prev.maxAir === maxAir) {
        var delta = prev.air - curAir
        // Normal Create diving breathing consumes 1.0 air/sec; refund 2/3 while actively diving
        if (submerged && delta > 0.01 && delta <= 2.5) {
            var refund = delta * (2.0 / 3.0)
            var newAir = curAir + refund
            if (newAir > maxAir) newAir = maxAir
            tank.nbt.putFloat('Air', newAir)
            prev.air = newAir
            if (!prev.notified) {
                player.setStatusMessage(Text.aqua('Full Diving Set active (3x air efficiency)'))
                prev.notified = true
            }
        } else {
            prev.air = curAir
            if (!submerged) {
                prev.notified = false
            }
        }
    } else {
        lastAirByPlayer[uuid] = {
            air: curAir,
            maxAir: maxAir,
            tankId: tankId,
            notified: false
        }
    }
})

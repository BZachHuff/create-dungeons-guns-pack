// KubeJS 6 (1.20.1 Forge) - Server-wide Unbreakable Elytras
// Automatically marks any equipped or picked-up Elytra as Unbreakable (and resets any prior wear).

;(function () {
    var CuriosApi = Java.loadClass('top.theillusivec4.curios.api.CuriosApi')

    function makeElytraUnbreakable(stack) {
        if (!stack || stack.empty) return
        if (String(stack.id) !== 'minecraft:elytra') return

        var tag = stack.nbt
        if (!tag) {
            stack.setNbt({ Unbreakable: 1, Damage: 0 })
            return
        }
        if (!tag.getBoolean('Unbreakable')) {
            tag.putBoolean('Unbreakable', true)
        }
        if (tag.contains('Damage') && Number(tag.getInt('Damage')) > 0) {
            tag.putInt('Damage', 0)
        }
    }

    PlayerEvents.inventoryChanged('minecraft:elytra', event => {
        makeElytraUnbreakable(event.item)
    })

    PlayerEvents.tick(event => {
        var server = event.server
        if (!server || (server.tickCount % 20) !== 0) return

        var player = event.player
        if (!player) return

        // Check chestplate & hands
        makeElytraUnbreakable(player.chestArmorItem)
        makeElytraUnbreakable(player.mainHandItem)
        makeElytraUnbreakable(player.offHandItem)

        // Also check Curios slots in case an Elytra is ever equipped there
        var opt = CuriosApi.getCuriosInventory(player)
        if (opt && opt.isPresent()) {
            var curiosInv = opt.orElse(null)
            if (curiosInv) {
                var equipped = curiosInv.getEquippedCurios()
                if (equipped) {
                    var slots = equipped.getSlots()
                    for (var i = 0; i < slots; i++) {
                        makeElytraUnbreakable(equipped.getStackInSlot(i))
                    }
                }
            }
        }
    })
})()

// KubeJS 6 (1.20.1 Forge) - Stronghold (End Portal) Compass
// Craft 1x Compass + 4x Eye of Ender -> Stronghold Compass.
// Right-click in the Overworld to attune its needle to the nearest Stronghold (vanilla LodestoneTracked:0b).

var StructureTags = Java.loadClass('net.minecraft.tags.StructureTags')
var CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
var SoundEvents = Java.loadClass('net.minecraft.sounds.SoundEvents')
var SoundSource = Java.loadClass('net.minecraft.sounds.SoundSource')

ServerEvents.recipes(event => {
    var result = Item.of('minecraft:compass', {
        StrongholdCompass: 1,
        CustomModelData: 7701,
        display: {
            Name: '{"text":"Stronghold Compass","color":"gold","italic":false}',
            Lore: [
                '{"text":"Right-click in the Overworld to attune","color":"gray","italic":false}',
                '{"text":"to the nearest End Portal Stronghold.","color":"gray","italic":false}'
            ]
        }
    })

    event.shaped(result, [
        ' E ',
        'ECE',
        ' E '
    ], {
        E: 'minecraft:ender_eye',
        C: 'minecraft:compass'
    }).id('pack:qol/stronghold_compass')
})

ItemEvents.rightClicked('minecraft:compass', event => {
    var item = event.item
    if (!item || !item.nbt || !item.nbt.getBoolean('StrongholdCompass')) return

    var player = event.player
    var level = event.level
    if (!player || !level) return

    if (String(level.dimension) !== 'minecraft:overworld') {
        player.setStatusMessage(Text.of('Stronghold Compass only resonates in the Overworld.').red())
        event.cancel()
        return
    }

    var foundPos = level.findNearestMapStructure(StructureTags.EYE_OF_ENDER_LOCATED, player.blockPosition(), 100, false)
    if (!foundPos) {
        player.setStatusMessage(Text.of('No Stronghold detected nearby.').yellow())
        player.addItemCooldown(item.item, 40)
        event.cancel()
        return
    }

    var sx = Number(foundPos.getX()) | 0
    var sz = Number(foundPos.getZ()) | 0

    var nbt = item.nbt
    var posTag = new CompoundTag()
    posTag.putInt('X', sx)
    posTag.putInt('Y', 0)
    posTag.putInt('Z', sz)
    nbt.putInt('CustomModelData', 7701)
    nbt.put('LodestonePos', posTag)
    nbt.putString('LodestoneDimension', 'minecraft:overworld')
    nbt.putBoolean('LodestoneTracked', false)

    var dx = sx - Number(player.getX())
    var dz = sz - Number(player.getZ())
    var dist = Math.round(Math.sqrt(dx * dx + dz * dz))

    level.playSound(
        null,
        Number(player.getX()),
        Number(player.getY()),
        Number(player.getZ()),
        SoundEvents.LODESTONE_COMPASS_LOCK,
        SoundSource.PLAYERS,
        1.0,
        1.1
    )

    player.setStatusMessage(Text.of('Stronghold Compass attuned (~' + dist + ' blocks away)').lightPurple())
    player.addItemCooldown(item.item, 40)
    event.cancel()
})

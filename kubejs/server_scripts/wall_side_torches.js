// KubeJS 6 (1.20.1 Forge) - Place Torches on the Sides of Wall Blocks (#minecraft:walls)
// Allows placing Torch, Soul Torch, and Redstone Torch on horizontal sides of wall blocks.

var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
var WallTorchBlock = Java.loadClass('net.minecraft.world.level.block.WallTorchBlock')
var Direction = Java.loadClass('net.minecraft.core.Direction')
var SoundEvents = Java.loadClass('net.minecraft.sounds.SoundEvents')
var SoundSource = Java.loadClass('net.minecraft.sounds.SoundSource')

var TORCH_TO_WALL = {
    'minecraft:torch': Blocks.WALL_TORCH,
    'minecraft:soul_torch': Blocks.SOUL_WALL_TORCH,
    'minecraft:redstone_torch': Blocks.REDSTONE_WALL_TORCH
}

var HORIZONTAL_FACES = {
    'north': true,
    'south': true,
    'east': true,
    'west': true
}

BlockEvents.rightClicked(event => {
    var item = event.item
    if (!item || item.isEmpty()) return

    var wallTorchBlock = TORCH_TO_WALL[String(item.id)]
    if (!wallTorchBlock) return

    var faceStr = String(event.facing)
    if (!HORIZONTAL_FACES[faceStr]) return

    var clickedBlock = event.block
    if (!clickedBlock || !clickedBlock.hasTag('minecraft:walls')) return

    var dir = Direction.byName(faceStr)
    if (!dir) return

    var level = event.level
    var targetPos = clickedBlock.pos.relative(dir)
    var targetState = level.getBlockState(targetPos)

    // Only place into empty/replaceable dry spaces (never underwater)
    if (!targetState.getFluidState().isEmpty()) return
    if (!targetState.isAir() && !targetState.canBeReplaced()) return

    var placeState = wallTorchBlock.defaultBlockState().setValue(WallTorchBlock.FACING, dir)
    // Flag 2 updates chunk lighting + syncs to clients without firing a self-popping shape cascade
    level.setBlock(targetPos, placeState, 2)

    level.playSound(
        null,
        targetPos.getX() + 0.5,
        targetPos.getY() + 0.5,
        targetPos.getZ() + 0.5,
        SoundEvents.WOOD_PLACE,
        SoundSource.BLOCKS,
        1.0,
        0.8
    )

    var player = event.player
    if (player) {
        if (!player.isCreative()) {
            item.count = item.count - 1
        }
        player.swing(event.hand, true)
    }

    event.cancel()
})

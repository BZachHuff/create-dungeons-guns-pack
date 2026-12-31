// KubeJS 6 (1.20.1 Forge) - Curios 3D Renderer for Create Copper & Netherite Backtanks
// Renders equipped Backtanks from the Curios "back" slot using Create's own CachedBuffers
// block/cogs/shaft models and spinning animation (matching BacktankArmorLayer).

var CuriosRendererRegistry = Java.loadClass('top.theillusivec4.curios.api.client.CuriosRendererRegistry')
var ICurioRenderer = Java.loadClass('top.theillusivec4.curios.api.client.ICurioRenderer')
var AllItems = Java.loadClass('com.simibubi.create.AllItems')
var BacktankItem = Java.loadClass('com.simibubi.create.content.equipment.armor.BacktankItem')
var BacktankRenderer = Java.loadClass('com.simibubi.create.content.equipment.armor.BacktankRenderer')
var HorizontalKineticBlock = Java.loadClass('com.simibubi.create.content.kinetics.base.HorizontalKineticBlock')
var CachedBuffers = Java.loadClass('net.createmod.catnip.render.CachedBuffers')
var AnimationTickHolder = Java.loadClass('net.createmod.catnip.animation.AnimationTickHolder')
var HumanoidModel = Java.loadClass('net.minecraft.client.model.HumanoidModel')
var Sheets = Java.loadClass('net.minecraft.client.renderer.Sheets')
var Direction = Java.loadClass('net.minecraft.core.Direction')
var Pose = Java.loadClass('net.minecraft.world.entity.Pose')
var EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot')

var backtankCurioErrLogged = false

function renderCurioBacktank(stack, slotContext, ms, renderLayerParent, buffer, light) {
    var pushed = false
    try {
        if (!stack || stack.isEmpty() || !slotContext || !ms || !renderLayerParent || !buffer) return

        var entity = slotContext.entity()
        if (!entity) return
        if (entity.getPose() === Pose.SLEEPING) return

        // Avoid double-rendering if another backtank is already worn in the chestplate slot
        if (BacktankItem.getWornBy(entity) != null) return

        var item = stack.getItem()
        if (!(item instanceof BacktankItem)) return

        var parentModel = renderLayerParent.getModel()
        if (!(parentModel instanceof HumanoidModel)) return

        var vc = buffer.getBuffer(Sheets.cutoutBlockSheet())
        var blockState = item.getBlock().defaultBlockState()
            .setValue(HorizontalKineticBlock.HORIZONTAL_FACING, Direction.SOUTH)

        var backtank = CachedBuffers.block(blockState)
        var cogs = CachedBuffers.partial(BacktankRenderer.getCogsModel(blockState), blockState)
        var nob = CachedBuffers.partial(BacktankRenderer.getShaftModel(blockState), blockState)

        var lightInt = (light | 0)
        var hasChestArmor = !entity.getItemBySlot(EquipmentSlot.CHEST).isEmpty()
        var zOffset = hasChestArmor ? 1.0625 : 1.0

        ms.pushPose()
        pushed = true

        parentModel.body.translateAndRotate(ms)
        ms.translate(-0.5, 0.625, zOffset)
        ms.scale(1.0, -1.0, -1.0)

        backtank.disableDiffuse()
            .light(lightInt)
            .renderInto(ms, vc)

        nob.disableDiffuse()
            .translateY(-0.1875)
            .light(lightInt)
            .renderInto(ms, vc)

        var deg = (2.0 * Number(AnimationTickHolder.getRenderTime(entity.level()))) % 360.0
        cogs.center()
            .rotateYDegrees(180.0)
            .uncenter()
            .translateY(0.40625)
            .translateZ(0.6875)
            .rotateXDegrees(deg)
            .translateY(-0.40625)
            .translateZ(-0.6875)

        cogs.disableDiffuse()
            .light(lightInt)
            .renderInto(ms, vc)

        ms.popPose()
        pushed = false
    } catch (e) {
        if (pushed) {
            try { ms.popPose() } catch (e2) {}
        }
        if (!backtankCurioErrLogged) {
            backtankCurioErrLogged = true
            console.error('[BacktankCurioRenderer] Render error: ' + e)
        }
    }
}

;(function registerBacktankCurioRenderers() {
    try {
        var renderer = new ICurioRenderer({
            render: function (stack, slotContext, ms, renderLayerParent, buffer, light, limbSwing, limbSwingAmount, partialTicks, ageInTicks, netHeadYaw, headPitch) {
                renderCurioBacktank(stack, slotContext, ms, renderLayerParent, buffer, light)
            }
        })

        var copperItem = AllItems.COPPER_BACKTANK.get()
        var netheriteItem = AllItems.NETHERITE_BACKTANK.get()

        CuriosRendererRegistry.register(copperItem, function () { return renderer })
        CuriosRendererRegistry.register(netheriteItem, function () { return renderer })

        // Also hot-insert directly into CuriosRendererRegistry.RENDERERS so
        // /kubejs reload client_scripts works live without restarting the client
        var field = new CuriosRendererRegistry().getClass().getDeclaredField('RENDERERS')
        field.setAccessible(true)
        var renderersMap = field.get(null)
        if (renderersMap != null) {
            renderersMap.put(copperItem, renderer)
            renderersMap.put(netheriteItem, renderer)
        }
        console.info('[BacktankCurioRenderer] Registered Curios 3D renderer for Copper & Netherite Backtanks')
    } catch (e) {
        console.error('[BacktankCurioRenderer] Registration failed: ' + e)
    }
})()

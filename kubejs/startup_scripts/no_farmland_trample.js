// KubeJS 6 (1.20.1 Forge) - Farmland Anti-Trample
// Prevents jumping/landing on farmland from turning it back into dirt (loads on server startup).

ForgeEvents.onEvent('net.minecraftforge.event.level.BlockEvent$FarmlandTrampleEvent', event => {
    event.setCanceled(true)
})

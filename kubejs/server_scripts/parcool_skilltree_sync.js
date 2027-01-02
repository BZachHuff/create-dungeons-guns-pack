// KubeJS 6 (1.20.1 Forge) - Fix ParCool 4.0.2.0 Blank Skill Tree After Dimension Change / Respawn
// ParCool's PlayerEventHandler.onChangeDimension and onClone re-sync ActionCapabilities but forget
// to re-send SkilltreePacket to the client's newly created LocalPlayer (which starts with emptyList()).
// This script automatically re-syncs the server's loaded SkillTrees whenever a player logs in,
// respawns, or switches dimensions (plus immediately for online players on script reload).

;(function () {
    var Parkourability = Java.loadClass('com.alrex.parcool.common.Parkourability')
    var SkilltreeResourceManager = Java.loadClass('com.alrex.parcool.common.resource.skilltree.SkilltreeResourceManager')

    var lastStateByPlayer = {}
    var pendingSyncTick = {}

    function syncSkillTreeNow(player) {
        var p = Parkourability.get(player)
        if (!p) return false
        var mgr = SkilltreeResourceManager.getInstance()
        if (!mgr) return false
        var trees = mgr.getSkillTrees()
        if (!trees || trees.isEmpty()) return false
        p.setSkillTree(trees)
        p.sendSkillTreePacketFromServer()
        return true
    }

    PlayerEvents.loggedOut(event => {
        var uuid = String(event.player.stringUUID)
        delete lastStateByPlayer[uuid]
        delete pendingSyncTick[uuid]
    })

    PlayerEvents.respawned(event => {
        var server = event.server
        if (!server) return
        var uuid = String(event.player.stringUUID)
        pendingSyncTick[uuid] = Number(server.tickCount) + 15
    })

    PlayerEvents.tick(event => {
        var server = event.server
        if (!server || (server.tickCount % 5) !== 0) return

        var player = event.player
        if (!player) return

        var uuid = String(player.stringUUID)
        var curDim = String(player.level.dimension)
        var curEntId = Number(player.getId())
        var now = Number(server.tickCount)

        var prev = lastStateByPlayer[uuid]
        if (!prev) {
            // First observation (login or live script reload): sync right away + again in 20 ticks
            lastStateByPlayer[uuid] = { dim: curDim, entId: curEntId }
            syncSkillTreeNow(player)
            pendingSyncTick[uuid] = now + 20
            return
        }

        if (prev.dim !== curDim || prev.entId !== curEntId) {
            prev.dim = curDim
            prev.entId = curEntId
            // Wait 15 ticks so the client finishes constructing the new LocalPlayer first
            pendingSyncTick[uuid] = now + 15
        }

        var due = pendingSyncTick[uuid]
        if (due !== undefined && now >= due) {
            delete pendingSyncTick[uuid]
            syncSkillTreeNow(player)
        }
    })
})()

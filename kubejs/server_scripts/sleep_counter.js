// KubeJS 6 (1.20.1 Forge) - Sleep Counter ("Who's sleeping?")
// Announces when a player enters bed and shows X/Y Overworld players sleeping.

var sleepingSet = new Set()

ServerEvents.tick(event => {
    if (event.server.tickCount % 10 !== 0) return

    var overworldPlayers = event.server.players.filter(p => p.level.dimension == 'minecraft:overworld')
    if (overworldPlayers.length === 0) {
        sleepingSet.clear()
        return
    }

    var newlySleeping = null
    var currentSleepingCount = 0

    overworldPlayers.forEach(p => {
        var id = p.uuid.toString()
        if (p.sleeping) {
            currentSleepingCount++
            if (!sleepingSet.has(id)) {
                sleepingSet.add(id)
                newlySleeping = p.username
            }
        } else {
            sleepingSet.delete(id)
        }
    })

    if (newlySleeping) {
        var msg = Text.gold(`[Sleep] ${newlySleeping} is sleeping (${currentSleepingCount}/${overworldPlayers.length})`)
        overworldPlayers.forEach(p => p.tell(msg))
    }
})

PlayerEvents.loggedOut(event => {
    sleepingSet.delete(event.player.uuid.toString())
})

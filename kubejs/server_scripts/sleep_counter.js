// KubeJS 6 (1.20.1 Forge) - Sleep Counter ("Who's sleeping?")
// Announces when a player enters bed and shows X/Y Overworld players sleeping.

const sleepingSet = new Set()

ServerEvents.tick(event => {
    const srv = event.server
    if (srv.tickCount % 10 !== 0) return

    const overworldPlayers = srv.players.filter(p => p.level.dimension == 'minecraft:overworld')
    if (overworldPlayers.length === 0) {
        sleepingSet.clear()
        return
    }

    let newlySleeping = null
    let currentSleepingCount = 0

    overworldPlayers.forEach(p => {
        const id = p.uuid.toString()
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
        const msg = Text.gold(`[Sleep] ${newlySleeping} is sleeping (${currentSleepingCount}/${overworldPlayers.length})`)
        overworldPlayers.forEach(p => p.tell(msg))
    }
})

PlayerEvents.loggedOut(event => {
    sleepingSet.delete(event.player.uuid.toString())
})

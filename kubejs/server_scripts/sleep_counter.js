// KubeJS 6 (1.20.1 Forge) - Sleep Counter ("Who's sleeping?")
// Announces once when a player enters bed (with a 30s per-player cooldown to prevent spam).

var sleepingMap = {}
var lastSleepAnnounce = {}

ServerEvents.tick(event => {
    var tick = event.server.tickCount
    if (tick % 10 !== 0) return

    var overworldPlayers = event.server.players.filter(p => p.level.dimension == 'minecraft:overworld')
    if (overworldPlayers.length === 0) {
        sleepingMap = {}
        return
    }

    var newlySleeping = null
    var currentSleepingCount = 0

    overworldPlayers.forEach(p => {
        var id = p.uuid.toString()
        var isAsleep = p.isSleeping()
        if (isAsleep) {
            currentSleepingCount++
            if (!sleepingMap[id]) {
                sleepingMap[id] = true
                if (!lastSleepAnnounce[id] || (tick - lastSleepAnnounce[id] >= 600)) {
                    lastSleepAnnounce[id] = tick
                    newlySleeping = p.username
                }
            }
        } else {
            delete sleepingMap[id]
        }
    })

    if (newlySleeping) {
        var pct = parseInt(event.server.gameRules.get('playersSleepingPercentage'), 10)
        if (isNaN(pct)) pct = 50
        var needed = Math.max(1, Math.ceil(overworldPlayers.length * pct / 100))
        var msg = Text.gold(`[Sleep] ${newlySleeping} is sleeping (${currentSleepingCount}/${needed} needed)`)
        overworldPlayers.forEach(p => p.tell(msg))
    }
})

PlayerEvents.loggedOut(event => {
    var id = event.player.uuid.toString()
    delete sleepingMap[id]
    delete lastSleepAnnounce[id]
})

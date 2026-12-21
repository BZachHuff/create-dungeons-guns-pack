// KubeJS 6 (1.20.1 Forge) - Wake-Up Alarm Clock
// Plays a 4-beep alarm chime when players wake up from sleeping (night skips to morning).

var lastOverworldTime = -1
var wakeAlarmPitches = [1.5, 2.0, 1.5, 2.0]

LevelEvents.tick(event => {
    if (event.level.dimension != 'minecraft:overworld') return

    var curTime = event.level.dayTime() % 24000
    if (lastOverworldTime >= 12000 && lastOverworldTime < 23900 && curTime < 1000) {
        wakeAlarmPitches.forEach((pitch, idx) => {
            event.server.scheduleInTicks(idx * 4, () => {
                event.server.players.forEach(p => {
                    event.server.runCommandSilent(
                        `playsound minecraft:block.note_block.bell master ${p.username} ${p.x} ${p.y} ${p.z} 1.0 ${pitch}`
                    )
                })
            })
        })
    }
    lastOverworldTime = curTime
})

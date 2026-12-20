// KubeJS 6 (1.20.1 Forge) - Wake-Up Alarm Clock
// Plays a 4-beep alarm chime when players wake up from sleeping (night skips to morning),
// so anyone alt-tabbed hears that everyone woke up.

let lastOverworldTime = -1

LevelEvents.tick(event => {
    if (event.level.dimension != 'minecraft:overworld') return

    const cur = event.level.dayTime() % 24000
    if (lastOverworldTime >= 12000 && lastOverworldTime < 23900 && cur < 1000) {
        const server = event.server
        const pitches = [1.5, 2.0, 1.5, 2.0]

        pitches.forEach((pitch, idx) => {
            server.scheduleInTicks(idx * 4, () => {
                server.players.forEach(p => {
                    server.runCommandSilent(
                        `playsound minecraft:block.note_block.bell master ${p.username} ${p.x} ${p.y} ${p.z} 1.0 ${pitch}`
                    )
                })
            })
        })
    }
    lastOverworldTime = cur
})

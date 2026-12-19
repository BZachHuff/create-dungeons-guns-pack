// KubeJS 6 (1.20.1 Forge) - Default Hidden Nametags via Vanilla Scoreboard Teams
// Solo/unaffiliated players are placed on the 'survivors' team (nametags hidden).
// Any custom faction team created with `/team add <name>` and
// `/team modify <name> nametagVisibility hideForOtherTeams` will show nametags
// only to teammates.

ServerEvents.loaded(event => {
    event.server.runCommandSilent('team add survivors')
    event.server.runCommandSilent('team modify survivors nametagVisibility never')
})

PlayerEvents.loggedIn(event => {
    const player = event.player
    if (!player.team) {
        event.server.runCommandSilent(`team join survivors ${player.username}`)
    }
})

// KubeJS 6 (1.20.1 Forge) - Cantrip Hover Descriptions

ItemEvents.tooltip(event => {
    const overcastNote = Text.darkGray('If Mana is too low, drains life force (1-2 hearts).')

    event.add('kubejs:cantrip_light', [
        Text.gold('Right-Click to summon a floating light orb for 2 minutes.'),
        Text.red('Warning: Attracts nearby idle monsters within 24 blocks.'),
        Text.aqua('Cost: 15 Mana | Cooldown: 5s'),
        overcastNote
    ])

    event.add('kubejs:cantrip_featherstep', [
        Text.aqua('Right-Click to gain Slow Falling for 5 seconds.'),
        Text.aqua('Cost: 25 Mana | Cooldown: 10s'),
        overcastNote
    ])

    event.add('kubejs:cantrip_spark', [
        Text.gold('Right-Click a block to ignite it like a flint & steel.'),
        Text.aqua('Cost: 10 Mana | Cooldown: 3s'),
        overcastNote
    ])

    event.add('kubejs:cantrip_prestidigitation', [
        Text.green('Right-Click to extinguish fire and clear Hunger & Mining Fatigue.'),
        Text.aqua('Cost: 15 Mana | Cooldown: 5s'),
        overcastNote
    ])

    event.add('kubejs:cantrip_purify', [
        Text.lightPurple('Right-Click to cleanse Poison, Wither, Slowness, Weakness, Blindness, Darkness, Nausea & Levitation.'),
        Text.aqua('Cost: 30 Mana | Cooldown: 10s'),
        overcastNote
    ])
})

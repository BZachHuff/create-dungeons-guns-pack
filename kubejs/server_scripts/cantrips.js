// KubeJS 6 (1.20.1 Forge) - Utility Cantrips using Iron's Spells Mana (FP)
// Consumes Mana; if Mana is too low, drains remaining Mana and damages the caster.

const MagicData = Java.loadClass('io.redspace.ironsspellbooks.api.magic.MagicData')
const Messages = Java.loadClass('io.redspace.ironsspellbooks.setup.Messages')
const SyncManaPacket = Java.loadClass('io.redspace.ironsspellbooks.network.SyncManaPacket')
const Monster = Java.loadClass('net.minecraft.world.entity.monster.Monster')

// Active Mage Light tracking: { [uuid]: { expiresAt: number, lastDim: string, lastPos: BlockPos } }
const activeMageLights = {}

function consumeManaOrLife(player, manaCost) {
    const magicData = MagicData.getPlayerMagicData(player)
    const currentMana = magicData.getMana()

    if (currentMana >= manaCost) {
        magicData.setMana(currentMana - manaCost)
        Messages.sendToPlayer(new SyncManaPacket(magicData), player)
        return true
    }

    // Drain whatever Mana is left and take magic-burn health damage
    const deficitRatio = (manaCost - currentMana) / manaCost
    const hpDamage = Math.max(2.0, Math.round(deficitRatio * 4.0 * 2) / 2)
    magicData.setMana(0)
    Messages.sendToPlayer(new SyncManaPacket(magicData), player)

    player.attack(player.damageSources().magic(), hpDamage)
    player.setStatusMessage(Text.red('Not enough Mana! Casting drained your life force!'))
    return true
}

// Recipes (early-game craftable, separate from dungeon-gated Iron's Spells)
ServerEvents.recipes(event => {
    event.shapeless('kubejs:cantrip_light', ['minecraft:paper', 'minecraft:amethyst_shard', 'minecraft:glowstone_dust'])
        .id('pack:cantrips/light')
    event.shapeless('kubejs:cantrip_featherstep', ['minecraft:paper', 'minecraft:amethyst_shard', 'minecraft:feather'])
        .id('pack:cantrips/featherstep')
    event.shapeless('kubejs:cantrip_spark', ['minecraft:paper', 'minecraft:amethyst_shard', 'minecraft:flint'])
        .id('pack:cantrips/spark')
    event.shapeless('kubejs:cantrip_prestidigitation', ['minecraft:paper', 'minecraft:amethyst_shard', 'minecraft:snowball'])
        .id('pack:cantrips/prestidigitation')
    event.shapeless('kubejs:cantrip_purify', ['minecraft:paper', 'minecraft:amethyst_shard', 'minecraft:milk_bucket'])
        .id('pack:cantrips/purify')
})

// 1. Mage Light (15 Mana) - Floating light orb for 2 minutes that attracts nearby monsters
ItemEvents.rightClicked('kubejs:cantrip_light', event => {
    const p = event.player
    if (p.cooldowns.isOnCooldown(event.item)) return
    consumeManaOrLife(p, 15)
    activeMageLights[p.uuid.toString()] = {
        expiresAt: event.server.tickCount + 2400,
        lastDim: activeMageLights[p.uuid.toString()] ? activeMageLights[p.uuid.toString()].lastDim : null,
        lastPos: activeMageLights[p.uuid.toString()] ? activeMageLights[p.uuid.toString()].lastPos : null
    }
    p.addItemCooldown(event.item, 100)
    p.level.playSound(null, p.x, p.y, p.z, 'minecraft:block.amethyst_block.chime', 'players', 0.8, 1.4)
})

ServerEvents.tick(event => {
    const tick = event.server.tickCount
    if (tick % 5 !== 0) return

    for (const uuid of Object.keys(activeMageLights)) {
        const state = activeMageLights[uuid]
        const player = event.server.players.find(pl => pl.uuid.toString() === uuid)

        const clearOldLight = () => {
            if (state.lastPos && state.lastDim) {
                const oldLvl = event.server.getLevel(state.lastDim)
                if (oldLvl) {
                    const oldBlk = oldLvl.getBlock(state.lastPos)
                    if (oldBlk.id == 'minecraft:light') {
                        oldBlk.set('minecraft:air')
                    }
                }
            }
            state.lastPos = null
        }

        if (!player || tick >= state.expiresAt) {
            clearOldLight()
            delete activeMageLights[uuid]
            continue
        }

        const lvl = player.level
        const dimId = lvl.dimension.toString()
        const headPos = player.blockPosition().above(2)
        const targetPos = lvl.getBlock(headPos).id == 'minecraft:air' ? headPos : player.blockPosition().above(1)

        if (!state.lastPos || state.lastDim !== dimId || !state.lastPos.equals(targetPos)) {
            clearOldLight()
            if (lvl.getBlock(targetPos).id == 'minecraft:air') {
                lvl.getBlock(targetPos).set('minecraft:light', { level: '14' })
                state.lastPos = targetPos
                state.lastDim = dimId
            }
        }

        // Visual floating wisp particle above player's head
        event.server.runCommandSilent(
            `particle minecraft:end_rod ${player.x} ${player.y + 2.15} ${player.z} 0.08 0.08 0.08 0.005 1`
        )

        // Once per second: attract nearby idle monsters within 24 blocks
        if (tick % 20 === 0) {
            const box = player.boundingBox.inflate(24)
            const mobs = lvl.getEntitiesOfClass(Monster, box)
            mobs.forEach(m => {
                if (!m.target) {
                    m.setTarget(player)
                }
            })
        }
    }
})

PlayerEvents.loggedOut(event => {
    const uuid = event.player.uuid.toString()
    const state = activeMageLights[uuid]
    if (state && state.lastPos && state.lastDim) {
        const oldLvl = event.server.getLevel(state.lastDim)
        if (oldLvl && oldLvl.getBlock(state.lastPos).id == 'minecraft:light') {
            oldLvl.getBlock(state.lastPos).set('minecraft:air')
        }
    }
    delete activeMageLights[uuid]
})

// 2. Featherstep (25 Mana) - Slow Falling 5s
ItemEvents.rightClicked('kubejs:cantrip_featherstep', event => {
    const p = event.player
    if (p.cooldowns.isOnCooldown(event.item)) return
    consumeManaOrLife(p, 25)
    p.potionEffects.add('minecraft:slow_falling', 100, 0, false, false)
    p.addItemCooldown(event.item, 200)
    p.level.playSound(null, p.x, p.y, p.z, 'minecraft:entity.phantom.flap', 'players', 0.7, 1.5)
})

// 3. Spark (10 Mana) - Ignites clicked block face
BlockEvents.rightClicked(event => {
    if (event.hand != 'MAIN_HAND') return
    const p = event.player
    if (event.item.id != 'kubejs:cantrip_spark') return
    if (p.cooldowns.isOnCooldown(event.item)) return

    const targetPos = event.block.pos.relative(event.facing)
    const targetBlock = event.level.getBlock(targetPos)
    if (targetBlock.id == 'minecraft:air') {
        consumeManaOrLife(p, 10)
        targetBlock.set('minecraft:fire')
        p.addItemCooldown(event.item, 60)
        p.level.playSound(null, p.x, p.y, p.z, 'minecraft:item.flintandsteel.use', 'players', 0.8, 1.2)
        event.cancel()
    }
})

// 4. Prestidigitation (15 Mana) - Extinguishes fire & clears Hunger / Mining Fatigue
ItemEvents.rightClicked('kubejs:cantrip_prestidigitation', event => {
    const p = event.player
    if (p.cooldowns.isOnCooldown(event.item)) return
    consumeManaOrLife(p, 15)
    p.extinguish()
    p.removeEffect('minecraft:hunger')
    p.removeEffect('minecraft:mining_fatigue')
    p.addItemCooldown(event.item, 100)
    p.level.playSound(null, p.x, p.y, p.z, 'minecraft:block.fire.extinguish', 'players', 0.6, 1.4)
})

// 5. Purify (30 Mana) - Cleanses negative combat/debuff effects
ItemEvents.rightClicked('kubejs:cantrip_purify', event => {
    const p = event.player
    if (p.cooldowns.isOnCooldown(event.item)) return
    consumeManaOrLife(p, 30)
    const debuffs = [
        'minecraft:poison',
        'minecraft:wither',
        'minecraft:slowness',
        'minecraft:weakness',
        'minecraft:blindness',
        'minecraft:darkness',
        'minecraft:nausea',
        'minecraft:levitation'
    ]
    debuffs.forEach(eff => p.removeEffect(eff))
    p.addItemCooldown(event.item, 200)
    p.level.playSound(null, p.x, p.y, p.z, 'minecraft:entity.experience_orb.pickup', 'players', 0.8, 1.6)
})

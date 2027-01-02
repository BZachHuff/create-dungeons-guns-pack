// KubeJS 6 (1.20.1 Forge) - Underwater Summon AI & Swim Propulsion
// Makes Iron's Spellbooks summons effective underwater (e.g. Ocean Monuments):
// - Grants full air supply underwater (Polar Bears / Steeds never drown)
// - Applies smooth 3D underwater swim propulsion toward combat targets (or owner when idle)
// - Helps underwater summons acquire nearby hostile mobs (e.g. Guardians) when vanilla pathing stalls

;(function () {
    var SummonManager = Java.loadClass('io.redspace.ironsspellbooks.capabilities.magic.SummonManager')
    var Mob = Java.loadClass('net.minecraft.world.entity.Mob')
    var MonsterClass = Java.loadClass('net.minecraft.world.entity.monster.Monster')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')

    var RANGED_SUMMONS = {
        'irons_spellbooks:summoned_skeleton': true
    }

    function findNearestHostile(level, mob, owner, radius) {
        var mx = Number(mob.getX())
        var my = Number(mob.getY())
        var mz = Number(mob.getZ())
        var box = new AABB(mx - radius, my - radius, mz - radius, mx + radius, my + radius, mz + radius)
        var nearby = level.getEntitiesOfClass(MonsterClass, box)
        var best = null
        var bestDistSq = radius * radius

        var count = nearby.size()
        for (var i = 0; i < count; i++) {
            var cand = nearby.get(i)
            if (!cand || !cand.isAlive() || cand === mob || cand === owner) continue
            // Never target another summon belonging to the same owner
            var candOwner = SummonManager.getOwner(cand)
            if (candOwner && candOwner === owner) continue

            var dx = Number(cand.getX()) - mx
            var dy = Number(cand.getY()) - my
            var dz = Number(cand.getZ()) - mz
            var d2 = dx * dx + dy * dy + dz * dz
            if (d2 < bestDistSq) {
                bestDistSq = d2
                best = cand
            }
        }
        return best
    }

    PlayerEvents.tick(event => {
        var server = event.server
        if (!server || (server.tickCount % 2) !== 0) return

        var player = event.player
        if (!player || !player.isAlive()) return

        var summonSet = SummonManager.getSummons(player)
        if (!summonSet || summonSet.isEmpty()) return

        var level = player.level
        var iter = summonSet.iterator()
        while (iter.hasNext()) {
            var uuid = iter.next()
            var entity = level.getEntity(uuid)
            if (!entity || !entity.isAlive()) continue
            if (!entity.isInWater()) continue

            // Prevent drowning on air-breathing summons (Polar Bears, Spectral Steeds, etc.)
            var maxAir = Number(entity.getMaxAirSupply())
            if (Number(entity.getAirSupply()) < maxAir) {
                entity.setAirSupply(maxAir)
            }

            var ex = Number(entity.getX())
            var ey = Number(entity.getY()) + Number(entity.getBbHeight()) * 0.5
            var ez = Number(entity.getZ())

            var target = null
            var isCombatTarget = false

            if (entity instanceof Mob) {
                var curTarget = entity.getTarget()
                if (curTarget && curTarget.isAlive()) {
                    target = curTarget
                    isCombatTarget = true
                } else if ((server.tickCount % 10) === 0) {
                    var found = findNearestHostile(level, entity, player, 18.0)
                    if (found) {
                        entity.setTarget(found)
                        target = found
                        isCombatTarget = true
                    }
                }
            }

            // If no hostile target, swim back toward owner when separated underwater
            if (!target) {
                var odx = Number(player.getX()) - ex
                var ody = (Number(player.getY()) + 0.9) - ey
                var odz = Number(player.getZ()) - ez
                var oDistSq = odx * odx + ody * ody + odz * odz
                if (oDistSq > 16.0 && oDistSq < 1024.0) {
                    target = player
                }
            }

            if (!target) continue

            var tx = Number(target.getX())
            var ty = Number(target.getY()) + Number(target.getBbHeight()) * 0.5
            var tz = Number(target.getZ())

            var dx = tx - ex
            var dy = ty - ey
            var dz = tz - ez
            var dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
            if (dist < 0.05) continue

            var typeId = String(entity.type)
            var isRanged = Boolean(RANGED_SUMMONS[typeId])
            var desiredSpeed = 0.0

            if (isCombatTarget && isRanged) {
                // Keep ranged skeletons buoyant at effective underwater bow range (5-7 blocks)
                if (dist > 7.0) {
                    desiredSpeed = 0.28
                } else if (dist < 3.5) {
                    desiredSpeed = -0.15
                } else {
                    desiredSpeed = 0.0
                }
            } else if (isCombatTarget) {
                // Fast 3D underwater lunge so melee/flying summons easily catch Guardians
                desiredSpeed = dist > 1.8 ? 0.34 : 0.16
            } else {
                // Smoothly follow owner underwater
                desiredSpeed = 0.28
            }

            var dm = entity.getDeltaMovement()
            var cvx = Number(dm.x())
            var cvy = Number(dm.y())
            var cvz = Number(dm.z())

            var nx = dx / dist
            var ny = dy / dist
            var nz = dz / dist

            var tvx
            var tvy
            var tvz
            if (desiredSpeed === 0.0) {
                tvx = cvx * 0.6
                tvy = Math.max(-0.18, Math.min(0.18, dy * 0.15))
                tvz = cvz * 0.6
            } else {
                tvx = cvx * 0.45 + (nx * desiredSpeed) * 0.55
                tvy = cvy * 0.45 + (ny * desiredSpeed) * 0.55
                tvz = cvz * 0.45 + (nz * desiredSpeed) * 0.55
            }

            entity.setDeltaMovement(tvx, tvy, tvz)
            entity.hurtMarked = true
        }
    })
})()

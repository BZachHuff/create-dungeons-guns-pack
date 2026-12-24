// KubeJS 6 (1.20.1 Forge) - Ironclad Icebreaker Ships (Valkyrien Skies 2 / Eureka / Clockwork)
// Mounting Iron Blocks, Industrial Iron Blocks, or Iron Bars along your ship's bow/waterline
// shatters ice, frosted ice, and packed ice in a 3x3x3 area around each iron block as you sail.

var Vector3d = Java.loadClass('org.joml.Vector3d')

var ICEBREAKER_PLATING = {
    'minecraft:iron_block': true,
    'minecraft:iron_bars': true,
    'create:industrial_iron_block': true
}

var BREAKABLE_ICE = {
    'minecraft:ice': true,
    'minecraft:frosted_ice': true,
    'minecraft:packed_ice': true
}

var WATER_OR_ICE = {
    'minecraft:water': true,
    'minecraft:ice': true,
    'minecraft:frosted_ice': true,
    'minecraft:packed_ice': true
}

// Per-ship cache of ship-local iron block coordinates: { shipId: { tick: Number, blocks: [{x,y,z}], lastSound: Number } }
var icebreakerShipCache = {}

function refreshShipIronBlocks(level, ship, nowTick) {
    var aabb = ship.getShipAABB()
    var found = []
    if (!aabb || !aabb.isValid()) {
        return { tick: nowTick, blocks: found, lastSound: 0 }
    }

    var minX = aabb.minX()
    var minY = aabb.minY()
    var minZ = aabb.minZ()
    var maxX = aabb.maxX()
    var maxY = aabb.maxY()
    var maxZ = aabb.maxZ()

    // Safety cap for absurdly massive builds so scanning stays instant
    var vol = (maxX - minX + 1) * (maxY - minY + 1) * (maxZ - minZ + 1)
    if (vol > 24000) {
        return { tick: nowTick, blocks: found, lastSound: 0 }
    }

    var sx, sy, sz, bid
    for (sx = minX; sx <= maxX; sx++) {
        for (sy = minY; sy <= maxY; sy++) {
            for (sz = minZ; sz <= maxZ; sz++) {
                bid = level.getBlock(sx, sy, sz).id
                if (ICEBREAKER_PLATING[bid]) {
                    found.push({ x: sx, y: sy, z: sz })
                }
            }
        }
    }

    var prev = icebreakerShipCache[String(ship.getId())]
    return {
        tick: nowTick,
        blocks: found,
        lastSound: prev ? prev.lastSound : 0
    }
}

function shouldFillWithWater(level, bx, by, bz) {
    if (by <= 62) return true
    if (WATER_OR_ICE[level.getBlock(bx + 1, by, bz).id]) return true
    if (WATER_OR_ICE[level.getBlock(bx - 1, by, bz).id]) return true
    if (WATER_OR_ICE[level.getBlock(bx, by, bz + 1).id]) return true
    if (WATER_OR_ICE[level.getBlock(bx, by, bz - 1).id]) return true
    if (level.getBlock(bx, by - 1, bz).id == 'minecraft:water') return true
    return false
}

LevelEvents.tick(event => {
    var level = event.level
    var nowTick = Number(level.time)

    // Run every 3 ticks for snappy icebreaking with minimal overhead
    if (nowTick % 3 !== 0) return

    var shipWorld = event.server.getShipObjectWorld()
    if (!shipWorld) return

    var loadedShips = shipWorld.getLoadedShips()
    if (!loadedShips || loadedShips.isEmpty()) return

    var dimStr = String(level.dimension)
    var slowTick = (nowTick % 12 === 0)

    loadedShips.forEach(ship => {
        var shipDim = String(ship.getChunkClaimDimension())
        if (!shipDim.endsWith(dimStr)) return

        var vel = ship.getVelocity()
        var vx = Number(vel.x())
        var vy = Number(vel.y())
        var vz = Number(vel.z())
        var speedSq = vx * vx + vy * vy + vz * vz

        // When nearly stationary (e.g. nosed up against an ice sheet), still check every 12 ticks
        if (speedSq < 0.0025 && !slowTick) return

        var shipId = String(ship.getId())
        var entry = icebreakerShipCache[shipId]
        if (!entry || (nowTick - entry.tick) >= 60) {
            entry = refreshShipIronBlocks(level, ship, nowTick)
            icebreakerShipCache[shipId] = entry
        }

        var ironBlocks = entry.blocks
        if (!ironBlocks || ironBlocks.length === 0) return

        // Lead slightly ahead in the movement direction so ice breaks before the hull bounces
        var leadX = 0
        var leadZ = 0
        var hSpeed = Math.sqrt(vx * vx + vz * vz)
        if (hSpeed > 0.05) {
            var lead = Math.min(1.25, hSpeed * 0.35)
            leadX = (vx / hSpeed) * lead
            leadZ = (vz / hSpeed) * lead
        }

        var checked = {}
        var brokenCount = 0
        var soundX = 0
        var soundY = 0
        var soundZ = 0

        var shipToWorld = ship.getShipToWorld()
        var tmpVec = new Vector3d()
        var i, b, cx, cy, cz, dx, dy, dz, bx, by, bz, key, wBlock
        for (i = 0; i < ironBlocks.length; i++) {
            b = ironBlocks[i]
            tmpVec.set(b.x + 0.5, b.y + 0.5, b.z + 0.5)
            shipToWorld.transformPosition(tmpVec)
            cx = Math.floor(Number(tmpVec.x) + leadX)
            cy = Math.floor(Number(tmpVec.y))
            cz = Math.floor(Number(tmpVec.z) + leadZ)

            for (dx = -1; dx <= 1; dx++) {
                for (dy = -1; dy <= 1; dy++) {
                    for (dz = -1; dz <= 1; dz++) {
                        bx = cx + dx
                        by = cy + dy
                        bz = cz + dz
                        key = bx + ',' + by + ',' + bz
                        if (checked[key]) continue
                        checked[key] = true

                        wBlock = level.getBlock(bx, by, bz)
                        if (!BREAKABLE_ICE[wBlock.id]) continue

                        if (shouldFillWithWater(level, bx, by, bz)) {
                            wBlock.set('minecraft:water')
                        } else {
                            wBlock.set('minecraft:air')
                        }

                        if (brokenCount < 6) {
                            event.server.runCommandSilent(
                                `execute in ${dimStr} run particle block minecraft:ice ${bx + 0.5} ${by + 0.5} ${bz + 0.5} 0.3 0.3 0.3 0.08 8`
                            )
                        }
                        soundX = bx + 0.5
                        soundY = by + 0.5
                        soundZ = bz + 0.5
                        brokenCount++
                    }
                }
            }
        }

        if (brokenCount > 0 && (nowTick - entry.lastSound) >= 6) {
            entry.lastSound = nowTick
            event.server.runCommandSilent(
                `execute in ${dimStr} run playsound minecraft:block.glass.break block @a ${soundX} ${soundY} ${soundZ} 0.7 0.85`
            )
        }
    })
})

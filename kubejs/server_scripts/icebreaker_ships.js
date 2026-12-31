// KubeJS 6 (1.20.1 Forge) - Ironclad Icebreaker Ships (Valkyrien Skies 2 / Eureka / Clockwork)
// Mounting Iron Blocks, Industrial Iron Blocks, or Iron Bars along your ship's bow/waterline
// shatters ice, frosted ice, and packed ice within 6 blocks horizontally (and +/-2 vertically) as you sail.

var Vector3d = Java.loadClass('org.joml.Vector3d')
var MutableBlockPos = Java.loadClass('net.minecraft.core.BlockPos$MutableBlockPos')
var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
var BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

var ICE_RADIUS = 6
var ICE_RADIUS_SQ = ICE_RADIUS * ICE_RADIUS
var ICE_VERT_RANGE = 2

var BLOCK_AIR = Blocks.AIR
var BLOCK_WATER = Blocks.WATER
var BLOCK_ICE = Blocks.ICE
var BLOCK_FROSTED_ICE = Blocks.FROSTED_ICE
var BLOCK_PACKED_ICE = Blocks.PACKED_ICE
var BLOCK_IRON = Blocks.IRON_BLOCK
var BLOCK_IRON_BARS = Blocks.IRON_BARS
var BLOCK_INDUSTRIAL_IRON = BuiltInRegistries.BLOCK.get(new ResourceLocation('create', 'industrial_iron_block'))

var STATE_WATER = BLOCK_WATER.defaultBlockState()
var STATE_AIR = BLOCK_AIR.defaultBlockState()

// Per-ship cache of ship-local iron block coordinates: { shipId: { tick: Number, blocks: [{x,y,z}], lastSound: Number } }
var icebreakerShipCache = {}

function isIcebreakerPlating(blk) {
    return blk === BLOCK_IRON || blk === BLOCK_IRON_BARS || (BLOCK_INDUSTRIAL_IRON !== BLOCK_AIR && blk === BLOCK_INDUSTRIAL_IRON)
}

function isBreakableIce(blk) {
    return blk === BLOCK_ICE || blk === BLOCK_FROSTED_ICE || blk === BLOCK_PACKED_ICE
}

function isWaterOrIce(blk) {
    return blk === BLOCK_WATER || blk === BLOCK_ICE || blk === BLOCK_FROSTED_ICE || blk === BLOCK_PACKED_ICE
}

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

    var mpos = new MutableBlockPos()
    var sx, sy, sz, blk
    for (sx = minX; sx <= maxX; sx++) {
        for (sy = minY; sy <= maxY; sy++) {
            for (sz = minZ; sz <= maxZ; sz++) {
                blk = level.getBlockState(mpos.set(sx, sy, sz)).getBlock()
                if (isIcebreakerPlating(blk)) {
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

function shouldFillWithWater(level, mpos, bx, by, bz) {
    if (by <= 62) return true
    if (isWaterOrIce(level.getBlockState(mpos.set(bx + 1, by, bz)).getBlock())) return true
    if (isWaterOrIce(level.getBlockState(mpos.set(bx - 1, by, bz)).getBlock())) return true
    if (isWaterOrIce(level.getBlockState(mpos.set(bx, by, bz + 1)).getBlock())) return true
    if (isWaterOrIce(level.getBlockState(mpos.set(bx, by, bz - 1)).getBlock())) return true
    if (level.getBlockState(mpos.set(bx, by - 1, bz)).getBlock() === BLOCK_WATER) return true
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

        // Lead ahead in movement direction so ice breaks smoothly before the hull touches it
        var leadX = 0
        var leadZ = 0
        var hSpeed = Math.sqrt(vx * vx + vz * vz)
        if (hSpeed > 0.05) {
            var lead = Math.min(2.0, hSpeed * 0.45)
            leadX = (vx / hSpeed) * lead
            leadZ = (vz / hSpeed) * lead
        }

        var shipToWorld = ship.getShipToWorld()
        var tmpVec = new Vector3d()
        var mpos = new MutableBlockPos()
        var checkPos = new MutableBlockPos()

        // Deduplicate transformed iron centers and compute tight world scan bounds
        var centers = []
        var seenCenters = {}
        var minX = 2147483647, maxX = -2147483648
        var minY = 2147483647, maxY = -2147483648
        var minZ = 2147483647, maxZ = -2147483648
        var i, b, cx, cy, cz, ckey
        for (i = 0; i < ironBlocks.length; i++) {
            b = ironBlocks[i]
            tmpVec.set(b.x + 0.5, b.y + 0.5, b.z + 0.5)
            shipToWorld.transformPosition(tmpVec)
            cx = Math.floor(Number(tmpVec.x()) + leadX)
            cy = Math.floor(Number(tmpVec.y()))
            cz = Math.floor(Number(tmpVec.z()) + leadZ)
            ckey = cx + ',' + cy + ',' + cz
            if (seenCenters[ckey]) continue
            seenCenters[ckey] = true
            centers.push({ x: cx, y: cy, z: cz })
            if (cx < minX) minX = cx
            if (cx > maxX) maxX = cx
            if (cy < minY) minY = cy
            if (cy > maxY) maxY = cy
            if (cz < minZ) minZ = cz
            if (cz > maxZ) maxZ = cz
        }

        var scanMinX = minX - ICE_RADIUS
        var scanMaxX = maxX + ICE_RADIUS
        var scanMinY = minY - ICE_VERT_RANGE
        var scanMaxY = maxY + ICE_VERT_RANGE
        var scanMinZ = minZ - ICE_RADIUS
        var scanMaxZ = maxZ + ICE_RADIUS

        var brokenCount = 0
        var soundX = 0
        var soundY = 0
        var soundZ = 0

        var bx, by, bz, blk, j, c, dx, dy, dz, inRange
        for (bx = scanMinX; bx <= scanMaxX; bx++) {
            for (bz = scanMinZ; bz <= scanMaxZ; bz++) {
                // Quick column check: is (bx, bz) within 6 blocks horizontally of ANY iron block?
                inRange = false
                for (j = 0; j < centers.length; j++) {
                    c = centers[j]
                    dx = bx - c.x
                    dz = bz - c.z
                    if (dx * dx + dz * dz <= ICE_RADIUS_SQ) {
                        inRange = true
                        break
                    }
                }
                if (!inRange) continue

                for (by = scanMinY; by <= scanMaxY; by++) {
                    blk = level.getBlockState(mpos.set(bx, by, bz)).getBlock()
                    if (!isBreakableIce(blk)) continue

                    // Verify vertical proximity to at least one in-range iron block
                    inRange = false
                    for (j = 0; j < centers.length; j++) {
                        c = centers[j]
                        dy = by - c.y
                        if (dy < -ICE_VERT_RANGE || dy > ICE_VERT_RANGE) continue
                        dx = bx - c.x
                        dz = bz - c.z
                        if (dx * dx + dz * dz <= ICE_RADIUS_SQ) {
                            inRange = true
                            break
                        }
                    }
                    if (!inRange) continue

                    if (shouldFillWithWater(level, checkPos, bx, by, bz)) {
                        level.setBlock(mpos.immutable(), STATE_WATER, 3)
                    } else {
                        level.setBlock(mpos.immutable(), STATE_AIR, 3)
                    }

                    if (brokenCount < 10) {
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

        if (brokenCount > 0 && (nowTick - entry.lastSound) >= 6) {
            entry.lastSound = nowTick
            event.server.runCommandSilent(
                `execute in ${dimStr} run playsound minecraft:block.glass.break block @a ${soundX} ${soundY} ${soundZ} 0.7 0.85`
            )
        }
    })
})

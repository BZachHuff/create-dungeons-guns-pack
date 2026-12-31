// KubeJS 6 (1.20.1 Forge) - Floating Snow Auto-Cleanup
// Automatically clears unsupported floating snow blocks / layers left behind when trees
// are cut down (e.g. Weather2 snow buildup on canopies after TreeChop / axe / leaf decay).
// Protects living trees, ground snow drifts, and player snow builds via connected-cluster support checks.

var MutableBlockPos = Java.loadClass('net.minecraft.core.BlockPos$MutableBlockPos')
var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
var LeavesBlock = Java.loadClass('net.minecraft.world.level.block.LeavesBlock')
var HeightmapTypes = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var ParticleTypes = Java.loadClass('net.minecraft.core.particles.ParticleTypes')

var BLOCK_SNOW = Blocks.SNOW
var BLOCK_SNOW_BLOCK = Blocks.SNOW_BLOCK
var STATE_AIR = Blocks.AIR.defaultBlockState()

var SCAN_INTERVAL_TICKS = 15   // Every 0.75 seconds
var SAMPLES_PER_PLAYER = 48    // Random sky columns tested per player per interval
var SCAN_RADIUS = 56           // Horizontal radius around each player
var MAX_CLUSTER_BLOCKS = 256   // Safety cap for connected floating snow clusters
var MAX_CLUSTERS_PER_TICK = 4  // Smooth rate cap per tick
var MAX_PARTICLE_BURSTS = 12   // Cap particles per cleared cluster

// Per-player debounce tick for immediate post-chop sweeps
var lastChopSweepTick = {}

function isSnowBlock(blk) {
    return blk === BLOCK_SNOW_BLOCK || blk === BLOCK_SNOW
}

function tryClearFloatingSnowCluster(level, mpos, startX, startY, startZ) {
    var minY = Number(level.getMinBuildHeight())
    var maxY = Number(level.getMaxBuildHeight()) - 1
    if (startY < minY || startY > maxY) return 0
    if (!level.isLoaded(mpos.set(startX, startY, startZ))) return 0

    var st = level.getBlockState(mpos)
    if (!isSnowBlock(st.getBlock())) return 0

    // Fast O(1) pre-check: walk straight down through contiguous snow to see what's underneath
    var botY = startY
    var steps = 0
    while (botY > minY && steps < 16) {
        st = level.getBlockState(mpos.set(startX, botY - 1, startZ))
        if (isSnowBlock(st.getBlock())) {
            botY--
            steps++
        } else {
            // If anything non-air is directly underneath, this snow is supported
            if (!st.isAir()) return 0
            break
        }
    }
    if (steps >= 16 || botY <= minY) return 0

    // Bounded 6-directional BFS over connected snow blocks/layers
    var visited = {}
    var cluster = []
    var startKey = startX + ',' + botY + ',' + startZ
    visited[startKey] = true
    cluster.push({ x: startX, y: botY, z: startZ })

    var head = 0
    var cur, cx, cy, cz, nx, ny, nz, key, blk, d
    var horizDX = [1, -1, 0, 0]
    var horizDZ = [0, 0, 1, -1]

    while (head < cluster.length) {
        cur = cluster[head++]
        cx = cur.x
        cy = cur.y
        cz = cur.z

        // 1. Check directly BELOW (any non-air, non-snow block = supported, including living leaves & ground)
        ny = cy - 1
        if (ny < minY) return 0
        if (!level.isLoaded(mpos.set(cx, ny, cz))) return 0
        st = level.getBlockState(mpos)
        blk = st.getBlock()
        if (isSnowBlock(blk)) {
            key = cx + ',' + ny + ',' + cz
            if (!visited[key]) {
                if (cluster.length >= MAX_CLUSTER_BLOCKS) return 0
                visited[key] = true
                cluster.push({ x: cx, y: ny, z: cz })
            }
        } else if (!st.isAir()) {
            return 0
        }

        // 2. Check directly ABOVE (snow stacks/layers get cleared together; non-snow blocks = supported/player-placed)
        ny = cy + 1
        if (ny <= maxY) {
            if (!level.isLoaded(mpos.set(cx, ny, cz))) return 0
            st = level.getBlockState(mpos)
            blk = st.getBlock()
            if (isSnowBlock(blk)) {
                key = cx + ',' + ny + ',' + cz
                if (!visited[key]) {
                    if (cluster.length >= MAX_CLUSTER_BLOCKS) return 0
                    visited[key] = true
                    cluster.push({ x: cx, y: ny, z: cz })
                }
            } else if (!st.isAir()) {
                return 0
            }
        }

        // 3. Check 4 HORIZONTAL neighbors (touching any non-leaf solid block = supported build/terrain)
        for (d = 0; d < 4; d++) {
            nx = cx + horizDX[d]
            nz = cz + horizDZ[d]
            if (!level.isLoaded(mpos.set(nx, cy, nz))) return 0
            st = level.getBlockState(mpos)
            blk = st.getBlock()
            if (isSnowBlock(blk)) {
                key = nx + ',' + cy + ',' + nz
                if (!visited[key]) {
                    if (cluster.length >= MAX_CLUSTER_BLOCKS) return 0
                    visited[key] = true
                    cluster.push({ x: nx, y: cy, z: nz })
                }
            } else if (!st.isAir() && !(blk instanceof LeavesBlock)) {
                return 0
            }
        }
    }

    // Confirmed unsupported floating snow cluster: remove top-to-bottom so upper layers clear cleanly
    cluster.sort(function (a, b) { return b.y - a.y })

    var total = cluster.length
    var particleStep = total > MAX_PARTICLE_BURSTS ? Math.ceil(total / MAX_PARTICLE_BURSTS) : 1
    var idx, b

    for (idx = 0; idx < total; idx++) {
        b = cluster[idx]
        level.setBlock(mpos.set(b.x, b.y, b.z).immutable(), STATE_AIR, 3)
        if (idx % particleStep === 0) {
            try {
                level.sendParticles(
                    ParticleTypes.SNOWFLAKE,
                    b.x + 0.5, b.y + 0.5, b.z + 0.5,
                    4, 0.35, 0.25, 0.35, 0.02
                )
            } catch (e) {}
        }
    }

    return total
}

function checkColumnTop(level, mpos, x, z) {
    if (!level.isLoaded(mpos.set(x, 64, z))) return 0
    var topY = Number(level.getHeight(HeightmapTypes.MOTION_BLOCKING, x, z))
    var minY = Number(level.getMinBuildHeight())
    if (topY <= minY) return 0

    var offset, y, blk, cleared
    for (offset = 0; offset <= 2; offset++) {
        y = topY - offset
        if (y < minY) break
        blk = level.getBlockState(mpos.set(x, y, z)).getBlock()
        if (isSnowBlock(blk)) {
            cleared = tryClearFloatingSnowCluster(level, mpos, x, y, z)
            if (cleared > 0) return cleared
            break
        }
    }
    return 0
}

// 1. Periodic sweep around online players (cleans existing floating snow + leaf decay leftovers)
LevelEvents.tick(event => {
    var level = event.level
    if (String(level.dimension) !== 'minecraft:overworld') return
    if (Number(level.time) % SCAN_INTERVAL_TICKS !== 0) return

    var players = level.players
    if (!players || players.isEmpty()) return

    var mpos = new MutableBlockPos()
    var clustersCleared = 0
    var i, p, px, pz, s, rx, rz

    for (i = 0; i < players.size(); i++) {
        if (clustersCleared >= MAX_CLUSTERS_PER_TICK) break
        p = players.get(i)
        if (!p) continue
        px = Math.floor(Number(p.getX()))
        pz = Math.floor(Number(p.getZ()))

        for (s = 0; s < SAMPLES_PER_PLAYER; s++) {
            if (clustersCleared >= MAX_CLUSTERS_PER_TICK) break
            rx = px + Math.floor((Math.random() * 2 - 1) * SCAN_RADIUS)
            rz = pz + Math.floor((Math.random() * 2 - 1) * SCAN_RADIUS)
            if (checkColumnTop(level, mpos, rx, rz) > 0) {
                clustersCleared++
            }
        }
    }
})

// 2. Immediate sweep right after chopping logs or breaking leaves (feels instant with TreeChop)
BlockEvents.broken(event => {
    var level = event.level
    if (!level || String(level.dimension) !== 'minecraft:overworld') return

    var eventBlock = event.block
    if (!eventBlock || (!eventBlock.hasTag('minecraft:logs') && !eventBlock.hasTag('minecraft:leaves'))) return

    var nowTick = Number(level.time)
    var key = event.player ? String(event.player.uuid) : 'world'
    var prevTick = lastChopSweepTick[key]
    if (prevTick !== undefined && (nowTick - prevTick) < 12) return
    lastChopSweepTick[key] = nowTick

    var bx = Number(event.block.x)
    var by = Number(event.block.y)
    var bz = Number(event.block.z)

    event.server.scheduleInTicks(6, function () {
        var mpos = new MutableBlockPos()
        var dx, dz, rx, rz, topY, scanMaxY, y, blk

        for (dx = -6; dx <= 6; dx++) {
            for (dz = -6; dz <= 6; dz++) {
                rx = bx + dx
                rz = bz + dz
                checkColumnTop(level, mpos, rx, rz)

                // Also catch under-canopy floating snow right above the felled tree trunk
                if (dx >= -4 && dx <= 4 && dz >= -4 && dz <= 4 && level.isLoaded(mpos.set(rx, 64, rz))) {
                    topY = Number(level.getHeight(HeightmapTypes.MOTION_BLOCKING, rx, rz))
                    scanMaxY = Math.min(topY - 1, by + 22)
                    for (y = by + 1; y <= scanMaxY; y++) {
                        blk = level.getBlockState(mpos.set(rx, y, rz)).getBlock()
                        if (isSnowBlock(blk)) {
                            tryClearFloatingSnowCluster(level, mpos, rx, y, rz)
                        }
                    }
                }
            }
        }
    })
})

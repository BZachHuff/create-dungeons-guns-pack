// KubeJS 6 (1.20.1 Forge) - Rain Melts Snow
// Gently melts sky-exposed snow layers (layer-by-layer) wherever warm rain is falling
// from either Weather2 localized rainstorms or vanilla rain. Zero restart, minimal TPS cost.

var MutableBlockPos = Java.loadClass('net.minecraft.core.BlockPos$MutableBlockPos')
var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
var SnowLayerBlock = Java.loadClass('net.minecraft.world.level.block.SnowLayerBlock')
var HeightmapTypes = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var JavaInteger = Java.loadClass('java.lang.Integer')

var W2ServerTickHandler = null
var W2StormObject = null
try {
    W2ServerTickHandler = Java.loadClass('weather2.ServerTickHandler')
    W2StormObject = Java.loadClass('weather2.weathersystem.storm.StormObject')
} catch (e) {
    W2ServerTickHandler = null
}

var BLOCK_SNOW = Blocks.SNOW
var STATE_AIR = Blocks.AIR.defaultBlockState()
var PROP_LAYERS = SnowLayerBlock.LAYERS

var MELT_INTERVAL_TICKS = 10   // Every 0.5 seconds
var SAMPLES_PER_PLAYER = 24    // Random surface columns tested per player per interval
var MELT_RADIUS = 48           // Blocks around each player in rain

function isWeather2RainAt(level, x, z) {
    if (W2ServerTickHandler == null || W2StormObject == null) return false
    try {
        var wm = W2ServerTickHandler.getWeatherManagerFor(level)
        if (!wm) return false
        var storms = wm.getStormObjects()
        if (!storms) return false
        var count = storms.size()
        var i, obj, pos, dx, dz, rad
        for (i = 0; i < count; i++) {
            obj = storms.get(i)
            if (!obj || !(obj instanceof W2StormObject)) continue
            if (!obj.attrib_precipitation) continue
            // Skip cold snowstorms
            if (obj.canSnowFromCloudTemperature) continue
            pos = obj.pos
            if (!pos) continue
            dx = Number(pos.x()) - x
            dz = Number(pos.z()) - z
            rad = Number(obj.getSize())
            if (rad < 32) rad = 32
            if ((dx * dx + dz * dz) <= (rad * rad)) {
                return true
            }
        }
    } catch (e) {}
    return false
}

LevelEvents.tick(event => {
    var level = event.level
    if (String(level.dimension) !== 'minecraft:overworld') return
    if (Number(level.time) % MELT_INTERVAL_TICKS !== 0) return

    var players = level.players
    if (!players || players.isEmpty()) return

    var vanillaRaining = Boolean(level.isRaining())
    var mpos = new MutableBlockPos()
    var i, p, px, pz, rainingHere, s, rx, rz, topY, state, layers, biome

    for (i = 0; i < players.size(); i++) {
        p = players.get(i)
        if (!p) continue
        px = Math.floor(Number(p.getX()))
        pz = Math.floor(Number(p.getZ()))

        rainingHere = vanillaRaining || isWeather2RainAt(level, px, pz)
        if (!rainingHere) continue

        for (s = 0; s < SAMPLES_PER_PLAYER; s++) {
            rx = px + Math.floor((Math.random() * 2 - 1) * MELT_RADIUS)
            rz = pz + Math.floor((Math.random() * 2 - 1) * MELT_RADIUS)

            // Skip unloaded chunks cleanly
            if (!level.isLoaded(mpos.set(rx, 64, rz))) continue

            topY = Number(level.getHeight(HeightmapTypes.MOTION_BLOCKING, rx, rz))
            if (topY <= level.getMinBuildHeight()) continue

            // Check top surface block (snow layer sits at topY or topY - 1 depending on heightmap)
            state = level.getBlockState(mpos.set(rx, topY, rz))
            if (state.getBlock() !== BLOCK_SNOW) {
                state = level.getBlockState(mpos.set(rx, topY - 1, rz))
                if (state.getBlock() !== BLOCK_SNOW) continue
            }

            // Must be exposed to open sky and warm enough for rain (not snowing at this spot)
            if (!level.canSeeSky(mpos)) continue
            biome = level.getBiome(mpos).value()
            if (biome && biome.coldEnoughToSnow(mpos)) continue

            layers = Number(state.getValue(PROP_LAYERS))
            if (layers > 1) {
                level.setBlock(mpos.immutable(), state.setValue(PROP_LAYERS, JavaInteger.valueOf(layers - 1)), 3)
            } else {
                level.setBlock(mpos.immutable(), STATE_AIR, 3)
            }
        }
    }
})

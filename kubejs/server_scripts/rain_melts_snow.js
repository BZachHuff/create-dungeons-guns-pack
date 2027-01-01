// KubeJS 6 (1.20.1 Forge) - Rain & Thunderstorm Melts Snow
// Melts sky-exposed snow layers (layer-by-layer) wherever warm rain or thunderstorms fall
// from either Weather2 localized storms or vanilla rain. Scales up melt speed during thunderstorms
// and works even during Serene Seasons winter when Weather2 drops warm liquid rain.

var MutableBlockPos = Java.loadClass('net.minecraft.core.BlockPos$MutableBlockPos')
var Blocks = Java.loadClass('net.minecraft.world.level.block.Blocks')
var SnowLayerBlock = Java.loadClass('net.minecraft.world.level.block.SnowLayerBlock')
var HeightmapTypes = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var JavaInteger = Java.loadClass('java.lang.Integer')

var W2ServerTickHandler = null
var W2StormObject = null
var W2_STATE_THUNDER = 2
try {
    W2ServerTickHandler = Java.loadClass('weather2.ServerTickHandler')
    W2StormObject = Java.loadClass('weather2.weathersystem.storm.StormObject')
    W2_STATE_THUNDER = Number(W2StormObject.STATE_THUNDER)
} catch (e) {
    W2ServerTickHandler = null
}

var BLOCK_SNOW = Blocks.SNOW
var STATE_AIR = Blocks.AIR.defaultBlockState()
var PROP_LAYERS = SnowLayerBlock.LAYERS

// Pre-build layer BlockStates 1..8 using explicit string keys so Rhino never calls Integer.valueOf("3.0")
var SNOW_LAYER_STATES = {}
SNOW_LAYER_STATES[1] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('1'))
SNOW_LAYER_STATES[2] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('2'))
SNOW_LAYER_STATES[3] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('3'))
SNOW_LAYER_STATES[4] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('4'))
SNOW_LAYER_STATES[5] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('5'))
SNOW_LAYER_STATES[6] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('6'))
SNOW_LAYER_STATES[7] = BLOCK_SNOW.defaultBlockState().setValue(PROP_LAYERS, JavaInteger.valueOf('7'))

var MELT_INTERVAL_TICKS = 5        // Every 0.25 seconds
var RAIN_SAMPLES_PER_PLAYER = 120  // Columns sampled per interval in normal rain
var THUNDER_SAMPLES_PER_PLAYER = 240 // Columns sampled per interval in thunderstorms
var RAIN_MAX_MELTS = 28            // Max block changes per player per interval in rain (smooth client FPS)
var THUNDER_MAX_MELTS = 56         // Max block changes per player per interval in thunder
var MELT_RADIUS = 44               // Horizontal radius around each player in rain

// Returns: 0 = no Weather2 warm rain, 1 = Weather2 rainstorm, 2 = Weather2 thunderstorm/heavy storm
function getWeather2RainIntensityAt(level, x, z) {
    if (W2ServerTickHandler == null || W2StormObject == null) return 0
    var best = 0
    try {
        var wm = W2ServerTickHandler.getWeatherManagerFor(level)
        if (!wm) return 0
        var storms = wm.getStormObjects()
        if (!storms) return 0
        var count = storms.size()
        var i, obj, pos, dx, dz, rad, stage
        for (i = 0; i < count; i++) {
            obj = storms.get(i)
            if (!obj || !(obj instanceof W2StormObject)) continue
            if (!obj.attrib_precipitation) continue
            // Skip cold Weather2 snowstorms
            if (obj.canSnowFromCloudTemperature) continue
            pos = obj.pos
            if (!pos) continue
            dx = Number(pos.x()) - x
            dz = Number(pos.z()) - z
            rad = Number(obj.getSize())
            if (rad < 48) rad = 48
            if ((dx * dx + dz * dz) <= (rad * rad)) {
                stage = Number(obj.levelCurIntensityStage)
                if (stage >= W2_STATE_THUNDER) {
                    return 2
                }
                if (best < 1) best = 1
            }
        }
    } catch (e) {}
    return best
}

LevelEvents.tick(event => {
    var level = event.level
    if (String(level.dimension) !== 'minecraft:overworld') return
    if (Number(level.time) % MELT_INTERVAL_TICKS !== 0) return

    var players = level.players
    if (!players || players.isEmpty()) return

    var vanillaRaining = Boolean(level.isRaining())
    var vanillaThundering = Boolean(level.isThundering())
    var mpos = new MutableBlockPos()
    var i, p, px, pz, w2Intensity, isThunder, samples, maxMelts, melts, s, rx, rz, topY, state, layers, biome

    for (i = 0; i < players.size(); i++) {
        p = players.get(i)
        if (!p) continue
        px = Math.floor(Number(p.getX()))
        pz = Math.floor(Number(p.getZ()))

        w2Intensity = getWeather2RainIntensityAt(level, px, pz)
        if (w2Intensity === 0 && !vanillaRaining) continue

        isThunder = (w2Intensity >= 2) || vanillaThundering
        samples = isThunder ? THUNDER_SAMPLES_PER_PLAYER : RAIN_SAMPLES_PER_PLAYER
        maxMelts = isThunder ? THUNDER_MAX_MELTS : RAIN_MAX_MELTS
        melts = 0

        for (s = 0; s < samples && melts < maxMelts; s++) {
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

            // Must be exposed to open sky
            if (!level.canSeeSky(mpos)) continue

            // For vanilla rain (no Weather2 warm storm overhead), skip freezing spots where vanilla drops snow.
            // For Weather2 warm rainstorms/thunderstorms, Weather2 already verified !canSnowFromCloudTemperature
            // so liquid rain still melts snow even during Serene Seasons winter.
            if (w2Intensity === 0) {
                biome = level.getBiome(mpos).value()
                if (biome && biome.coldEnoughToSnow(mpos)) continue
            }

            layers = Number(state.getValue(PROP_LAYERS)) | 0
            if (layers > 1 && SNOW_LAYER_STATES[layers - 1]) {
                level.setBlock(mpos.immutable(), SNOW_LAYER_STATES[layers - 1], 3)
            } else {
                level.setBlock(mpos.immutable(), STATE_AIR, 3)
            }
            melts++
        }
    }
})

// KubeJS 6 (1.20.1 Forge) - Top-Center Scrolling Compass + Coordinates + Active Weather HUD
// Pure client-side HUD rendered via KubeJS PaintScreenEventJS (60+ FPS smooth interpolation).

var COMPASS_HALF_W = 76
var COMPASS_Y = 4
var COMPASS_H = 13
var COMPASS_FADE_EDGE = 16
var COMPASS_Z = 0
var SIDE_GAP = 4
var SIDE_PAD_X = 5
var RAD_TO_DEG = 57.29577951308232

var COMPASS_DIRS = [
    { deg: 0,   text: Text.of('S'),  hw: 3, rgb: 0xFFFFFF },
    { deg: 45,  text: Text.of('SW'), hw: 6, rgb: 0xB8C2D0 },
    { deg: 90,  text: Text.of('W'),  hw: 3, rgb: 0xFFFFFF },
    { deg: 135, text: Text.of('NW'), hw: 6, rgb: 0xB8C2D0 },
    { deg: 180, text: Text.of('N'),  hw: 3, rgb: 0xFF5A5A },
    { deg: 225, text: Text.of('NE'), hw: 6, rgb: 0xB8C2D0 },
    { deg: 270, text: Text.of('E'),  hw: 3, rgb: 0xFFFFFF },
    { deg: 315, text: Text.of('SE'), hw: 6, rgb: 0xB8C2D0 }
]

// Optional Weather2 client bindings (safe if Weather2 isn't loaded)
var W2ClientTickHandler = null
var W2StormObject = null
var W2ParticleStorm = null
try {
    W2ClientTickHandler = Java.loadClass('weather2.ClientTickHandler')
    W2StormObject = Java.loadClass('weather2.weathersystem.storm.StormObject')
    W2ParticleStorm = Java.loadClass('weather2.weathersystem.storm.WeatherObjectParticleStorm')
} catch (e) {
    W2ClientTickHandler = null
}

// Cached HUD pill state (updated in ClientEvents.tick to keep paintScreen allocation-free)
var hudCoordStr = '0, 0, 0'
var hudCoordComp = Text.of(hudCoordStr)
var hudWeatherStr = 'Clear'
var hudWeatherComp = Text.of(hudWeatherStr)
var hudWeatherColor = (0xFFE8EEF5 | 0)
var hudTickCounter = 0
var lastCompassDeg = 0
var hudDebugLogged = false

function approxTextWidth(font, str) {
    if (font) {
        try {
            return Number(font.width(str))
        } catch (e) {}
    }
    var w = 0
    var i, ch
    for (i = 0; i < str.length; i++) {
        ch = str.charAt(i)
        if (ch === 'i' || ch === 'l' || ch === '!' || ch === '.' || ch === ',' || ch === ':') w += 2
        else if (ch === 'I' || ch === 't' || ch === ' ') w += 4
        else if (ch === 'f' || ch === 'k') w += 5
        else w += 6
    }
    return w
}

function isValidNum(n) {
    return typeof n === 'number' && !isNaN(n) && isFinite(n)
}

function getVecCoord(v, axis) {
    if (!v) return NaN
    try {
        // JOML Vector3f/Vector3fc has pure method get(int) with no field-name collision
        if (typeof v.get === 'function') {
            var idx = axis === 'x' ? 0 : (axis === 'y' ? 1 : 2)
            var g = Number(v.get(idx))
            if (isValidNum(g)) return g
        }
    } catch (e) {}
    try {
        var val
        if (axis === 'x') val = typeof v.x === 'function' ? v.x() : v.x
        else if (axis === 'y') val = typeof v.y === 'function' ? v.y() : v.y
        else val = typeof v.z === 'function' ? v.z() : v.z
        var num = Number(val)
        if (isValidNum(num)) return num
    } catch (e) {}
    return NaN
}

function getMainCameraSafe(mc) {
    if (!mc) return null
    var gr = null
    try { gr = mc.gameRenderer } catch (e) {}
    if (!gr) return null
    try { if (typeof gr.getMainCamera === 'function') return gr.getMainCamera() } catch (e) {}
    try { if (gr.mainCamera) return gr.mainCamera } catch (e) {}
    try { if (typeof gr.m_109153_ === 'function') return gr.m_109153_() } catch (e) {}
    return null
}

function getCameraLookSafe(cam) {
    if (!cam) return null
    try { if (typeof cam.getLookVector === 'function') return cam.getLookVector() } catch (e) {}
    try { if (cam.lookVector) return cam.lookVector } catch (e) {}
    try { if (typeof cam.m_253058_ === 'function') return cam.m_253058_() } catch (e) {}
    return null
}

function getCameraPosSafe(cam) {
    if (!cam) return null
    try { if (typeof cam.getPosition === 'function') return cam.getPosition() } catch (e) {}
    try { if (cam.position) return cam.position } catch (e) {}
    try { if (typeof cam.m_90583_ === 'function') return cam.m_90583_() } catch (e) {}
    return null
}

function getWorldPosition(mc, player) {
    var px = Number(player.x)
    var py = Number(player.y)
    var pz = Number(player.z)
    // When mounted on a Valkyrien Skies ship, entity coordinates can be in shipyard space
    if (!isValidNum(px) || !isValidNum(pz) || Math.abs(px) > 500000 || Math.abs(pz) > 500000) {
        try {
            var inst = mc || (typeof Client !== 'undefined' ? Client : null)
            var cam = getMainCameraSafe(inst)
            var pos = getCameraPosSafe(cam)
            if (pos != null) {
                var cx = getVecCoord(pos, 'x')
                var cy = getVecCoord(pos, 'y')
                var cz = getVecCoord(pos, 'z')
                if (isValidNum(cx) && isValidNum(cy) && isValidNum(cz)) {
                    return { x: cx, y: cy, z: cz }
                }
            }
        } catch (e) {}
    }
    return {
        x: isValidNum(px) ? px : 0,
        y: isValidNum(py) ? py : 0,
        z: isValidNum(pz) ? pz : 0
    }
}

function getWorldHeadingDeg(event) {
    // Camera.getLookVector() includes Valkyrien Skies ship-to-world rotation when at a ship helm,
    // whereas player.getViewYRot() stays frozen in ship-local space.
    var mc = event.mc || (typeof Client !== 'undefined' ? Client : null)
    var cam = getMainCameraSafe(mc)
    var look = getCameraLookSafe(cam)
    if (look != null) {
        var lx = getVecCoord(look, 'x')
        var lz = getVecCoord(look, 'z')
        if (isValidNum(lx) && isValidNum(lz)) {
            var horizSq = lx * lx + lz * lz
            if (horizSq > 0.0004) {
                var rad = (typeof JavaMath !== 'undefined' && JavaMath.atan2)
                    ? Number(JavaMath.atan2(-lx, lz))
                    : Number(Math.atan2(-lx, lz))
                var camDeg = rad * RAD_TO_DEG
                try {
                    if (mc && mc.options && mc.options.cameraType && mc.options.cameraType.isMirrored()) {
                        camDeg += 180.0
                    }
                } catch (e2) {}
                if (isValidNum(camDeg)) {
                    lastCompassDeg = ((camDeg % 360) + 360) % 360
                }
            }
            if (!hudDebugLogged) {
                hudDebugLogged = true
                console.info('[CompassHUD] using mainCamera lookVector: lx=' + lx + ' lz=' + lz + ' deg=' + lastCompassDeg)
            }
            return isValidNum(lastCompassDeg) ? lastCompassDeg : 0
        }
    }

    var rawYaw = NaN
    try {
        if (event.player && typeof event.player.getViewYRot === 'function') {
            rawYaw = Number(event.player.getViewYRot(event.delta))
        }
    } catch (e) {}
    if (!isValidNum(rawYaw)) {
        try { rawYaw = Number(event.player.yaw) } catch (e) {}
    }
    if (!isValidNum(rawYaw)) {
        try { rawYaw = Number(event.player.yRot) } catch (e) {}
    }
    if (isValidNum(rawYaw)) {
        lastCompassDeg = ((rawYaw % 360) + 360) % 360
    }
    if (!hudDebugLogged) {
        hudDebugLogged = true
        console.info('[CompassHUD] fallback yaw: cam=' + (cam != null) + ' look=' + (look != null) + ' rawYaw=' + rawYaw + ' deg=' + lastCompassDeg)
    }
    return isValidNum(lastCompassDeg) ? lastCompassDeg : 0
}

function detectWeatherCondition(player, worldPos) {
    var level = player.level
    var dim = String(level.dimension)
    if (dim === 'minecraft:the_nether') return { label: 'Nether', color: 0xFFFF8866 | 0 }
    if (dim === 'minecraft:the_end') return { label: 'The End', color: 0xFFD0A8FF | 0 }
    if (dim.indexOf('dungeon') >= 0 || dim.indexOf('pocket') >= 0) {
        return { label: 'Dungeon', color: 0xFFC5B4E3 | 0 }
    }

    var px = worldPos ? worldPos.x : Number(player.x)
    var pz = worldPos ? worldPos.z : Number(player.z)

    // 1. Check Weather2 localized storm & wind state
    if (W2ClientTickHandler != null) {
        try {
            var wm = W2ClientTickHandler.weatherManager
            if (wm != null) {
                var storms = wm.getStormObjects()
                var bestRank = 0
                var bestLabel = null
                var bestColor = 0xFFE8EEF5 | 0
                var stormNearby = false

                if (storms != null) {
                    var count = storms.size()
                    var i, obj, pos, ox, oz, dx, dz, dist, radius, stype, stage, precip, rank, lbl, col
                    for (i = 0; i < count; i++) {
                        obj = storms.get(i)
                        if (!obj) continue
                        pos = obj.pos
                        if (!pos) continue
                        ox = getVecCoord(pos, 'x')
                        oz = getVecCoord(pos, 'z')
                        if (!isValidNum(ox) || !isValidNum(oz)) continue
                        dx = ox - px
                        dz = oz - pz
                        dist = Math.sqrt(dx * dx + dz * dz)
                        radius = Number(obj.getSize())
                        if (radius < 30) radius = 30

                        if (W2ParticleStorm != null && (obj instanceof W2ParticleStorm)) {
                            if (dist <= radius * 1.15) {
                                stype = String(obj.getType())
                                if (stype === 'SANDSTORM') {
                                    rank = 85; lbl = 'Sandstorm'; col = 0xFFE8B86D | 0
                                } else {
                                    rank = 85; lbl = 'Blizzard'; col = 0xFF9BE7FF | 0
                                }
                                if (rank > bestRank) { bestRank = rank; bestLabel = lbl; bestColor = col }
                            } else if (dist <= radius + 140) {
                                stormNearby = true
                            }
                            continue
                        }

                        if (W2StormObject != null && (obj instanceof W2StormObject)) {
                            stage = Number(obj.levelCurIntensityStage)
                            precip = Boolean(obj.attrib_precipitation)
                            if (dist <= radius) {
                                rank = 0; lbl = null; col = 0xFFE8EEF5 | 0
                                if (stage >= Number(W2StormObject.STATE_STAGE1)) {
                                    rank = 100; lbl = 'Tornado'; col = 0xFFFF5555 | 0
                                } else if (stage >= Number(W2StormObject.STATE_FORMING)) {
                                    rank = 90; lbl = 'Funnel Cloud'; col = 0xFFFF7A59 | 0
                                } else if (stage >= Number(W2StormObject.STATE_HAIL)) {
                                    rank = 80; lbl = 'Hailstorm'; col = 0xFF88D4FF | 0
                                } else if (stage >= Number(W2StormObject.STATE_HIGHWIND)) {
                                    rank = 70; lbl = 'Severe Storm'; col = 0xFFFFA94D | 0
                                } else if (stage >= Number(W2StormObject.STATE_THUNDER)) {
                                    rank = 60; lbl = 'Thunderstorm'; col = 0xFFFFD166 | 0
                                } else if (precip) {
                                    if (obj.canSnowFromCloudTemperature) {
                                        rank = 50; lbl = 'Snowing'; col = 0xFFC8F0FF | 0
                                    } else {
                                        rank = 50; lbl = 'Raining'; col = 0xFF74B9FF | 0
                                    }
                                } else if (dist <= radius * 0.85) {
                                    rank = 20; lbl = 'Cloudy'; col = 0xFFB8C2D0 | 0
                                }
                                if (rank > bestRank) { bestRank = rank; bestLabel = lbl; bestColor = col }
                            } else if (dist <= radius + 140 && (precip || stage >= Number(W2StormObject.STATE_THUNDER))) {
                                stormNearby = true
                            }
                        }
                    }
                }

                if (bestLabel != null) {
                    return { label: bestLabel, color: bestColor }
                }

                // Check high ambient wind when not inside a storm cell
                var windMgr = wm.getWindManager()
                if (windMgr != null) {
                    var wSpeed = Number(windMgr.getWindSpeed())
                    if (wSpeed >= 0.8) {
                        return { label: 'Windy', color: 0xFFA8DADC | 0 }
                    }
                }

                if (stormNearby) {
                    return { label: 'Storm Nearby', color: 0xFFD4B483 | 0 }
                }
            }
        } catch (e) {}
    }

    // 2. Fallback to vanilla global weather state
    try {
        if (level.thundering) return { label: 'Thunderstorm', color: 0xFFFFD166 | 0 }
        if (level.raining) return { label: 'Raining', color: 0xFF74B9FF | 0 }
    } catch (e) {}

    return { label: 'Clear', color: 0xFFE8EEF5 | 0 }
}

ClientEvents.tick(event => {
    var player = event.player
    if (!player) return

    hudTickCounter++

    // Update coordinates every 2 ticks (~10 Hz)
    var worldPos = null
    if (hudTickCounter % 2 === 0) {
        worldPos = getWorldPosition(event.mc || null, player)
        var nextCoord = Math.floor(worldPos.x) + ', ' + Math.floor(worldPos.y) + ', ' + Math.floor(worldPos.z)
        if (nextCoord !== hudCoordStr) {
            hudCoordStr = nextCoord
            hudCoordComp = Text.of(nextCoord)
        }
    }

    // Update active weather every 10 ticks (~2 Hz)
    if (hudTickCounter % 10 === 0) {
        if (!worldPos) worldPos = getWorldPosition(event.mc || null, player)
        var res = detectWeatherCondition(player, worldPos)
        if (res.label !== hudWeatherStr || res.color !== hudWeatherColor) {
            hudWeatherStr = res.label
            hudWeatherComp = Text.of(res.label)
            hudWeatherColor = res.color
        }
    }
})

function drawHudBox(event, x, y, w, h) {
    event.rectangle(x, y, COMPASS_Z, w, h, 0x7A101216 | 0)
    event.rectangle(x, y, COMPASS_Z, w, 1, 0x55384050 | 0)
    event.rectangle(x, y + h - 1, COMPASS_Z, w, 1, 0xAA525C70 | 0)
    event.rectangle(x, y, COMPASS_Z, 1, h, 0x66485060 | 0)
    event.rectangle(x + w - 1, y, COMPASS_Z, 1, h, 0x66485060 | 0)
}

ClientEvents.paintScreen(event => {
    if (event.inventory || event.screen != null) return
    if (!event.player) return
    if (event.mc && event.mc.options && event.mc.options.renderDebug) return

    var cx = Math.floor(event.width / 2)
    var left = cx - COMPASS_HALF_W
    var barW = COMPASS_HALF_W * 2

    var coordTextW = approxTextWidth(event.font, hudCoordStr)
    var coordBoxW = coordTextW + SIDE_PAD_X * 2
    var coordBoxX = left - SIDE_GAP - coordBoxW

    var weatherTextW = approxTextWidth(event.font, hudWeatherStr)
    var weatherBoxW = weatherTextW + SIDE_PAD_X * 2
    var weatherBoxX = left + barW + SIDE_GAP

    var playerDeg = getWorldHeadingDeg(event)
    if (!isValidNum(playerDeg)) playerDeg = 0

    // Batch compass bar + side pills + tick marks + center pip in one draw call
    event.setPositionColorShader()
    event.blend(true)
    event.beginQuads(false)

    // Left pill (Coordinates), Center (Compass), Right pill (Weather)
    drawHudBox(event, coordBoxX, COMPASS_Y, coordBoxW, COMPASS_H)
    drawHudBox(event, left, COMPASS_Y, barW, COMPASS_H)
    drawHudBox(event, weatherBoxX, COMPASS_Y, weatherBoxW, COMPASS_H)

    // 15-degree tick marks (skip multiples of 45 where labels sit)
    var deg, diff, dist, alpha, tx, tickColor
    for (deg = 0; deg < 360; deg += 15) {
        if (deg % 45 === 0) continue
        diff = ((deg - playerDeg + 540) % 360) - 180
        dist = Math.abs(diff)
        if (dist > COMPASS_HALF_W - 3) continue

        alpha = 180
        if (dist > COMPASS_HALF_W - COMPASS_FADE_EDGE) {
            alpha = Math.floor(180 * (COMPASS_HALF_W - dist) / COMPASS_FADE_EDGE)
        }
        if (alpha < 16) continue

        tx = cx + diff
        tickColor = ((alpha << 24) | 0xC8D0DC) | 0
        event.rectangle(tx, COMPASS_Y + COMPASS_H - 4, COMPASS_Z, 1, 3, tickColor)
    }

    // Center heading indicator notch (warm gold)
    event.rectangle(cx - 1, COMPASS_Y - 1, COMPASS_Z, 3, 1, 0xFFFFD166 | 0)
    event.rectangle(cx, COMPASS_Y, COMPASS_Z, 1, 2, 0xFFFFD166 | 0)
    event.rectangle(cx, COMPASS_Y + COMPASS_H - 2, COMPASS_Z, 1, 2, 0xFFFFD166 | 0)

    event.end()

    // Draw Coordinates (left) & Active Weather (right)
    event.text(hudCoordComp, coordBoxX + SIDE_PAD_X, COMPASS_Y + 3, 0xFFE8EEF5 | 0, true)
    event.text(hudWeatherComp, weatherBoxX + SIDE_PAD_X, COMPASS_Y + 3, hudWeatherColor, true)

    // Cardinal & intercardinal compass labels
    var i, entry, labelX, labelColor
    for (i = 0; i < COMPASS_DIRS.length; i++) {
        entry = COMPASS_DIRS[i]
        diff = ((entry.deg - playerDeg + 540) % 360) - 180
        dist = Math.abs(diff)
        if (dist > COMPASS_HALF_W - entry.hw - 2) continue

        alpha = 255
        if (dist > COMPASS_HALF_W - COMPASS_FADE_EDGE) {
            alpha = Math.floor(255 * (COMPASS_HALF_W - dist) / COMPASS_FADE_EDGE)
        }
        if (alpha < 24) continue

        labelX = Math.round(cx + diff - entry.hw)
        labelColor = ((alpha << 24) | entry.rgb) | 0
        event.text(entry.text, labelX, COMPASS_Y + 3, labelColor, true)
    }
})

// Move Jade's default top-center tooltip out from behind the compass into the top-left corner
;(function relocateOverlappingJadeTooltip() {
    try {
        var JadeClass = Java.loadClass('snownee.jade.Jade')
        var cfg = JadeClass.CONFIG.get()
        if (!cfg) return
        var overlay = cfg.getOverlay()
        if (!overlay) return
        var posX = Number(overlay.getOverlayPosX())
        var posY = Number(overlay.getOverlayPosY())
        if (posX >= 0.25 && posX <= 0.75 && posY >= 0.90) {
            overlay.setOverlayPosX(0.0)
            overlay.setOverlayPosY(0.99)
            overlay.setAnchorX(0.0)
            overlay.setAnchorY(0.0)
            JadeClass.CONFIG.save()
            console.info('[CompassHUD] Relocated overlapping Jade tooltip to top-left corner (0.0, 0.99)')
        }
    } catch (e) {
        console.warn('[CompassHUD] Jade tooltip relocation skipped: ' + e)
    }
})()

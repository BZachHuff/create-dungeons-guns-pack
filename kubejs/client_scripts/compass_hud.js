// KubeJS 6 (1.20.1 Forge) - Small Scrolling Top-Center Compass HUD
// Pure client-side HUD rendered via KubeJS PaintScreenEventJS (60+ FPS smooth interpolation).

var COMPASS_HALF_W = 76
var COMPASS_Y = 4
var COMPASS_H = 13
var COMPASS_FADE_EDGE = 16
var COMPASS_Z = 0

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

ClientEvents.paintScreen(event => {
    if (event.inventory || event.screen != null) return
    if (!event.player) return
    if (event.mc && event.mc.options && event.mc.options.renderDebug) return

    var cx = Math.floor(event.width / 2)
    var left = cx - COMPASS_HALF_W
    var barW = COMPASS_HALF_W * 2

    var rawYaw = event.player.getViewYRot ? event.player.getViewYRot(event.delta) : event.player.yaw
    var playerDeg = ((rawYaw % 360) + 360) % 360

    // Batch all bar chrome + tick marks + center pip in one draw call
    event.setPositionColorShader()
    event.blend(true)
    event.beginQuads(false)

    // Translucent dark ribbon + subtle borders
    event.rectangle(left, COMPASS_Y, COMPASS_Z, barW, COMPASS_H, 0x7A101216 | 0)
    event.rectangle(left, COMPASS_Y, COMPASS_Z, barW, 1, 0x55384050 | 0)
    event.rectangle(left, COMPASS_Y + COMPASS_H - 1, COMPASS_Z, barW, 1, 0xAA525C70 | 0)
    event.rectangle(left, COMPASS_Y, COMPASS_Z, 1, COMPASS_H, 0x66485060 | 0)
    event.rectangle(left + barW - 1, COMPASS_Y, COMPASS_Z, 1, COMPASS_H, 0x66485060 | 0)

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

    // Cardinal & intercardinal labels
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
        // Minecraft Font treats alpha < 4 as opaque; skip very faint labels
        if (alpha < 24) continue

        labelX = Math.round(cx + diff - entry.hw)
        labelColor = ((alpha << 24) | entry.rgb) | 0
        event.text(entry.text, labelX, COMPASS_Y + 3, labelColor, true)
    }
})

// KubeJS 6 (1.20.1 Forge) - Custom Day/Night Length
// 6x vanilla = 60 min day (0-12000) + 60 min night/twilight (12000-24000) = 2 hours total.
// Keeps doDaylightCycle=true so sleeping, wake_alarm.js, and MineColonies schedules work normally.

var DAY_MULTIPLIER = 6
var NIGHT_MULTIPLIER = 6

var dayLengthLastTime = -1
var dayLengthTickAccum = 0

LevelEvents.tick(event => {
    if (event.level.dimension != 'minecraft:overworld') return

    var curTime = Number(event.level.dayTime())

    if (dayLengthLastTime < 0) {
        dayLengthLastTime = curTime
        dayLengthTickAccum = 0
        return
    }

    var delta = curTime - dayLengthLastTime

    // Normal 1-tick vanilla daylight progression
    if (delta === 1) {
        var timeOfDay = ((dayLengthLastTime % 24000) + 24000) % 24000
        var mult = timeOfDay < 12000 ? DAY_MULTIPLIER : NIGHT_MULTIPLIER

        dayLengthTickAccum++
        if (dayLengthTickAccum < mult) {
            event.level.setDayTime(dayLengthLastTime)
        } else {
            dayLengthTickAccum = 0
            dayLengthLastTime = curTime
        }
    } else {
        // Sleep skip, /time set, or doDaylightCycle=false -> accept without interfering
        dayLengthLastTime = curTime
        dayLengthTickAccum = 0
    }
})

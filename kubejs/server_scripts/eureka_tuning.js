// KubeJS 6 (1.20.1 Forge) - Tune Eureka Ship Engine speed scaling for heavy ironclad ships
// Reduces mass drag penalty so heavy block-built boats with 3-4+ engines cruise briskly (~12-18 b/s).

var TARGET_SPEED_MASS_SCALE = 0.25
var TARGET_MAX_ENGINE_SPEED = 15.0

function applyEurekaTuning() {
    try {
        var EurekaConfig = Java.loadClass('org.valkyrienskies.eureka.EurekaConfig')
        var srv = EurekaConfig.SERVER
        if (!srv) return
        srv.setSpeedMassScale(TARGET_SPEED_MASS_SCALE)
        srv.setMaxSpeedFromEngines(TARGET_MAX_ENGINE_SPEED)
        console.info('[EurekaTuning] Applied speedMassScale=' + srv.getSpeedMassScale() + ', maxSpeedFromEngines=' + srv.getMaxSpeedFromEngines())
    } catch (e) {
        console.warn('[EurekaTuning] Could not apply tuning: ' + e)
    }
}

applyEurekaTuning()
ServerEvents.loaded(() => {
    applyEurekaTuning()
})

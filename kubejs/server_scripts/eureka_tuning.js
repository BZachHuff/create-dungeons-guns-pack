// KubeJS 6 (1.20.1 Forge) - Tune Eureka Ship Engine power & responsiveness for heavy ironclad ships
// Keeps speedMassScale=1.0 (so full thrust force overcomes water drag) while buffing enginePowerLinear 5x
// and halving acceleration lag on heavy ~500-ton ships.

function applyEurekaTuning() {
    try {
        var EurekaConfig = Java.loadClass('org.valkyrienskies.eureka.EurekaConfig')
        var srv = EurekaConfig.SERVER
        if (!srv) return
        srv.setSpeedMassScale(1.0)
        srv.setEnginePowerLinear(2500000.0)
        srv.setMaxSpeedFromEngines(18.0)
        srv.setLinearMassScaling(0.00005)
        srv.setWaterContactRequiredForNonFlyingShipEngine(0.02)
        console.info(
            '[EurekaTuning] Applied enginePowerLinear=' + srv.getEnginePowerLinear()
            + ', maxSpeedFromEngines=' + srv.getMaxSpeedFromEngines()
            + ', speedMassScale=' + srv.getSpeedMassScale()
            + ', linearMassScaling=' + srv.getLinearMassScaling()
            + ', waterContactReq=' + srv.getWaterContactRequiredForNonFlyingShipEngine()
        )
    } catch (e) {
        console.warn('[EurekaTuning] Could not apply tuning: ' + e)
    }
}

applyEurekaTuning()
ServerEvents.loaded(() => {
    applyEurekaTuning()
})

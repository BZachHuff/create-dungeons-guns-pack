// KubeJS 6 (1.20.1 Forge) - Ensure ParCool 4.0.2.0 grappling hook pull_strength stays at 0.55
// ParCool attenuates vertical pull by 0.2x ((pull_strength + gravity) * 0.2), so the default 0.12
// produces 0.04 < 0.08 gravity and cannot lift a player vertically.

var TARGET_PULL_STRENGTH = 0.55

function applyParCoolGrappleFix() {
    try {
        var ParCool = Java.loadClass('com.alrex.parcool.ParCool')
        var cfg = ParCool.getConfig()
        if (!cfg || !cfg.server()) return
        var gh = cfg.server().grapplingHook
        if (!gh) return
        var pull = gh.pullStrength()
        var current = Number(pull.get())
        if (Math.abs(current - TARGET_PULL_STRENGTH) > 0.001) {
            pull.set(TARGET_PULL_STRENGTH)
            pull.save()
            console.info('[ParCoolFix] Updated grappling_hook.pull_strength from ' + current + ' to ' + TARGET_PULL_STRENGTH)
        } else {
            console.info('[ParCoolFix] grappling_hook.pull_strength already ' + current)
        }
    } catch (e) {
        console.warn('[ParCoolFix] Could not apply pull_strength override: ' + e)
    }
}

applyParCoolGrappleFix()
ServerEvents.loaded(() => {
    applyParCoolGrappleFix()
})

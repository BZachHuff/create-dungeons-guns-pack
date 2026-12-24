// KubeJS 6 (Minecraft 1.20.1 Forge) - Cohesive Progression Script
// 1. Keep early game vanilla-friendly (no tedious flint/stone-age hard start).
// 2. Gate TaCZ gun crafting behind Create Brass & Precision Mechanisms.
// 3. Gate Eureka! Ship Helms behind Create Brass so block-built boats are mid-game,
//    and disable Eureka Balloons so airships don't trivialize dungeon combat.
// 4. Gate Iron's Spells 'n Spellbooks crafting behind dungeon-only loot.

ServerEvents.recipes(event => {

    // =========================================================================
    // 1. CREATE -> EUREKA! BLOCK-BUILT BOATS (Mid-Game) & NO AIRSHIP CHEESE
    // =========================================================================
    if (Platform.isLoaded('create') && Platform.isLoaded('vs_eureka')) {
        // Disable all Eureka balloons (base + colored) so players use Clockwork for airships
        event.remove({ output: 'vs_eureka:balloon' })
        event.remove({ output: '#vs_eureka:balloons' })

        // Gate all Eureka Ship Helm wood variants behind Create Brass & Precision Mechanism
        var helmWoods = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'crimson', 'warped']
        helmWoods.forEach(wood => {
            var helmId = `vs_eureka:${wood}_ship_helm`
            event.remove({ output: helmId })
            event.shaped(helmId, [
                ' B ',
                'BPB',
                'W W'
            ], {
                B: 'create:brass_ingot',
                P: 'create:precision_mechanism',
                W: `minecraft:${wood}_planks`
            }).id(`pack:progression/eureka_${wood}_ship_helm`)
        })
    }

    // =========================================================================
    // 2. CREATE -> SCORCHED GUNS (Optional Mid-Game Steampunk Firearms)
    // =========================================================================
    if (Platform.isLoaded('create') && Platform.isLoaded('scguns')) {
        event.remove({ output: 'scguns:gun_bench' })
        event.shaped('scguns:gun_bench', [
            'BBB',
            'IPI',
            'W W'
        ], {
            B: 'create:brass_sheet',
            I: 'create:iron_sheet',
            P: 'create:precision_mechanism',
            W: '#minecraft:logs'
        }).id('pack:progression/scguns_gun_bench')
    }

    // =========================================================================
    // 3. CREATE -> TACZ (Late-Game Tactical Firearms)
    // =========================================================================
    if (Platform.isLoaded('create') && Platform.isLoaded('tacz')) {
        event.remove({ output: 'tacz:gun_smith_table' })
        event.shaped('tacz:gun_smith_table', [
            'PPP',
            'BDB',
            'C C'
        ], {
            P: 'create:precision_mechanism',
            B: 'create:brass_block',
            D: 'minecraft:diamond_block',
            C: 'create:brass_casing'
        }).id('pack:progression/tacz_gun_smith_table')
    }

    // =========================================================================
    // 4. MAGIC (Iron's Spells 'n Spellbooks) - Strictly Dungeon-Gated
    // =========================================================================
    if (Platform.isLoaded('irons_spellbooks')) {
        event.remove({ output: 'irons_spellbooks:copper_spell_book' })
        event.remove({ output: 'irons_spellbooks:iron_spell_book' })
        event.remove({ output: 'irons_spellbooks:gold_spell_book' })

        event.remove({ output: 'irons_spellbooks:scroll_forge' })
        if (Platform.isLoaded('create')) {
            event.shaped('irons_spellbooks:scroll_forge', [
                'AAA',
                ' B ',
                'OCO'
            ], {
                A: 'irons_spellbooks:arcane_essence',
                B: 'create:brass_ingot',
                O: 'minecraft:crying_obsidian',
                C: 'create:precision_mechanism'
            }).id('pack:progression/scroll_forge_create')
        }
    }
})

// KubeJS 6 + PonderJS 2.1.0 (1.20.1 Forge) - Interactive 3D Ponder Tutorial for Dimensional Dungeons
// Hold 'W' to Ponder on Portal Keystone, Gilded Portal Block, Blank Portal Key, or Portal Crown Block!

Ponder.registry(event => {
    var ITEMS = [
        'dimdungeons:block_portal_keyhole',
        'dimdungeons:block_gilded_portal',
        'dimdungeons:item_portal_key',
        'dimdungeons:block_portal_crown'
    ]

    function buildFloor9x9(scene) {
        scene.configureBasePlate(0, 0, 9)
        scene.encapsulateBounds([9, 7, 9])
        scene.scaleSceneView(0.75)
        scene.world.setBlocks([0, 0, 0, 8, 0, 8], 'minecraft:smooth_stone', false)
        var x, z
        for (x = 0; x <= 8; x++) {
            for (z = 0; z <= 8; z++) {
                if ((x + z) % 2 === 1) {
                    scene.world.setBlock([x, 0, z], 'minecraft:polished_andesite', false)
                }
            }
        }
        scene.showBasePlate()
    }

    function placeBasicPortalInstant(scene, lit) {
        // Bottom row + pillars + top corners
        scene.world.setBlocks([3, 1, 4, 5, 1, 4], 'minecraft:stone_bricks', false)
        scene.world.setBlocks([3, 2, 4, 3, 4, 4], 'minecraft:stone_bricks', false)
        scene.world.setBlocks([5, 2, 4, 5, 4, 4], 'minecraft:stone_bricks', false)
        // Top-center Portal Keystone facing north toward camera
        scene.world.setBlock([4, 4, 4], 'dimdungeons:block_portal_keyhole', false)
        scene.world.modifyBlock([4, 4, 4], state => {
            var s = state.with('facing', 'north')
            if (lit) s = s.with('filled', 'true').with('lit', 'true')
            return s
        }, false)
        // Two 3-tall side spires (1 block gap on each side)
        scene.world.setBlocks([1, 1, 4, 1, 2, 4], 'minecraft:stone_bricks', false)
        scene.world.setBlock([1, 3, 4], 'dimdungeons:block_gilded_portal', false)
        scene.world.setBlocks([7, 1, 4, 7, 2, 4], 'minecraft:stone_bricks', false)
        scene.world.setBlock([7, 3, 4], 'dimdungeons:block_gilded_portal', false)
        if (lit) {
            scene.world.setBlocks([4, 2, 4, 4, 3, 4], 'dimdungeons:block_gold_portal', false)
            scene.world.modifyBlocks([4, 2, 4, 4, 3, 4], state => state.with('axis', 'x'), false)
        }
        scene.world.showSection([1, 1, 4, 7, 4, 4], 'down')
    }

    // =========================================================================
    // SCENES 1-3: Basic Portal -> Key Activation -> Advanced Portal Upgrade
    // =========================================================================
    event.create(ITEMS)
        .scene(
            'dimdungeons_basic_portal',
            'Building a Dimensional Dungeon Portal',
            (scene, util) => {
                buildFloor9x9(scene)
                scene.idle(15)

                // Step 1: 3x4 Stone Brick frame
                scene.addKeyframe()
                scene.world.setBlocks([3, 1, 4, 5, 1, 4], 'minecraft:stone_bricks', true)
                scene.world.showSection([3, 1, 4, 5, 1, 4], 'down')
                scene.idle(10)

                scene.world.setBlocks([3, 2, 4, 3, 4, 4], 'minecraft:stone_bricks', true)
                scene.world.setBlocks([5, 2, 4, 5, 4, 4], 'minecraft:stone_bricks', true)
                scene.world.showSection([3, 2, 4, 5, 4, 4], 'down')
                scene.text(65, 'Start with a 3-wide, 4-tall Stone Brick frame (1x2 doorway in the middle).', [3.5, 2.5, 4.5])
                    .placeNearTarget()
                scene.idle(75)

                // Step 2: Portal Keystone at top center
                scene.addKeyframe()
                scene.world.setBlock([4, 4, 4], 'dimdungeons:block_portal_keyhole', true)
                scene.world.modifyBlock([4, 4, 4], state => state.with('facing', 'north'), false)
                scene.text(70, 'Place a Portal Keystone in the top-center slot (Gilded Portal Block + Eye of Ender + Trapped Chest).', [4.5, 4.5, 4.5])
                    .placeNearTarget()
                scene.idle(80)

                // Step 3: Side spires with 1-block gap
                scene.addKeyframe()
                scene.overlay.showOutline(PonderPalette.BLUE, 'left_gap', [2, 1, 4, 2, 3, 4], 55)
                scene.overlay.showOutline(PonderPalette.BLUE, 'right_gap', [6, 1, 4, 6, 3, 4], 55)
                scene.world.setBlocks([1, 1, 4, 1, 2, 4], 'minecraft:stone_bricks', true)
                scene.world.setBlocks([7, 1, 4, 7, 2, 4], 'minecraft:stone_bricks', true)
                scene.world.showSection([1, 1, 4, 1, 3, 4], 'down')
                scene.world.showSection([7, 1, 4, 7, 3, 4], 'down')
                scene.idle(12)

                scene.world.setBlock([1, 3, 4], 'dimdungeons:block_gilded_portal', true)
                scene.world.setBlock([7, 3, 4], 'dimdungeons:block_gilded_portal', true)
                scene.text(75, 'Leave a 1-block gap on both sides, then build 3-tall spires topped with Gilded Portal Blocks.', [1.5, 3.5, 4.5])
                    .placeNearTarget()
                scene.idle(85)

                // Step 4: Insert activated Portal Key to open
                scene.addKeyframe()
                scene.showControls(45, [4.5, 4.8, 4.5], 'down')
                    .rightClick()
                    .withItem('dimdungeons:item_portal_key')
                scene.idle(25)

                scene.world.modifyBlock([4, 4, 4], state => state.with('facing', 'north').with('filled', 'true').with('lit', 'true'), false)
                scene.world.setBlocks([4, 2, 4, 4, 3, 4], 'dimdungeons:block_gold_portal', true)
                scene.world.modifyBlocks([4, 2, 4, 4, 3, 4], state => state.with('axis', 'x'), false)
                scene.text(80, 'Right-click the Keystone with an activated Portal Key to open the dungeon! Swap keys anytime.', [4.5, 3.0, 4.5])
                    .placeNearTarget()
                scene.idle(90)
            }
        )
        .scene(
            'dimdungeons_activate_key',
            'Activating a Blank Portal Key',
            (scene, util) => {
                scene.showBasePlate()
                scene.idle(15)

                // Build a miniature Stronghold End Portal Frame edge on the 5x5 baseplate
                scene.addKeyframe()
                scene.world.setBlocks([1, 1, 1, 3, 1, 1], 'minecraft:end_portal_frame', false)
                scene.world.modifyBlocks([1, 1, 1, 3, 1, 1], state => state.with('facing', 'south'), false)
                scene.world.setBlocks([1, 1, 2, 3, 1, 3], 'minecraft:stone_bricks', false)
                scene.world.showSection([1, 1, 1, 3, 1, 3], 'down')
                scene.text(65, 'Craft a Blank Portal Key from 1 Name Tag + 1 Blaze Rod, then find a Stronghold.', [2.5, 1.8, 1.5])
                    .placeNearTarget()
                scene.idle(75)

                scene.addKeyframe()
                scene.overlay.showOutline(PonderPalette.GREEN, 'frame_top', [2, 1, 1], 75)
                scene.showControls(55, [2.5, 2.2, 1.5], 'down')
                    .rightClick()
                    .withItem('dimdungeons:item_portal_key')
                scene.text(85, 'Right-click the TOP of any End Portal Frame block to attune the key to a unique dungeon!', [2.5, 1.8, 1.5])
                    .placeNearTarget()
                scene.idle(95)

                scene.addKeyframe()
                scene.text(75, 'Each activated key permanently links to its own dungeon. Activate more keys for fresh dungeons!', [2.5, 1.8, 2.5])
                    .placeNearTarget()
                scene.idle(80)
            }
        )
        .scene(
            'dimdungeons_advanced_portal',
            'Upgrading to an Advanced Portal',
            (scene, util) => {
                buildFloor9x9(scene)
                placeBasicPortalInstant(scene, false)
                scene.idle(20)

                scene.addKeyframe()
                scene.text(65, 'Basic Dungeons can drop rare Advanced Keys & Portal Crown Blocks.', [4.5, 4.5, 4.5])
                    .placeNearTarget()
                scene.idle(75)

                // Add 2 Portal Crown Blocks on top corners
                scene.addKeyframe()
                scene.world.setBlock([3, 5, 4], 'dimdungeons:block_portal_crown', true)
                scene.world.setBlock([5, 5, 4], 'dimdungeons:block_portal_crown', true)
                scene.world.showSection([3, 5, 4, 5, 5, 4], 'down')
                scene.text(70, 'Place 2 Portal Crown Blocks on the top corners of the portal frame.', [3.5, 5.5, 4.5])
                    .placeNearTarget()
                scene.idle(80)

                // Hang white/purple banners on the front (camera-facing north side) of the spires
                scene.addKeyframe()
                scene.world.setBlock([1, 2, 3], 'minecraft:purple_wall_banner', true)
                scene.world.modifyBlock([1, 2, 3], state => state.with('facing', 'north'), false)
                scene.world.setBlock([7, 2, 3], 'minecraft:purple_wall_banner', true)
                scene.world.modifyBlock([7, 2, 3], state => state.with('facing', 'north'), false)
                scene.world.showSection([1, 2, 3, 7, 2, 3], 'south')
                scene.text(75, 'Hang White or Purple Banners on the front of both side spires.', [1.5, 2.5, 3.5])
                    .placeNearTarget()
                scene.idle(85)

                // Light up portal
                scene.addKeyframe()
                scene.world.modifyBlock([4, 4, 4], state => state.with('facing', 'north').with('filled', 'true').with('lit', 'true'), false)
                scene.world.setBlocks([4, 2, 4, 4, 3, 4], 'dimdungeons:block_gold_portal', true)
                scene.world.modifyBlocks([4, 2, 4, 4, 3, 4], state => state.with('axis', 'x'), false)
                scene.text(85, 'Your portal now accepts Advanced Keys — double-sized dungeons with high-tier loot & Spell Scrolls!', [4.5, 3.0, 4.5])
                    .placeNearTarget()
                scene.idle(95)
            }
        )
})

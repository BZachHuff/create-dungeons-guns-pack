// KubeJS 6 (1.20.1 Forge) - Smart Double Chest Separation
// If you break one half of a double chest and all items fit in the remaining half
// (<= 27 stacks), the items automatically shift into the surviving chest instead of spilling.

BlockEvents.broken(event => {
    const blk = event.block
    if (blk.id != 'minecraft:chest' && blk.id != 'minecraft:trapped_chest') return

    const props = blk.properties
    if (!props || (props.type != 'left' && props.type != 'right')) return

    const targetType = props.type == 'left' ? 'right' : 'left'
    const facing = props.facing

    // Find the connected partner half among horizontal neighbors
    let partner = null
    for (const dir of ['north', 'south', 'east', 'west']) {
        const adj = blk.offset(dir)
        if (adj.id == blk.id && adj.properties && adj.properties.type == targetType && adj.properties.facing == facing) {
            partner = adj
            break
        }
    }
    if (!partner) return

    const thisBE = blk.entity
    const otherBE = partner.entity
    if (!thisBE || !otherBE) return

    const sizeThis = thisBE.getContainerSize()
    const sizeOther = otherBE.getContainerSize()

    const toMove = []
    for (let i = 0; i < sizeThis; i++) {
        const stack = thisBE.getItem(i)
        if (!stack.isEmpty()) {
            toMove.push({ slot: i, stack: stack.copy() })
        }
    }
    if (toMove.length === 0) return

    const emptySlots = []
    for (let j = 0; j < sizeOther; j++) {
        if (otherBE.getItem(j).isEmpty()) {
            emptySlots.push(j)
        }
    }

    // Only auto-consolidate if all stacks fit in the surviving half
    if (toMove.length <= emptySlots.length) {
        for (let k = 0; k < toMove.length; k++) {
            otherBE.setItem(emptySlots[k], toMove[k].stack)
            thisBE.setItem(toMove[k].slot, Item.empty)
        }
        otherBE.setChanged()
        thisBE.setChanged()
    }
})

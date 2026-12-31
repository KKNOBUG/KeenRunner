import { computed } from 'vue'

const CARD_SORT_FILTER = [
    '.is-card-sort-locked',
    'input',
    'textarea',
    'select',
    'button',
    'a',
    'label',
    '.n-input',
    '.n-select',
    '.n-input-number',
    '.n-switch',
    '.n-radio',
    '.n-checkbox',
    '.n-button',
].join(', ')

/** 锁定行（_locked）原位保留：拖拽候选顺序过滤掉锁定项后，按原下标插回 */
export function pinLockedItems(source, nextItems) {
    const lockedSlots = []
    source.forEach((item, index) => {
        if (item?._locked) lockedSlots.push({ index, item })
    })
    let result = Array.isArray(nextItems) ? [...nextItems] : []
    if (!lockedSlots.length) return result
    result = result.filter((item) => !item?._locked)
    lockedSlots.forEach(({ index, item }) => result.splice(index, 0, item))
    return result
}

/**
 * 编号字典驱动卡片的整卡拖拽排序：重排后按键起始值重编连续键，保证 Object.values / 数值键升序序列化顺序与界面一致
 * @param {object} options
 * @param {function} options.getDict 读取当前字典
 * @param {function} options.setDict 写回重排后的新字典
 * 字典键统一按 1 起始重编连续序号（字典键仅前端内部使用，提交后端前均转为数组）
 * @param {object} [options.collapseState] 按字典键存放的折叠状态，换序后随卡片对象迁移
 * @param {function} [options.readonly] 只读判定
 * @param {function} [options.onSortStart] 拖拽开始回调（如退出标题内联编辑）
 */
export function useDictCardSort({
    getDict,
    setDict,
    collapseState = null,
    readonly = () => false,
    onSortStart,
}) {
    const itemKeyMap = computed(() => {
        const map = new Map()
        Object.entries(getDict() || {}).forEach(([key, item]) => map.set(item, key))
        return map
    })

    const keyOf = (item) => itemKeyMap.value.get(item)

    let seed = 0
    const nodeKeyMap = new WeakMap()
    const resolveItemKey = (item) => {
        if (!nodeKeyMap.has(item)) nodeKeyMap.set(item, ++seed)
        return nodeKeyMap.get(item)
    }

    const sortableItems = computed({
        get: () => Object.values(getDict() || {}),
        set: (nextList) => {
            if (readonly()) return
            const ordered = pinLockedItems(Object.values(getDict() || {}), nextList)

            const nextDict = {}
            const nextCollapse = {}
            ordered.forEach((item, index) => {
                const newKey = String(index + 1)
                const oldKey = keyOf(item)
                nextDict[newKey] = item
                if (collapseState && oldKey !== undefined && collapseState[oldKey] !== undefined) {
                    nextCollapse[newKey] = collapseState[oldKey]
                }
            })

            if (collapseState) {
                Object.keys(collapseState).forEach((k) => delete collapseState[k])
                Object.assign(collapseState, nextCollapse)
            }
            setDict(nextDict)
        },
    })

    const handleSortStart = () => {
        onSortStart?.()
    }

    return {
        sortableItems,
        keyOf,
        resolveItemKey,
        cardSortFilter: CARD_SORT_FILTER,
        handleSortStart,
    }
}

// Akasha frontend/static/material.js state-layer ripple, scoped to this Vue root.
// Its appearance controls live in the account menu; the visual effect is shared.
export function mountMaterialRipple(root: Element) {
    const timers = new Map<ReturnType<typeof setTimeout>, HTMLElement>();
    const pointerdown = (event: Event) => {
        const pointer = event as PointerEvent;
        const button = (pointer.target as Element)?.closest?.('button');
        if (!button || button.disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const rect = button.getBoundingClientRect(), size = Math.max(rect.width, rect.height) * 2;
        const ripple = document.createElement('span');
        ripple.className = 'material-ripple'; ripple.setAttribute('aria-hidden', 'true');
        Object.assign(ripple.style, {width:`${size}px`, height:`${size}px`, left:`${pointer.clientX - rect.left - size / 2}px`, top:`${pointer.clientY - rect.top - size / 2}px`});
        button.append(ripple);
        const timer = setTimeout(() => {ripple.remove(); timers.delete(timer);}, 500);
        timers.set(timer, ripple);
    };
    root.addEventListener('pointerdown', pointerdown, {passive:true});
    return () => {root.removeEventListener('pointerdown', pointerdown); for (const [timer, ripple] of timers) {clearTimeout(timer); ripple.remove();}};
}

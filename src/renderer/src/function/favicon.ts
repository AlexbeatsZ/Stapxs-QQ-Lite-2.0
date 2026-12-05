// Keep the Q application icon when unread counts change.
export function refreshFavicon() {
    const link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if(link && !link.href.endsWith('/img/icons/icon.svg'))link.href='./img/icons/icon.svg';
}

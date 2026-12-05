// Shared presentation logic for qq-web and wechat-web; no protocol state.
export function menuPosition(anchor,size,viewport) {
    const gap=8;
    return {x:Math.max(gap,Math.min(anchor.x,viewport.width-size.width-gap)),y:Math.max(gap,Math.min(anchor.y,viewport.height-size.height-gap))};
}
export function menuItemIndex(key,index,count) {
    if(!count)return -1;
    if(key==='Home')return 0;
    if(key==='End')return count-1;
    if(index<0)return key==='ArrowUp'?count-1:0;
    return (index+(key==='ArrowDown'?1:-1)+count)%count;
}

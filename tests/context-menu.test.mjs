import test from 'node:test';
import assert from 'node:assert/strict';
import {menuPosition,menuItemIndex} from '../src/renderer/src/simple/shared/context-menu.js';
test('a context menu stays near its pointer and fits the viewport edges',()=>{
    const size={width:200,height:140},viewport={width:390,height:844};
    assert.deepEqual(menuPosition({x:30,y:90},size,viewport),{x:30,y:90});
    assert.deepEqual(menuPosition({x:389,y:843},size,viewport),{x:182,y:696});
    assert.deepEqual(menuPosition({x:-10,y:-10},size,viewport),{x:8,y:8});
});
test('menu keys wrap enabled items and handle empty or unfocused menus',()=>{
    assert.equal(menuItemIndex('ArrowDown',2,3),0);
    assert.equal(menuItemIndex('ArrowUp',0,3),2);
    assert.equal(menuItemIndex('Home',2,3),0);
    assert.equal(menuItemIndex('End',0,3),2);
    assert.equal(menuItemIndex('ArrowUp',-1,3),2);
    assert.equal(menuItemIndex('ArrowDown',-1,3),0);
    assert.equal(menuItemIndex('ArrowDown',-1,0),-1);
});

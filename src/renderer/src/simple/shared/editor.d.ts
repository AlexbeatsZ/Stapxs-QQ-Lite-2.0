export type ComposerEditor = {refresh():void; close():void; insert(text:string):void; destroy():void}
export function createComposerEditor<T extends {name:string}>(options:{
    input:HTMLTextAreaElement; highlight:HTMLElement; popup:HTMLElement;
    files:()=>T[]; reference:(file:T)=>string; onChange:()=>void;
    onSubmit:()=>void; onError:(message:string)=>void
}): ComposerEditor

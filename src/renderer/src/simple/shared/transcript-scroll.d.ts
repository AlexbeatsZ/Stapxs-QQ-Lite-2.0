export type ScrollPosition = {atLatest:boolean;scrollTop?:number;id?:string;top?:number};
export type TranscriptScroller = {capture():ScrollPosition;remember():ScrollPosition;restore(position:ScrollPosition):void;latest():void;locate(row:HTMLElement,top?:number):void;align():void;destroy():void};
export function createTranscriptScroller(options:{region:HTMLElement;content:Element;visibleTop?:()=>number;onLatest?:(latest:boolean)=>void}):TranscriptScroller;

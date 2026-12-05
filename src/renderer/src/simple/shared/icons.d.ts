export const materialIconPaths: Readonly<Record<string,string>>
export function icon(name:string): HTMLElement|SVGSVGElement

export function setLoadingState(target:HTMLElement,label:string):void
export function loadingState(label:string,options?:{inline?:boolean}):HTMLElement
export function setControlLoading(control:HTMLElement,busy:boolean):void
export type ErrorOptions = {retry?:(()=>void)|null;retryLabel?:string}
export function setErrorState(target:HTMLElement,message:string,options?:ErrorOptions):void
export function errorState(message:string,options?:ErrorOptions):HTMLElement
export function setMessageError(target:HTMLElement,title:string,detail:string,options?:ErrorOptions):void

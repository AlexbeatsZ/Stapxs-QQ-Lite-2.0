export interface ForwardTarget { id:string; name:string; detail:string }
export function createForwarding(options:{
    chat:HTMLElement
    icon:(name:string)=>Element
    beforeStart?:()=>void
    recipients:()=>ForwardTarget[]|Promise<ForwardTarget[]>
    notify:(message:string)=>void
    send:(mode:'individual'|'merged',ids:string[],target:ForwardTarget)=>Promise<void>
}):{ start:(id:string)=>void; reset:()=>void; refresh:()=>void; destroy:()=>void }

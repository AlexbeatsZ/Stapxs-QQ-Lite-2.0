export interface ForwardTarget { id:string; name:string; detail:string; avatarUrl?:string; sessionType?:string }
export function createForwarding(options:{
    chat:HTMLElement
    icon:(name:string)=>Element
    renderAvatar:(element:HTMLElement,person:any)=>void
    beforeStart?:()=>void
    recipients:()=>ForwardTarget[]|Promise<ForwardTarget[]>
    notify:(message:string)=>void
    send:(mode:'individual'|'merged',ids:string[],targets:ForwardTarget[])=>Promise<void>
}):{ start:(id:string)=>void; reset:()=>void; refresh:()=>void; destroy:()=>void }

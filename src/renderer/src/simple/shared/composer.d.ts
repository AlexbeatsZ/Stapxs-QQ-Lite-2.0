export type Edit = {from:number; to:number; insert:string; anchor:number; head:number}
export function createAttachmentReferences(): (file:File) => string
export function attachmentOccurrences<T>(text:string, files:T[], reference:(file:T)=>string): {file:T; token:string; start:number; end:number}[]
export function buildSendPlan<T>(text:string, files:T[], reference:(file:T)=>string): ({kind:'text'; text:string}|{kind:'file'; file:T; token:string})[]
export function attachmentCompletion<T extends {name?:string; file?:File}>(text:string, caret:number, files:T[], reference:(file:T)=>string): {from:number; to:number; options:{file:T; token:string}[]}|null
export function bracketEdit(text:string, from:number, to:number, key:string): Edit|null

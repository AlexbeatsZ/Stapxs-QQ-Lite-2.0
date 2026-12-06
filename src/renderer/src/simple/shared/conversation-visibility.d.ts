type Conversation = {username:string;lastTimestamp?:number;lastMessageId?:string|number};
export function createConversationVisibility(storage:Storage,prefix:string):{account(id:string):void;hide(item:Conversation):void;show(id:string):void;isHidden(item:Conversation):boolean};

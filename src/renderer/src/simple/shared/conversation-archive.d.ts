type Conversation = {username:string;displayName?:string;archiveReason?:string;[key:string]:any};
export function createConversationArchive(storage:Storage,prefix:string):{account(id:string):void;set(item:Conversation,archived:boolean):void;merge(items:Conversation[],classify?:(item:Conversation)=>Conversation):Conversation[];isArchived(item:Conversation):boolean};

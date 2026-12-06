/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Canonical QQ / WeChat presentation. Protocol adapters supply normalized rows,
// account state and operations; this module owns the DOM and interaction model.
function createWorkspaceUI({root, icon, renderAvatar, formatTime, onView, onSearch, onFilter, onRefresh, onAccount, onConnection, onOpen, onContext, connectionLabel="查看虚拟桌面"}) {
  const controller = new AbortController();
  const listen = (el, type, callback) => el.addEventListener(type, callback, {signal:controller.signal});
  const make = (tag, cls, text) => {const el=document.createElement(tag); el.className=cls; if(text!==undefined)el.textContent=text; return el;};
  const button = (cls, label, name, callback) => {
    const el=make("button",cls); el.type="button"; el.title=label; el.setAttribute("aria-label",label);
    if(name)el.append(icon(name)); if(callback)listen(el,"click",callback); return el;
  };
  const rail=make("aside","rail"); rail.setAttribute("aria-label","主导航");
  const account=button("brand-mark account-avatar","账号与设置",null,onAccount);
  account.id="selfAvatar"; account.setAttribute("aria-haspopup","dialog");
  const nav=make("nav","rail-nav");
  function railButton(id,label,name,callback){const el=button("rail-button",label,null,callback);el.id=id;const image=make("span","rail-icon");image.append(icon(name));el.append(image,make("span","rail-label",label));return el;}
  const chats=railButton("navChats","消息","chat",()=>onView("chats"));
  const contacts=railButton("navContacts","联系人","users",()=>onView("contacts"));
  nav.append(chats,contacts);
  const settings=railButton("accountButton","设置","settings",onAccount);settings.setAttribute("aria-haspopup","dialog");
  const connection=button("rail-button rail-status",connectionLabel,null,onConnection);connection.id="railStatus";
  const indicator=make("span","rail-icon");indicator.append(make("span","status-dot"));
  const connectionText=make("span","rail-label rail-status-text","离线");connection.append(indicator,connectionText);
  rail.append(account,nav,make("div","rail-spacer"),settings,connection);
  const pane=make("section","conversation-pane");pane.setAttribute("aria-label","会话列表");
  const header=make("header","pane-heading"),titleRow=make("div","pane-title-row"),title=make("h1","","消息"),count=make("span","list-count","");
  title.id="listTitle";count.id="listCount";titleRow.append(title,count);
  const refresh=button("icon-button","刷新","refresh",onRefresh);refresh.id="refreshButton";header.append(titleRow,refresh);
  const searchBox=make("label","search-box"),search=make("input","");search.type="search";search.autocomplete="off";search.id="searchInput";search.placeholder="搜索会话或联系人";search.setAttribute("aria-label","搜索");
  const searchIcon=make("span","search-icon");searchIcon.append(icon("search"));searchBox.append(search,searchIcon);listen(search,"input",()=>onSearch(search.value));
  const banner=make("div","connection-banner");banner.id="connectionBanner";banner.setAttribute("role","status");banner.hidden=true;
  const meta=make("div","list-meta"),filter=make("select","");filter.id="conversationFilter";filter.setAttribute("aria-label","联系人分类");
  for(const [value,label] of [["all","全部"],["private","私聊"],["groups","群聊"],["services","公众号与服务"]]){const option=make("option","",label);option.value=value;filter.append(option);}
  listen(filter,"change",()=>onFilter(filter.value));meta.append(filter);
  const list=make("div","conversation-list");list.id="conversationList";list.setAttribute("aria-live","polite");
  pane.append(header,searchBox,banner,meta,list);root.prepend(rail,pane);
  const collapsed=new Map();
  let listKey="",personKey="";
  const rowKey=item=>[item.username,item.displayName,item.avatarUrl,item.conversationKind,item.lastTimestamp,item.unreadCount,item.pinned,item.preview,item.selected];
  function updateAccount({online,person}={}){
    if(online!==undefined){connection.classList.toggle("is-online",online);connectionText.textContent=online?"已连接":"离线";}
    if(person){const key=JSON.stringify([person.username,person.displayName,person.avatarUrl]);if(key!==personKey){personKey=key;renderAvatar(account,person);account.title=person.displayName||"我的账号";}}
  }
  function row(item,{onSelect=()=>onOpen(item),avatarIcon=null,kindLabel=null,context=true}={}){
    const el=button(`conversation-item${item.selected?" is-active":""}${item.unreadCount>0?" has-unread":""}`,item.displayName,null,onSelect);el.dataset.id=item.username;
    const avatar=make("span",`avatar${avatarIcon?" avatar-box":""}`);if(avatarIcon)avatar.append(icon(avatarIcon));else renderAvatar(avatar,item);
    const copy=make("span","conversation-copy"),line=make("span","conversation-title-row");
    line.append(make("span","conversation-title",item.displayName),make("span","conversation-kind",kindLabel||({group:"群聊",official:"公众号",service:"服务"})[item.conversationKind]||"私聊"));
    if(item.pinned){const pin=icon("pin");pin.classList.add("conversation-pin");pin.setAttribute("aria-label","已置顶");line.append(pin);}
    copy.append(line,make("span","conversation-preview",item.preview||"打开会话"));
    const side=make("span","conversation-side");side.append(make("span","conversation-time",formatTime(item.lastTimestamp)));
    if(item.unreadCount>0)side.append(make("span","unread",item.unreadCount>99?"99+":String(item.unreadCount)));
    el.append(avatar,copy,side);
    if(context&&onContext){el.setAttribute("aria-description","右键或 Shift+F10 打开会话菜单");el.oncontextmenu=event=>{event.preventDefault();onContext(item,el,{x:event.clientX,y:event.clientY});};el.onkeydown=event=>{if(event.key!=="ContextMenu"&&!(event.shiftKey&&event.key==="F10"))return;event.preventDefault();const box=el.getBoundingClientRect();onContext(item,el,{x:box.left+16,y:box.bottom-8});};}
    return el;
  }
  function update({view="chats",items=[],sections=null,filter:kind="all",countText,online,person,loading=false,error="",collection=null,archives=null}){
    chats.classList.toggle("is-active",view==="chats");contacts.classList.toggle("is-active",view==="contacts");
    for(const [el,active]of[[chats,view==="chats"],[contacts,view==="contacts"]]){if(active)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");}
    title.textContent=archives?.opened?"归档对话":collection?.opened?"群收纳盒":view==="chats"?"消息":"联系人";meta.hidden=view!=="contacts"||!!collection?.opened;filter.hidden=meta.hidden;filter.value=kind;
    count.textContent=countText??`${items.length} ${view==="chats"?"个会话":"位联系人"}`;
    updateAccount({online,person});
    const key=JSON.stringify([loading,error,archives?.visible,archives?.opened,archives?.count,collection?.visible,collection?.opened,collection?.count,(sections||[{items}]).map(section=>[section.id,section.title,section.items.map(rowKey)])]);
    if(key===listKey)return;
    listKey=key;
    const scrollTop=list.scrollTop;
    const focused=list.contains(document.activeElement)?document.activeElement.closest('[data-id]')?.dataset.id:null;
    const anchor=scrollTop>1?[...list.querySelectorAll('[data-id]')].find(row=>row.getBoundingClientRect().bottom>list.getBoundingClientRect().top):null;
    const anchorId=anchor?.dataset.id,anchorTop=anchor?.getBoundingClientRect().top;
    list.replaceChildren();
    if(archives?.visible)list.append(row({username:"workspace:archives",displayName:"归档对话",preview:`${archives.count} 个归档对话`},{onSelect:archives.open,avatarIcon:"box",kindLabel:"收纳盒",context:false}));
    if(archives?.opened){const back=button("conversation-item","返回消息","back",archives.close);back.append(make("span","","返回消息"));list.append(back);}
    if(collection?.visible)list.append(row({username:"workspace:groups",displayName:"群收纳盒",preview:`${collection.count} 个群聊`},{onSelect:collection.open,avatarIcon:"box",kindLabel:"收纳盒",context:false}));
    if(collection?.opened){const back=button("conversation-item","返回消息","back",collection.close);back.append(make("span","","返回消息"));list.append(back);}
    if(loading){const wait=make("div","list-empty");wait.append(icon("loading"),make("span","","正在读取…"));list.append(wait);}
    for(const section of sections||[{items}]){
      if(section.title){section.collapsed=collapsed.get(section.id)||false;const body=make("div","conversation-section-body");const head=button("conversation-section",section.title,"down",()=>{section.collapsed=!section.collapsed;collapsed.set(section.id,section.collapsed);head.setAttribute("aria-expanded",String(!section.collapsed));body.hidden=section.collapsed;});head.append(make("span","",`${section.title} · ${section.items.length}`));head.setAttribute("aria-expanded",String(!section.collapsed));list.append(head);body.hidden=!!section.collapsed;for(const item of section.items)body.append(row(item));list.append(body);}
      else for(const item of section.items)list.append(row(item));
    }
    if(!loading&&!items.length&&!(sections||[]).some(s=>s.items.length)){const empty=make("div","list-empty");empty.append(make("strong","",error||"当前分类下没有会话"));list.append(empty);}
    list.scrollTop=scrollTop;
    const replacement=anchorId?[...list.querySelectorAll('[data-id]')].find(row=>row.dataset.id===anchorId):null;
    if(replacement)list.scrollTop+=replacement.getBoundingClientRect().top-anchorTop;
    if(focused)[...list.querySelectorAll('[data-id]')].find(row=>row.dataset.id===focused)?.focus({preventScroll:true});
  }
  return {update,updateAccount,rail,pane,search,filter,title,count,refresh,list,banner,connection, destroy(){controller.abort();rail.remove();pane.remove();}};
}

function createChatHeading(root,{icon,onBack,onPin,onSearch,onMedia,onRefresh,onLatest,onInfo}){
  const header=document.createElement("header");header.className="chat-heading";
  const control=(id,label,name,callback,cls="icon-button")=>{const b=document.createElement("button");b.type="button";b.id=id;b.className=cls;b.title=label;b.setAttribute("aria-label",label);b.append(icon(name));b.onclick=callback;header.append(b);return b;};
  control("backButton","返回会话列表","back",onBack,"chat-back");
  const avatar=document.createElement("div");avatar.className="avatar avatar-large";avatar.id="chatAvatar";header.append(avatar);
  const copy=document.createElement(onInfo?"button":"div");copy.className="chat-title-block";if(onInfo){copy.type="button";copy.onclick=onInfo;}
  const title=document.createElement("h2"),subtitle=document.createElement("p");title.id="chatTitle";subtitle.id="chatSubtitle";copy.append(title,subtitle);header.append(copy);
  const actions=document.createElement("div");actions.className="chat-actions";
  for(const [id,label,name,callback]of[["pinChat","置顶","pin",onPin],["historyTools","搜索与筛选聊天记录","search",onSearch],["mediaTools","会话媒体","image",onMedia],["reloadMessages","同步记录","refresh",onRefresh],["jumpLatest","回到最新消息","down",onLatest]]){const b=control(id,label,name,callback);actions.append(b);}
  header.append(actions);root.prepend(header);
  return {header,avatar,title,subtitle,pin:header.querySelector("#pinChat"),destroy(){header.remove();}};
}


function createAccountSettings(root,{icon,onTheme,onConnection,onAbout,connectionLabel="连接与设置"}){
  const dialog=document.createElement("dialog");dialog.id="accountDialog";dialog.className="account-dialog";dialog.setAttribute("aria-labelledby","accountTitle");
  dialog.innerHTML='<header class="account-heading"><h2 id="accountTitle">账号与设置</h2><button type="button" id="closeAccount" class="icon-button" aria-label="关闭设置"></button></header><p class="md-appearance-label">外观</p><div class="md-appearance-options" id="appearanceOptions" role="radiogroup" aria-label="外观"></div><p class="md-appearance-label">连接与账号</p><p id="accountConnection" class="account-connection" role="status"></p><button class="account-action" id="navLogin" type="button"><span class="connection-icon"></span><span class="connection-label"></span><span id="loginLabel"></span></button><button class="account-action" id="aboutButton" type="button"><span class="about-icon"></span>关于与许可</button>';
  dialog.querySelector('#closeAccount').append(icon('close'));dialog.querySelector('.connection-icon').append(icon('login'));dialog.querySelector('.about-icon').append(icon('info'));dialog.querySelector('.connection-label').textContent=connectionLabel;
  let theme='system';
  const choices=dialog.querySelector('#appearanceOptions');
  for(const [id,label]of[['light','浅色'],['dark','深色'],['system','跟随系统']]){const button=document.createElement('button');button.type='button';button.dataset.appearance=id;button.setAttribute('role','radio');button.textContent=label;button.onclick=()=>onTheme?.(id);choices.append(button);}
  choices.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();const modes=['light','dark','system'];const index=event.key==='Home'?0:event.key==='End'?2:(modes.indexOf(theme)+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+3)%3;onTheme?.(modes[index]);choices.children[index].focus();});
  dialog.querySelector('#closeAccount').onclick=()=>dialog.close();
  dialog.querySelector('#navLogin').onclick=()=>{dialog.close();onConnection?.();};dialog.querySelector('#aboutButton').onclick=()=>{dialog.close();onAbout?.();};
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();});
  root.append(dialog);
  return {dialog,update({theme:value='system',connection=''}){theme=value;dialog.querySelector('#accountConnection').textContent=connection;for(const button of choices.children){const active=button.dataset.appearance===theme;button.setAttribute('aria-checked',String(active));button.tabIndex=active?0:-1;}},open(){if(!dialog.open)dialog.showModal();},destroy(){dialog.remove();}};
}

export {createWorkspaceUI, createChatHeading, createAccountSettings};

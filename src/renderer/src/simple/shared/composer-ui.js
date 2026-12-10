/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";
function createComposerUI(root,{icon,onSubmit,onFiles,onPaste,onInsert,onLoadStickers,onSticker}){
  const controller=new AbortController();
  const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal:controller.signal});
  root.innerHTML=`<form class="composer" id="composer">
    <input type="file" id="fileInput" multiple hidden><div id="attachmentTray" class="attachment-tray" hidden></div>
    <div class="send-options" id="sendOptions" hidden>
      <button type="button" id="chooseImage"><span data-icon="image" aria-hidden="true"></span>图片</button>
      <button type="button" id="chooseFile"><span data-icon="file" aria-hidden="true"></span>文件</button>
    </div>
    <section id="stickerPanel" class="sticker-panel" aria-label="收藏的表情" hidden>
      <header><strong>收藏的表情</strong><button id="refreshStickers" class="icon-button" type="button" aria-label="刷新收藏表情" data-icon="refresh"></button></header>
      <div id="stickerGrid" class="sticker-grid"></div>
    </section>
    <div id="attachmentSuggestions" class="reference-suggestions" role="listbox" aria-label="附件引用补全" hidden></div>
    <div class="composer-row">
      <button class="plus-button" id="plusButton" type="button" aria-label="附件" title="附件" aria-expanded="false" aria-controls="sendOptions" data-icon="paperclip"></button>
      <button class="plus-button" id="emojiButton" type="button" aria-label="表情" title="收藏的表情" aria-expanded="false" aria-controls="stickerPanel" data-icon="smile"></button>
      <div class="composer-field">
        <div class="composer-editor"><pre class="composer-highlight" id="messageHighlight" aria-hidden="true"></pre><textarea id="messageInput" rows="1" maxlength="4000" placeholder="输入消息" aria-label="消息内容" spellcheck="false"></textarea></div>
        <button class="send-button" id="sendButton" type="submit" aria-label="发送" title="发送" data-icon="send"></button>
      </div>
    </div>
  </form>`;
  const get=id=>root.querySelector('#'+id), form=get('composer'),input=get('messageInput'),picker=get('fileInput'),plus=get('plusButton'),options=get('sendOptions'),emoji=get('emojiButton'),panel=get('stickerPanel'),grid=get('stickerGrid');
  let generation=0;
  for(const marker of root.querySelectorAll('[data-icon]'))marker.replaceChildren(icon(marker.dataset.icon));
  const close=()=>{generation++;options.hidden=true;panel.hidden=true;plus.setAttribute('aria-expanded','false');emoji.setAttribute('aria-expanded','false');};
  listen(plus,'click',()=>{const open=options.hidden;close();options.hidden=!open;plus.setAttribute('aria-expanded',String(open));});
  for(const[id,accept]of[['chooseImage','image/*'],['chooseFile','']])listen(get(id),'click',()=>{picker.accept=accept;close();picker.click();});
  async function loadStickers(){
    const request=++generation;
    grid.replaceChildren();grid.setAttribute('aria-busy','true');
    const loading=document.createElement('div');loading.className='sticker-status';loading.setAttribute('role','status');loading.append(icon('loading'),document.createTextNode('正在读取收藏表情'));grid.append(loading);
    try{
      const result=await onLoadStickers();
      if(controller.signal.aborted||request!==generation||panel.hidden)return;
      if(!Array.isArray(result?.stickers))throw new Error('收藏表情读取失败');
      grid.replaceChildren();
      if(!result.stickers.length){const empty=document.createElement('p');empty.className='sticker-status';empty.textContent='还没有收藏表情';grid.append(empty);}
      result.stickers.forEach((sticker,index)=>{
        const button=document.createElement('button');button.type='button';button.className='sticker-choice';button.title=sticker.label||`收藏表情 ${index+1}`;button.setAttribute('aria-label',button.title);
        const image=document.createElement('img');image.src=sticker.url;image.alt=button.title;image.loading='lazy';image.referrerPolicy='no-referrer';button.append(image);
        listen(button,'pointerdown',event=>event.preventDefault());
        listen(button,'click',async()=>{close();const selection=generation;try{await onSticker(sticker,result.account);}catch(error){if(!controller.signal.aborted&&selection===generation){panel.hidden=false;emoji.setAttribute('aria-expanded','true');showError(error);}}});
        grid.append(button);
      });
    }catch(error){if(!controller.signal.aborted&&request===generation&&!panel.hidden)showError(error);}
    finally{if(request===generation)grid.removeAttribute('aria-busy');}
  }
  function showError(error){
    grid.removeAttribute('aria-busy');grid.replaceChildren();const status=document.createElement('div');status.className='sticker-status md-error-state';status.setAttribute('role','alert');
    const text=document.createElement('span');text.textContent=error?.message||'收藏表情读取失败';const retry=document.createElement('button');retry.type='button';retry.className='icon-button';retry.setAttribute('aria-label','重试读取收藏表情');retry.append(icon('refresh'));listen(retry,'click',()=>{void loadStickers();});status.append(icon('warning'),text,retry);grid.append(status);
  }
  listen(emoji,'pointerdown',event=>event.preventDefault());
  listen(emoji,'click',()=>{const open=panel.hidden;close();if(open){panel.hidden=false;emoji.setAttribute('aria-expanded','true');void loadStickers();}});
  listen(get('refreshStickers'),'click',()=>{void loadStickers();});
  listen(form,'submit',event=>{event.preventDefault();onSubmit();});
  listen(picker,'change',()=>{onFiles([...picker.files]);picker.value='';});
  if(onPaste)listen(input,'paste',onPaste);
  listen(document,'click',event=>{if(event.isTrusted&&!form.contains(event.target))close();});
  listen(document,'keydown',event=>{if(event.key==='Escape')close();});
  function attachments(files,reference,onRemove){
    const tray=get('attachmentTray');tray.replaceChildren();tray.hidden=!files.length;if(!files.length)return;
    const queue=document.createElement('div');queue.className='attachment-queue';
    for(const file of files){const card=document.createElement('div');card.className='attachment-preview'+(file.url?' is-image':'');
      const visual=document.createElement('div');visual.className='attachment-visual';if(file.url){const image=document.createElement('img');image.src=file.url;image.alt=file.name||file.file?.name||'';visual.append(image);}else visual.append(icon('file'));
      const details=document.createElement('div');details.className='attachment-details';const name=document.createElement('strong');name.textContent=file.name||file.file?.name||'附件';const insert=document.createElement('button');insert.className='attachment-insert';insert.type='button';insert.textContent=reference(file);insert.setAttribute('aria-label','插入 '+reference(file));insert.onclick=()=>onInsert(reference(file));details.append(name,insert);
      const remove=document.createElement('button');remove.type='button';remove.className='attachment-remove';remove.setAttribute('aria-label','移除 '+name.textContent);remove.append(icon('close'));remove.onclick=()=>onRemove(file);card.append(visual,details,remove);queue.append(card);}
    tray.append(queue);
  }
  return {form,input,picker,highlight:get('messageHighlight'),popup:get('attachmentSuggestions'),send:get('sendButton'),tray:get('attachmentTray'),close,attachments,
    update({busy=false,muted=false,hasContent=true,error='',unavailable='',reply=null,onClearReply=null}){let replyBar=form.querySelector('.composer-reply');if(reply&&!replyBar){replyBar=document.createElement('div');replyBar.className='composer-reply';form.prepend(replyBar);}if(replyBar){replyBar.hidden=!reply;replyBar.replaceChildren();if(reply){const text=document.createElement('span');text.textContent=reply;const clear=document.createElement('button');clear.type='button';clear.className='icon-button';clear.setAttribute('aria-label','取消回复');clear.append(icon('close'));clear.onclick=onClearReply;replyBar.append(icon('reply'),text,clear);}}input.disabled=muted||!!unavailable;plus.disabled=!!unavailable;emoji.disabled=!!unavailable;input.placeholder=unavailable?`${unavailable} · 可查看历史消息`:'输入消息';get('sendButton').disabled=busy||muted||!!unavailable||!hasContent;get('sendButton').replaceChildren(icon(busy?'loading':'send'));let status=form.querySelector('.composer-state');if(!status){status=document.createElement('p');status.className='composer-state';status.setAttribute('role','status');form.prepend(status);}status.textContent=unavailable|| (muted?'当前会话已被禁言':error);status.hidden=!status.textContent;},
    destroy(){generation++;controller.abort();root.replaceChildren();}};
}


export {createComposerUI};

/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";
function createComposerUI(root,{icon,onSubmit,onFiles,onPaste,onInsert}){
  const controller=new AbortController();
  const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal:controller.signal});
  root.innerHTML='        <form class="composer" id="composer">\n          <input type="file" id="fileInput" multiple hidden><div id="attachmentTray" class="attachment-tray" hidden></div>\n          <div class="send-options" id="sendOptions" hidden>\n            <button type="button" id="chooseImage"><span data-icon="image" aria-hidden="true"></span>图片</button><button type="button" id="chooseFile"><span data-icon="file" aria-hidden="true"></span>文件</button><button type="button" id="chooseEmoji" aria-expanded="false"><span data-icon="smile" aria-hidden="true"></span>表情</button>\n            <div id="emojiGrid" class="emoji-grid" hidden aria-label="表情选择"></div>\n          </div>\n          <div id="attachmentSuggestions" class="reference-suggestions" role="listbox" aria-label="附件引用补全" hidden></div>\n          <div class="composer-row">\n            <button class="plus-button" id="plusButton" type="button" aria-label="更多发送功能" title="更多发送功能" aria-expanded="false" aria-controls="sendOptions" data-icon="paperclip"></button>\n            <div class="composer-field">\n              <div class="composer-editor"><pre class="composer-highlight" id="messageHighlight" aria-hidden="true"></pre><textarea id="messageInput" rows="1" maxlength="4000" placeholder="输入消息" aria-label="消息内容" spellcheck="false"></textarea></div>\n              <button class="send-button" id="sendButton" type="submit" aria-label="发送" title="发送" data-icon="send"></button>\n            </div>\n          </div>\n        </form>';
  const get=id=>root.querySelector('#'+id), form=get('composer'),input=get('messageInput'),picker=get('fileInput'),plus=get('plusButton'),options=get('sendOptions'),emojiGrid=get('emojiGrid');
  for(const marker of root.querySelectorAll('[data-icon]'))marker.replaceChildren(icon(marker.dataset.icon));
  const close=()=>{options.hidden=true;plus.setAttribute('aria-expanded','false');};
  listen(plus,'click',()=>{options.hidden=!options.hidden;plus.setAttribute('aria-expanded',String(!options.hidden));});
  for(const[id,accept]of[['chooseImage','image/*'],['chooseFile','']])listen(get(id),'click',()=>{picker.accept=accept;close();picker.click();});
  listen(get('chooseEmoji'),'click',()=>{emojiGrid.hidden=!emojiGrid.hidden;get('chooseEmoji').setAttribute('aria-expanded',String(!emojiGrid.hidden));});
  for(const[emoji,label]of Object.entries({'😀':'开心','😂':'大笑','🥹':'感动','😊':'微笑','😍':'喜欢','😎':'酷','🤔':'思考','😭':'哭泣','👍':'赞','👏':'鼓掌','🙏':'感谢','🤝':'握手','❤️':'爱心','🎉':'庆祝','✅':'完成','🌹':'玫瑰'})){
    const button=document.createElement('button');button.type='button';button.textContent=emoji;button.title=label;button.setAttribute('aria-label',label);listen(button,'pointerdown',event=>event.preventDefault());listen(button,'click',()=>{onInsert(emoji);close();input.focus();});emojiGrid.append(button);
  }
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
    update({busy=false,muted=false,hasContent=true,error='',unavailable='',reply=null,onClearReply=null}){let replyBar=form.querySelector('.composer-reply');if(reply&&!replyBar){replyBar=document.createElement('div');replyBar.className='composer-reply';form.prepend(replyBar);}if(replyBar){replyBar.hidden=!reply;replyBar.replaceChildren();if(reply){const text=document.createElement('span');text.textContent=reply;const clear=document.createElement('button');clear.type='button';clear.className='icon-button';clear.setAttribute('aria-label','取消回复');clear.append(icon('close'));clear.onclick=onClearReply;replyBar.append(icon('reply'),text,clear);}}input.disabled=muted||!!unavailable;plus.disabled=!!unavailable;input.placeholder=unavailable?`${unavailable} · 可查看历史消息`:'输入消息';get('sendButton').disabled=busy||muted||!!unavailable||!hasContent;get('sendButton').replaceChildren(icon(busy?'loading':'send'));let status=form.querySelector('.composer-state');if(!status){status=document.createElement('p');status.className='composer-state';status.setAttribute('role','status');form.prepend(status);}status.textContent=unavailable|| (muted?'当前会话已被禁言':error);status.hidden=!status.textContent;},
    destroy(){controller.abort();root.replaceChildren();}};
}


export {createComposerUI};

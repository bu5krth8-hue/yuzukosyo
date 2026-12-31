// This control only appears for the owner of an existing consent.
(() => {
  'use strict';
  const slot=document.getElementById('previousConsent');
  if(!slot)return;
  let owner='', generation=0, pending=null;
  const direct=()=>location.hash==='#previousConsent';
  function clear(){
    ++generation;
    owner='';
    pending?.abort();
    pending=null;
    slot.hidden=true;
    slot.replaceChildren();
  }
  const node=(name,text)=>{
    const n=document.createElement(name);
    n.textContent=text;
    if(name==='button')n.type='button';
    return n;
  };
  async function mount(csrf){
    if(!csrf||csrf===owner)return;
    clear();
    owner=csrf;
    const gen=generation;
    async function call(d){
      const controller=new AbortController();
      pending=controller;
      const timer=setTimeout(()=>controller.abort(),12000);
      try{
        const r=await fetch('/api/stream-attendance',{method:'POST',credentials:'same-origin',cache:'no-store',
          headers:{'Content-Type':'application/json','X-RPG-CSRF':csrf},
          body:JSON.stringify(d),signal:controller.signal});
        if(!r.ok)throw Error();
        return await r.json();
      }finally{
        clearTimeout(timer);
        if(pending===controller)pending=null;
      }
    }
    const status=node('p','');
    status.setAttribute('role','status');
    let proof;
    try{
      const data=await call({action:'withdrawal-info'});
      if(gen!==generation||data.proof===null)return;
      if(typeof data.proof!=='string'||!/^[a-f0-9]{64}$/.test(data.proof))throw Error();
      proof=data.proof;
    }catch{
      if(gen!==generation||!direct())return;
      status.textContent='同意の状態を確認できません。再読み込みしてお試しください。';
      slot.replaceChildren(status);slot.hidden=false;return;
    }
    const detail=node('details','');
    const open=node('summary','以前の配信出席の同意を取り消す');
    const note=node('p','配信出席の掲載と同期は終了しました。同意を取り消すと、サイトに残っている自分の配信出席の設定と記録が削除されます。来場スタンプやゲームの記録には影響しません。');
    const yes=node('button','同意を取り消して削除する');
    const no=node('button','キャンセル');
    no.onclick=()=>{detail.open=false;open.focus()};
    yes.onclick=async()=>{
      if(gen!==generation||yes.disabled||!detail.open)return;
      yes.disabled=no.disabled=true;
      status.textContent='処理しています…';
      try{
        const data=await call({action:'withdraw',proof});
        if(gen!==generation)return;
        if(!data.removed)throw Error();
        proof='';
        slot.replaceChildren(status);
        status.textContent='同意を取り消し、サイトの配信出席の設定と記録を削除しました。';
      }catch{
        if(gen!==generation)return;
        yes.disabled=no.disabled=false;
        status.textContent='削除を確認できません。再読み込みして状態を確認してください。';
      }
    };
    detail.append(open,note,no,yes);
    slot.replaceChildren(detail,status);
    slot.hidden=false;
    if(direct()){slot.scrollIntoView({block:'center'});open.focus({preventScroll:true})}
  }
  window.previousConsentControl={mount,clear};
  document.dispatchEvent(new Event('previous-consent-ready'));
})();

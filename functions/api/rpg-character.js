import {currentSession} from './rpg-account.js';
import {json,sameOrigin} from './town-support.js';
import {readBody} from './rpg-info.js';
import {validateAvatar} from './rpg-residents.js';

import {lookIds} from '../../rpg-look-catalog.js';

const sprites = ['forest','knight','mage','healer'];
const colors = ['original','warm','cool','violet'];
const accessories = ['none','leaf','star','ribbon'];
const genders = ['unset','male','female','nonbinary','private'];
const characterSQL = 'SELECT c.*,p.avatar_revision,LENGTH(p.avatar)>0 AS has_image FROM web_character c LEFT JOIN web_profiles p ON p.public_id=c.public_id WHERE c.public_id=?';

function publicLook(row) {
  return {sprite:row.sprite?.split(':')[0],color:row.color,accessory:row.accessory,
    image:row.has_image?'api/rpg-character?image='+row.public_id+'&v='+row.avatar_revision:null};
}

export async function characterLook(db,id,guest=false) {
  try {
    const row = await db.prepare(characterSQL).bind(id).first();
    if (!row || (guest && !row.share_image)) return null;
    return publicLook(row);
  } catch (error) {
    if (!String(error.message).includes('no such table: web_character')) throw error;
    return null;
  }
}

export async function onRequest({request,env}) {
  const db = env.RPG_SUPPORT;
  if (!db) return json({error:'not_configured'},503);
  try {
    if(request.method==='GET'&&new URL(request.url).searchParams.has('showcase')){
      const result=await db.prepare(
        "SELECT c.public_id,c.sprite,c.color,c.accessory FROM web_character c JOIN rpg_accounts a USING(public_id) WHERE a.active=1 AND c.sprite LIKE '%:public' LIMIT 1000"
      ).all();
      return json({looks:Object.fromEntries(result.results.map(row=>[row.public_id,publicLook(row)]))});
    }
    const session = await currentSession(request,db);
    if (!session) return json({error:'login_required'},401);
    const id = session.public_id;
    if (request.method === 'GET') {
      const imageId = new URL(request.url).searchParams.get('image');
      if (imageId !== null) {
        if (!/^[a-f0-9]{64}$/.test(imageId)) return new Response(null,{status:404});
        const row = await db.prepare(
          'SELECT p.avatar FROM web_profiles p JOIN rpg_accounts a USING(public_id) ' +
          'LEFT JOIN web_character c USING(public_id) LEFT JOIN web_random_support_settings s USING(public_id) ' +
          'WHERE p.public_id=? AND a.active=1 AND (p.public_id=? OR (c.share_image=1 AND COALESCE(s.enabled,1)=1 AND ' +
          "EXISTS(SELECT 1 FROM idle274_runs r, json_each(r.run_json,'$.guests') g WHERE r.public_id=? AND json_extract(g.value,'$.id')=p.public_id)))"
        ).bind(imageId,id,id).first();
        if (!row?.avatar) return new Response(null,{status:404});
        return new Response(Uint8Array.from(atob(row.avatar),c=>c.charCodeAt(0)),{headers:{
          'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
        }});
      }
      const {results:outfits}=await db.prepare('SELECT slot,sprite,color,accessory FROM rpg_character_outfits WHERE public_id=? ORDER BY slot').bind(id).all();
      const row = await db.prepare(characterSQL).bind(id).first();
      const avatar = row || await db.prepare('SELECT public_id,avatar_revision,LENGTH(avatar)>0 AS has_image FROM web_profiles WHERE public_id=?').bind(id).first();
      const legacy = row ? null : await db.prepare(
        "SELECT CASE WHEN json_valid(state_json) THEN json_extract(state_json,'$.appearance.sprite') END AS sprite FROM idle270_state WHERE public_id=?"
      ).bind(id).first();
      const opt=await db.prepare("SELECT value FROM web_rpg_snapshot WHERE key=?").bind('yuzu_photo_opt_'+id).first();
      const photoOK=!!row?.sprite?.endsWith(':public')&&/^"[a-f0-9]{64}"$/.test(opt?.value||'');
      return json({id,outfits,photoOK,saved:!!row,publicLook:!!row?.sprite?.endsWith(':public'),csrf:session.csrf,gender:row?.gender||'unset',shareImage:!!row?.share_image,
        look:publicLook({public_id:id,sprite:sprites[legacy?.sprite]||'forest',color:'original',accessory:'none',...avatar})});
    }
    if (request.method !== 'POST') return json({error:'method'},405);
    if (!sameOrigin(request)||request.headers.get('X-RPG-CSRF')!==session.csrf) return json({error:'csrf'},403);
    const d = await readBody(request,140000);
    if(d.action==='save_outfit'){
      if(!Number.isInteger(d.slot)||d.slot<1||d.slot>3||!lookIds.has(d.sprite)||!colors.includes(d.color)||!accessories.includes(d.accessory))return json({error:'invalid'},400);
      await db.prepare('INSERT INTO rpg_character_outfits(public_id,slot,sprite,color,accessory) VALUES(?,?,?,?,?) ON CONFLICT(public_id,slot) DO UPDATE SET sprite=excluded.sprite,color=excluded.color,accessory=excluded.accessory').bind(id,d.slot,d.sprite,d.color,d.accessory).run();
      return json({ok:true});
    }
    if (!lookIds.has(d.sprite)||!colors.includes(d.color)||!accessories.includes(d.accessory)||
      !genders.includes(d.gender)||typeof d.shareImage!=='boolean'||(d.publicLook!==undefined&&typeof d.publicLook!=='boolean')||(d.removeImage && d.avatar)) return json({error:'invalid'},400);
    if(d.photoOK!==undefined&&typeof d.photoOK!=='boolean')return json({error:'invalid'},400);
    const commands = [db.prepare(
      'INSERT INTO web_character(public_id,gender,sprite,color,accessory,share_image) VALUES(?,?,?,?,?,?) ' +
      `ON CONFLICT(public_id) DO UPDATE SET gender=excluded.gender,
      sprite=CASE WHEN ? AND web_character.sprite LIKE '%:public' THEN excluded.sprite||':public' ELSE excluded.sprite END,
      color=excluded.color,accessory=excluded.accessory,share_image=excluded.share_image`
    ).bind(id,d.gender,d.sprite+(d.publicLook?':public':''),d.color,d.accessory,d.shareImage?1:0,d.publicLook===undefined?1:0)];
    if (d.avatar) commands.push(db.prepare(
      'INSERT INTO web_profiles(public_id,avatar,avatar_revision,updated_at) VALUES(?,?,1,?) ' +
      'ON CONFLICT(public_id) DO UPDATE SET avatar=excluded.avatar,avatar_revision=avatar_revision+1,updated_at=excluded.updated_at'
    ).bind(id,validateAvatar(d.avatar),Date.now()));
    if (d.removeImage) commands.push(db.prepare('UPDATE web_profiles SET avatar=NULL,avatar_revision=avatar_revision+1 WHERE public_id=?').bind(id));
    // One grant per uninterrupted opt-in. Opting back in never reactivates past photos.
    const consent='yuzu_photo_opt_'+id;
    if(d.publicLook===false||d.photoOK===false){
      commands.push(db.prepare('DELETE FROM web_rpg_snapshot WHERE key=?').bind(consent));
    }else if(d.publicLook===true&&d.photoOK===true){
      const grant=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
      commands.push(db.prepare('INSERT OR IGNORE INTO web_rpg_snapshot(key,captured_at,value) VALUES(?,?,?)').bind(consent,Date.now(),JSON.stringify(grant)));
    }
    if(d.publicLook===false){
      commands.push(db.prepare("UPDATE cottage311_pair SET state='closed',revision=?,expires=0 WHERE guest=? AND state IN ('pending','visiting')").bind(crypto.randomUUID(),id));
    }
    await db.batch(commands);
    return json({ok:true});
  } catch (error) {
    const invalid = ['invalid_image','image_dimensions','large'].includes(error.message);
    return json({error:invalid?error.message:'character_unavailable'},invalid?400:503);
  }
}

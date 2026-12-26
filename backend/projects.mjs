import {changeProjects} from '../docs/projects.js';

// The preview's local library never contains room codes, seat credentials or nicknames.
function readProjects(db){
  db.prepare('CREATE TABLE IF NOT EXISTS script_library (id INTEGER PRIMARY KEY, value TEXT NOT NULL)').run();
  const entry=db.prepare('SELECT value FROM script_library WHERE id=1').first();
  if(entry)return JSON.parse(entry.value);
  let rows=[];
  if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='lottery_rooms'").first()){
    const legacy=db.prepare("SELECT json_group_array(json_object('title',json_extract(payload,'$.title'),'plan',json_extract(payload,'$.script'),'seats',json_extract(payload,'$.seats'),'order',json_extract(payload,'$.ordering'))) AS entries FROM lottery_rooms WHERE json_extract(payload,'$.script.id')='new'").first();
    for(const item of JSON.parse(legacy.entries)){
      try{rows=changeProjects(rows,{...item,total:item.plan.total,action:'import'}).rows}catch{}
    }
  }
  writeProjects(db,rows);
  return rows;
}
function writeProjects(db,rows){
  db.prepare('INSERT OR REPLACE INTO script_library(id,value) VALUES(1,?)').bind(JSON.stringify(rows)).run();
}

// On the loopback preview the room and its library card commit together.
// Use only the validated plan, plus the requested illustration.
export function saveScriptRoom(db,statement,state,cover){
  return db.transaction(()=>{
    const rows=readProjects(db);
    const inserted=statement.run();
    if(!inserted.meta.changes)return inserted;
    const {title,script:plan,seats,ordering:order}=state;
    const result=changeProjects(rows,{action:'save',title,total:plan.total,plan,seats,order,cover});
    writeProjects(db,result.rows);
    return {...inserted,projectNo:result.project.no};
  });
}
export function localProjects(db,host,port,request){
  const headers={'content-type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  const send=(status,data)=>Response.json(data,{status,headers});
  const origin='http://127.0.0.1:'+port;
  if(host!=='127.0.0.1'||request.headers.host!=='127.0.0.1:'+port||
     request.headers.origin!==origin||request.method!=='POST'||request.headers['content-type']?.split(';')[0]!=='application/json')
    return send(403,{error:'请在本机预览中管理剧本。'});
  let body;
  try{body=JSON.parse(request.text)}catch{return send(400,{error:'无法读取剧本设置。'})}
  let result;
  try{
    result=db.transaction(()=>{
      const rows=readProjects(db);
      const value=changeProjects(rows,body);
      if(value.rows!==rows)writeProjects(db,value.rows);
      return value;
    });
  }
  catch(error){return send(409,{error:error.message})}
  return send(200,result);
}

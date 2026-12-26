import {DatabaseSync} from 'node:sqlite';
import {storage} from './adapter.mjs';

export function openDatabase(path){
  const db=new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;');
  const exec=(sql,args)=>{
    const stmt=db.prepare(sql);
    if(/^SELECT/i.test(sql.trim()))return {rows:stmt.all(...args),changes:0};
    return {rows:[],changes:stmt.run(...args).changes};
  };
  const transact=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn(); db.exec('COMMIT');return value;}
    catch(err){db.exec('ROLLBACK');throw err}
  };
  return {...storage(exec,transact),transaction:transact,close:()=>db.close()};
}

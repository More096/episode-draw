import {schema} from './schema.mjs';

// The same room protocol runs on a single SQLite database on Node or in a Durable Object.
export function storage(exec,transaction){
  for(const sql of schema)exec(sql,[]);
  function prepare(sql,params=[]){
    return {
      bind(...values){return prepare(sql,values)},
      first(key){const row=exec(sql,params).rows[0];return key?row?.[key]??null:row??null},
      run(){return {meta:{changes:exec(sql,params).changes}}}
    };
  }
  return {prepare,batch:queries=>transaction(()=>queries.map(q=>q.run()))};
}
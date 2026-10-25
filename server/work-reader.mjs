import { DatabaseSync } from 'node:sqlite';

process.once('message',workerData=>{
let db;
try{
  db=new DatabaseSync(workerData.file,{readOnly:true,timeout:workerData.busyTimeout});
  db.exec('PRAGMA trusted_schema=OFF');
  const schema=db.prepare("SELECT type,sql FROM sqlite_master WHERE name='local_thread_catalog'").get();
  // Do not evaluate catalog views or virtual tables supplied by a writable desktop database.
  if(schema?.type!=='table'||/^\s*CREATE\s+VIRTUAL\s+TABLE/i.test(schema.sql||''))throw new Error('Unsupported catalog schema');
  const query=db.prepare(`SELECT thread_id,substr(display_title,1,300) AS display_title,source_updated_at,project_id FROM local_thread_catalog
    WHERE source_kind='chatgpt' AND conversation_origin='tpp' AND missing_candidate=0 AND project_id=?
    AND typeof(thread_id)='text' AND length(thread_id) BETWEEN 1 AND 200
    ORDER BY source_updated_at DESC LIMIT ?`);
  const projects=workerData.projects.map(project=>({id:project.id,rows:project.ids.flatMap(id=>query.all(id,workerData.limit))}));
  process.send({projects});
}catch{
  // Never send database contents, SQL text or exception messages across the worker boundary.
  process.send({error:true});
}finally{db?.close();process.disconnect();}
});

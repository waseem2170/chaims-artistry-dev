// One row per UTC billing month. No portrait, text, account or client identifier.
export function billingMonth(now=new Date()){
 return now.toISOString().slice(0,7)
}
export async function monthlyUsage(db,month=billingMonth()){
 const row=await db.prepare(`SELECT limit_micros AS 'limit',
  coalesce(micros,0) AS micros,coalesce(missing,0) AS missing
  FROM studio_budget LEFT JOIN studio_month ON month = ? WHERE id = 1`).bind(month).first()
 if(!row)throw Error('Missing budget')
 return {month,...row}
}
export async function recordUsage(db,amount,month=billingMonth()){
 await db.prepare(`INSERT INTO studio_month(month,micros,missing) VALUES(?,?,?)
  ON CONFLICT(month) DO UPDATE SET micros=micros+excluded.micros, missing=missing+excluded.missing`)
  .bind(month,amount??0,amount===null?1:0).run()
}

type PartyKey = {type:string; id:string; name:string};

function fields(line:string) {
  const values:string[] = [];
  let cell='', quoted=false, closed=false;
  for (let i=0; i<line.length; i++) {
    const ch=line[i];
    if (quoted) {
      if (ch!=='"') cell+=ch;
      else if (line[i+1]==='"') {cell+='"'; i++;}
      else {quoted=false;closed=true;}
    } else if (ch===',') {values.push(cell.trim());cell='';closed=false;}
    else if (ch==='"' && !cell.trim() && !closed) quoted=true;
    else if (ch==='"' || (closed && ch.trim())) throw Error('Invalid quotes');
    else cell+=ch;
  }
  if (quoted) throw Error('Unclosed quote or multi-line field');
  values.push(cell.trim());
  return values;
}

export function ticketRows(text:string, parties:PartyKey[], existing:string[]) {
  const seen=new Set(existing.filter(Boolean).map(s=>s.trim().toUpperCase()));
  function match(type:string, name:string){
    const list=parties.filter(p=>p.type===type && p.name.trim().toLowerCase()===name.toLowerCase());
    if (list.length!==1) throw Error('Require one exact '+type+' match for '+name);
    return list[0];
  }
  return text.trim().split(/\r?\n/).map((line,index)=>{
    try {
      const parts=fields(line);
      if (parts.length!==9 || parts.some(v=>!v)) throw Error('Expected nine non-empty fields');
      const [date,client,pnr,ticketNo,paxName,sector,vendor,cost,sale]=parts;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
          new Date(date).toISOString().slice(0,10)!==date) throw Error('Use a valid YYYY-MM-DD date');
      if (![cost,sale].every(s=>/^\d+(\.\d{1,2})?$/.test(s) && Number(s)<=Number.MAX_SAFE_INTEGER/100)) throw Error('Invalid price');
      const key=ticketNo.toUpperCase();
      if(seen.has(key)) throw Error('Duplicate ticket '+ticketNo);
      seen.add(key);
      return {date,pnr,ticketNo,paxName,sector,costPrice:Number(cost),salePrice:Number(sale),
        customer:match('CUSTOMER',client),supplier:match('SUPPLIER',vendor)};
    } catch (err) {
      throw Error('Row '+(index+1)+' — '+(err instanceof Error?err.message:'Invalid data'));
    }
  });
}

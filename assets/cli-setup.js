'use strict';
document.getElementById('cliSetupForm').addEventListener('submit',async e=>{
 e.preventDefault();const result=document.getElementById('cliSetupResult'),button=e.target.querySelector('button');button.disabled=true;result.textContent='Searching…';
 try{const q=document.getElementById('cliSetupInput').value.trim(),r=await API.get('/cli-search/latest?cli='+encodeURIComponent(q));result.replaceChildren();if(!r.result){result.textContent='No matching OTP received.';return}const row=r.result;for(const [label,value] of [['CLI',row.cli],['Range name',row.range_name||'Unavailable'],['Last OTP received',row.received_at+' UTC'],['Time since',row.time_since]]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;result.append(dt,dd)}}catch(err){result.textContent=err.message||'Lookup failed.'}finally{button.disabled=false}
});

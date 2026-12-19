'use strict';
const el=id=>document.getElementById(id);
const form=el('entry'), f=form.elements;
let state, busy=false, pending;
function show(message) { el('message').textContent=message; }
function add(parent,tag,text) {
  const element=document.createElement(tag);
  element.textContent=text;
  parent.append(element);
  return element;
}
function action(card,label,type,target,max) {
  if(state.user && !state.user.allowed.includes(type)) return;
  let input;
  if (max!==undefined) {
    input=add(add(card,'label',type==='receive'?'Actually received':'Reserve units'),'input','');
    input.type='number';
    input.min=type==='receive'?0:1;
    input.max=max;
    input.value=max;
    input.required=true;
  }
  const button=add(card,'button',label);
  button.onclick=async()=>{
    if (input && !input.reportValidity()) return;
    if (type==='receive' && !confirm('Close this load with '+input.value+' units received?')) return;
    await request({type,target,qty:input?Number(input.value):0});
  };
}
function render() {
  for(const id of ['inventory','queue','loads','log']) el(id).replaceChildren();
  if(state.user) {
    el('mode').textContent='SHARED DEPOT / '+state.user.role.toUpperCase();
    el('actor').value=state.user.id;
    el('actor').readOnly=true;
    for(const option of f.type.options) option.disabled=!state.user.allowed.includes(option.value);
    const first=[...f.type.options].find(option=>!option.disabled);
    form.hidden=!first;
    if(first) {
      f.type.value=first.value;
      f.type.onchange();
    }
  }
  if(!f.namedItem('item').length) for(const item of state.items) f.namedItem('item').add(new Option(item,item));
  for(const [item,qty] of Object.entries(state.inventory)) add(add(el('inventory'),'aside',item),'b',qty);
  if(!state.needs.length) add(el('queue'),'p','Record a request to begin.');
  for(const n of state.needs) {
    const card=add(el('queue'),'article','');
    add(card,'strong','#'+n.id+' · '+['','Routine','High','Urgent'][n.priority]);
    add(card,'h3',n.site+' / '+n.item);
    add(card,'p',n.delivered+' of '+n.qty+' delivered · '+n.open+' unallocated');
    const available=Math.min(n.open,state.inventory[n.item]);
    if(available) action(card,'Reserve','reserve',n.id,available);
    else add(card,'small',n.open?'Awaiting stock':n.delivered===n.qty?'Fulfilled':'Fully allocated');
  }
  if(!state.loads.length) add(el('loads'),'p','Reserved loads will appear here.');
  for(const l of state.loads) {
    const card=add(el('loads'),'article','');
    add(card,'strong','Load #'+l.id+' · '+l.state);
    add(card,'h3',l.site+' / '+l.qty+' '+l.item);
    if(l.state==='Reserved') {
      action(card,'Dispatch','dispatch',l.id);
      action(card,'Release stock','cancel',l.id);
    }
    if(l.state==='In transit') action(card,'Confirm receipt','receive',l.id,l.qty);
    if(l.state==='Closed') add(card,'p',l.received+' received · '+(l.qty-l.received)+' short');
  }
  for(const h of state.history) add(el('log'),'p','#'+h.id+' · '+h.stamp+' · '+h.actor+' — '+h.description);
}
async function remoteBoard(options) {
  const response=await fetch('/board',options);
  const data=await response.json();
  if(!response.ok) throw new Error(data);
  return data;
}
async function request(change) {
  if(busy) return;
  busy=true;
  try {
    const options={};
    if(change) {
      if(!state) throw new Error('Refresh first');
      const payload=JSON.stringify({...change,actor:el('actor').value.trim(),revision:state.revision});
      if(pending?.payload!==payload) pending={payload,token:crypto.randomUUID()};
      options.method='POST';
      options.headers={'content-type':'application/json'};
      options.body=JSON.stringify({...JSON.parse(payload),token:pending.token});
    }
    const data=typeof localBoard==='function'?await localBoard(options):await remoteBoard(options);
    state=data;
    pending=null;
    render();
    if(change && ['need','stock'].includes(change.type)) f.qty.value='';
    show('Revision '+data.revision+' · '+(change?'Entry saved':'Board loaded'));
  } catch(error) {
    show(error.message);
  } finally { busy=false; }
}
f.type.onchange=()=>{
  el('fields').hidden=f.site.disabled=f.type.value==='stock';
};
form.onsubmit=async e=>{
  e.preventDefault();
  await request({type:f.type.value,site:f.site.disabled?'':f.site.value.trim(),
    item:f.namedItem('item').value,priority:Number(f.priority.value),qty:Number(f.qty.value)});
};
el('refresh').onclick=()=>request();
el('download').onclick=()=>{
  if(!state) return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  link.download='relay-'+state.revision+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
request().catch(error=>show(error.message));

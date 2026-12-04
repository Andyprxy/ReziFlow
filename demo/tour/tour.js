(() => {
 const frame=document.querySelector('iframe');
 function render() {
   const params=new URLSearchParams(location.search);
   const residence=params.get('residence')==='cj'?'cj':'adowa';
   const name=residence==='cj'?'CJ Students':'Adowa Living';
   const choices={occupancy:'Occupancy',maintenance:'Maintenance',vetting:'Applications',student:'Student portal'};
   if(residence==='cj') choices.housekeeping='Housekeeping';
   const requested=params.get('view');
   const view=Object.hasOwn(choices,requested)?requested:'occupancy';
   frame.title=name+' · '+choices[view]+' · interactive sample portal';
   document.querySelector('h1').textContent=name+' · '+choices[view];
   const screen=view==='student'?'student-'+residence:view;
   frame.src='screens/'+screen+'.html?residence='+residence;
   frame.hidden=false;
 }
 addEventListener('message',event=>{
   if(event.source!==frame.contentWindow || event.data?.type!=='rezflow-tour') return;
   const target=event.data.view;
   const url=new URL(location.href);
   const options=['occupancy','maintenance','vetting'];
   if(url.searchParams.get('residence')==='cj') options.push('housekeeping');
   if(!options.includes(target) || url.searchParams.get('view')===target) return;
   url.searchParams.set('view',target);
   history.pushState(null,'',url); render();
 });
 addEventListener('popstate',render); render();
})();
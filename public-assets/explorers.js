(() => {
 const departments = {
  "occupancy": [
    "Occupancy",
    "Match a room to the people who live in it.",
    "Check a room’s bed capacity, assigned beds and available spaces. Explore individual blocks or switch to the resident allocation register.",
    "Room allocation dashboard with fictional rooms, bed counts and availability."
  ],
  "maintenance": [
    "Maintenance",
    "See which repairs need attention.",
    "Follow the open repair queue, locate the affected room and inspect the work recorded against each ticket.",
    "Maintenance dashboard with fictional repair requests and their statuses."
  ],
  "vetting": [
    "Applications",
    "Follow an application through review.",
    "Move between pending applications, approved residents and room allocation. Each record in this tour belongs to a fictional applicant.",
    "Student Hub application queue showing sample residents and review stages."
  ],
  "housekeeping": [
    "Housekeeping",
    "Bring feedback back to the cleaning team.",
    "The CJ Students configuration includes a housekeeping ledger. Review a resident’s comment alongside the room, feedback type and status.",
    "Housekeeping dashboard listing sample resident feedback and cleaning requests."
  ]
};
 const students = {
  "adowa": [
    "Your Adowa Living portal.",
    "Use a fictional resident’s digital card, room details and service shortcuts. Open Maintenance to see how the request begins."
  ],
  "cj": [
    "Your CJ Students portal.",
    "Explore a fictional CJ Students resident’s home screen, room details and service menu, including the entry point for housekeeping feedback."
  ]
};
 for (const section of document.querySelectorAll('[data-explorer]')) {
   const residence = section.querySelector('[data-res]');
   const buttons = [...section.querySelectorAll('[data-choice]')];
   const staff = section.dataset.explorer === 'departments';
   let department = 'occupancy';
   function render() {
     const key = residence.value;
     if (key !== 'cj' && department === 'housekeeping') department = 'occupancy';
     for (const button of buttons) {
       button.hidden = button.dataset.choice === 'housekeeping' && key !== 'cj';
       button.setAttribute('aria-pressed',String(button.dataset.choice === department));
     }
     const name = residence.selectedOptions[0].textContent;
     const [label, title, text, alt] = staff ? departments[department] : ['Resident home', ...students[key], name+' student portal with a fictional resident’s digital card and room.'];
     const preview = section.querySelector('[data-preview]');
     const file = staff ? department + (key==='cj' && department!=='housekeeping' ? '-cj' : '') : 'student-'+key;
     const caption = section.querySelector('[data-caption]');
     section.querySelector('[data-head]').textContent=title;
     section.querySelector('[data-body]').textContent=text;
     preview.src='/public-assets/previews/'+file+'.webp';
     preview.alt=alt;
     caption.textContent=name+' · '+label;
     section.querySelector('[data-open]').href='/demo/tour/?'+new URLSearchParams({residence:key,view:staff?department:'student'});
     if (!matchMedia('(prefers-reduced-motion: reduce)').matches && typeof preview.animate === 'function') {
       for (const item of [preview,section.querySelector('.rx-description')]) {
         for (const motion of item.getAnimations()) motion.cancel();
         item.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:250,easing:'ease-out'});
       }
     }
   }
   residence.addEventListener('change',render);
   for (const btn of buttons) btn.addEventListener('click',()=>{department=btn.dataset.choice;render();});
 }
 const films = [...document.querySelectorAll('.rx-film')];
 for (const film of films) {
   film.addEventListener('toggle',() => {
     if (film.open) {
       for (const other of films) if (other!==film) other.open=false;
     } else film.querySelector('video').pause();
   });
 }
})();
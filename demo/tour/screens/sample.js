// These fixtures exist only in the demonstration frame. Closing the frame drops every value.
const sampleStudents = [
  ['Lebo', 'Mokoena', 'A-104', 'Female', 'Bursary'],
  ['Aphiwe', 'Dube', 'B-208', 'Male', 'Cash'],
  ['Tumi', 'Maseko', 'A-106', 'Female', 'Bursary'],
  ['Alex', 'Daniels', 'C-102', 'Male', 'Cash'],
  ['Siviwe', 'Nkosi', 'C-104', 'Female', 'Bursary'],
  ['Noa', 'Pillay', '', 'Male', 'Cash'],
  ['Sam', 'Molefe', '', 'Female', 'Bursary']
].map(([First_Name, Surname, Room_Allocation, Gender, Funding_Type], index) => ({
  First_Name, Surname, Room_Allocation, Gender, Funding_Type,
  Student_Number: 'DEMO-10' + index, Email_Address: 'sample-' + index + '@example.invalid',
  Vetting_Status: Room_Allocation ? 'Approved' : 'Pending',
  Signed_Lease: Room_Allocation ? 'Signed' : '', Year_Level: 'Second year', Course: 'Design',
  Campus_Hub: 'Sample campus', City: 'Pretoria'
}));
const sampleRooms = ['A-104','A-106','A-108','B-208','B-210','B-212','C-102','C-104'].map((Room_ID, index) => ({
  Room_ID, Block: Room_ID[0], Room_Type: index % 3 === 0 ? 'Single' : 'Sharing',
  Total_Beds: index % 3 === 0 ? 1 : 2, Occupied_Beds: sampleStudents.filter(row => row.Room_Allocation === Room_ID).length
}));
const sampleTickets = [
  ['C-104','Joinery','Wardrobe hinge needs tightening.','Open'],
  ['B-208','Plumbing','Kitchen tap drips after use.','In progress'],
  ['A-106','Electrical','Desk lamp needs a replacement bulb.','Open'],
  ['A-104','Furniture','Study chair has a loose wheel.','Open'],
  ['C-102','Plumbing','Replaced the shower seal.','Resolved']
].map(([Room, Category, Description, Repair_Status], index) => ({
  Ticket_ID:'DEMO-R' + (21+index), Room, Category, Description, Repair_Status,
  Timestamp:'2026-09-' + (12+index) + 'T09:30:00', Tech_Notes: Repair_Status === 'Resolved' ? 'Seal fitted. Checked on site.' : ''
}));
const sampleFeedback = [
  {Room:'A-104',Type:'Commendation',Description:'The shared kitchen was spotless after the morning clean.',Status:'Reviewed'},
  {Room:'B-208',Type:'Complaint',Description:'The study room bins need emptying.',Status:'Pending'}
];
const sampleAnswers = new Map([
  ['reziflow-admin-data',sampleStudents], ['reziflow-get-rooms',sampleRooms],
  ['reziflow-get-maintenance',sampleTickets], ['reziflow-get-vetting',sampleStudents[0]],
  ['housekept',sampleFeedback], ['reziflow-get-active-logs',[]]
]);
async function sampleRead(value, options = {}) {
  const key = String(value).split('?')[0].replace('fixture:', '');
  const read = !options.method || options.method.toUpperCase() === 'GET';
  const body = read && sampleAnswers.has(key) ? sampleAnswers.get(key) : [];
  return new Response(JSON.stringify(body), {status:read ? 200 : 405,headers:{'Content-Type':'application/json'}});
}
const sampleSession = new Map([['reziflow_session',JSON.stringify(sampleStudents[0])]]);
const sampleStore = {getItem:key=>sampleSession.get(key) || null, setItem:(key,value)=>sampleSession.set(key,value), removeItem:key=>sampleSession.delete(key)};
function previewNotice() {
  const notice = document.getElementById('sample-note');
  notice.textContent = 'This action is available in the live portal. The tour uses fictional records.';
  notice.hidden = false;
  clearTimeout(previewNotice.timer);
  previewNotice.timer = setTimeout(() => { notice.hidden = true; }, 4200);
}
document.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); previewNotice(); }, true);
document.addEventListener('click', event => {
  const action = event.target.closest('a,button,[onclick],input,label[for]');
  if (!action) return;
  const handler = action.getAttribute('onclick') || '';
  if (action.matches('a[href],input[type=file],label[for]') || /^(?:window\.)?(?:submit|resolveMaintenance|removeAllocation|confirmAllocation|openAllocate|openAllocationModal|openRejectModal|openApprove|approveApplication|download|export|handleLogout|triggerSOS|sendSecurityPing|openShuttleMap|send|handleFile|triggerFile|signLease|loadSignature|manualSync|openNew|openManual|copy|selectDoc)/i.test(handler)) {
    event.preventDefault(); event.stopImmediatePropagation(); previewNotice();
  }
}, true);
document.addEventListener('DOMContentLoaded', () => {
  const notice = document.createElement('div');
  notice.id='sample-note'; notice.hidden=true; notice.setAttribute('role','status'); document.body.append(notice);
  for (const input of document.querySelectorAll('input[type=file]')) input.disabled = true;
});

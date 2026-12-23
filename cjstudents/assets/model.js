// Shared display labels, field names and progress rules.
export const basics = { First_Name: 'First name', Surname: 'Surname', Student_Number: 'Student number' }
export const groups = [
  [
    'About you',
    {
      Mobile_Number: 'Mobile number',
      Gender: 'Gender',
      ID_Number: 'ID or passport number',
      Medical: 'Medical conditions or allergies (optional)',
    },
  ],
  ['Your studies', { Campus_Hub: 'Campus', Course: 'Course', Year_Level: 'Year of study' }],
  ['Home address', { Street_Address: 'Street address', City: 'City', Postal_Code: 'Postal code' }],
  [
    'Guardian',
    {
      Guardian_Name: 'Guardian’s name',
      Guardian_Number: 'Guardian’s phone number',
      Guardian_Relationship: 'Relationship',
    },
  ],
]
export const details = Object.assign({}, ...groups.map((g) => g[1]))
export const choices = {
  Gender: ['Female', 'Male', 'Non-binary', 'Prefer not to say'],
  Campus_Hub: ['TUT Pretoria West', 'TUT Arcadia', 'TUT Arts Campus', 'UP Main Campus', 'Other'],
  Year_Level: [
    '1st Year',
    '2nd Year',
    '3rd Year',
    '4th Year',
    '5th Year',
    '6th Year',
    'Postgraduate (Hons/Masters)',
  ],
  Guardian_Relationship: ['Parent', 'Sibling', 'Relative', 'Other'],
  Funding_Type: ['NSFAS', 'Bursary', 'Cash'],
}
export function requirements(funding) {
  const cash = funding === 'Cash'
  return {
    id: cash ? 'Payer and student IDs' : 'ID or passport',
    reg: 'Proof of registration',
    fund: cash
      ? 'Three months of bank statements'
      : funding === 'Bursary'
        ? 'Bursary letter'
        : 'Proof of funding',
    ...(cash ? { payslip: 'Latest payslip' } : {}),
  }
}
export function progress(p, files) {
  const keys = Object.keys(details).filter((k) => k !== 'Medical')
  const slots = Object.keys(requirements(p.Funding_Type))
  const info = keys.filter((k) => p[k]).length
  const docs = p.Funding_Type ? slots.filter((k) => files[k]).length : 0
  return {
    info,
    docs,
    total: keys.length,
    needed: slots.length,
    complete: info === keys.length && docs === slots.length,
  }
}
export const services = {
  Plumbing: 'droplets',
  Electrical: 'zap',
  Furniture: 'armchair',
  'Doors & locks': 'key-round',
  'Common area': 'building-2',
  Housekeeping: 'brush',
  Other: 'wrench',
}
export const areas = ['Study room', 'TV room', 'Laundry room', 'Corridor', 'Other shared space']
export const alerts = {
  'Suspicious activity': 'eye',
  Escort: 'users-round',
  'Noise or disturbance': 'volume-2',
  'Medical help': 'heart-pulse',
}
export const stages = ['Logged', 'Assigned', 'Fixing', 'Resolved']
export const dispatch = ['Recorded', 'Acknowledged', 'On the way', 'Resolved']
export const driverActions = ['Quagga stop', 'Wait 5 minutes', 'Message the driver']
export const requests = ['Room change', 'End lease', 'Wi-Fi help', 'Review application']

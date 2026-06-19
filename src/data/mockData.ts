import type { Patient, Consultation, Doctor, ConsultationRequest, Vitals, AIAnalysis } from '../types';

export const mockPatients: Patient[] = [
  {
    id: 'PAT-001',
    name: 'Ramesh Kumar',
    age: 42,
    gender: 'Male',
    phone: '9876543210',
    aadhaar: '1234-5678-9012',
    language: 'Hindi',
    village: 'Kothapalli',
    district: 'Warangal',
    registeredDate: '2025-08-15',
  },
  {
    id: 'PAT-002',
    name: 'Lakshmi Devi',
    age: 35,
    gender: 'Female',
    phone: '9876543211',
    language: 'Telugu',
    village: 'Mahabubabad',
    district: 'Warangal',
    registeredDate: '2025-09-20',
  },
  {
    id: 'PAT-003',
    name: 'Suresh Yadav',
    age: 58,
    gender: 'Male',
    phone: '9876543212',
    aadhaar: '4567-8901-2345',
    language: 'Hindi',
    village: 'Narsampet',
    district: 'Warangal',
    registeredDate: '2025-07-10',
  },
];

export const mockConsultations: Consultation[] = [
  {
    id: 'CON-001',
    patientId: 'PAT-001',
    doctorId: 'DOC-001',
    date: '2025-11-01',
    status: 'completed',
    diagnosis: 'Eczema (Atopic Dermatitis)',
    prescription: {
      id: 'PRE-001',
      medicines: [
        { name: 'Betamethasone Cream', dose: '0.1%', frequency: 'Twice daily', duration: '14 days', instructions: 'Apply thin layer on affected area' },
        { name: 'Cetirizine', dose: '10mg', frequency: '1-0-0', duration: '10 days', instructions: 'Take before bed' },
      ],
      instructions: 'Keep affected area moisturized. Avoid scratching. Use mild soap.',
      followUpDate: '2025-11-15',
      isDigital: true,
    },
    images: [
      { id: 'IMG-001', url: '', bodyPart: 'Left Forearm', timestamp: '2025-11-01T10:30:00', annotations: ['Scaly plaques', 'Erythema'] },
    ],
    vitals: {
      heartRate: 76,
      heartRateSTS: 0.94,
      spo2: 98,
      spo2STS: 0.97,
      temperature: 98.4,
      temperatureSTS: 0.91,
      timestamp: '2025-11-01T10:25:00',
    },
    intake: {
      bodyParts: ['Left Forearm'],
      duration: '3',
      durationUnit: 'months',
      symptoms: ['Itching', 'Scaling'],
      additionalSymptoms: [],
      previousTreatment: 'None',
      fever: false,
      allergies: 'None known',
      familyHistory: 'Father had similar condition',
    },
    aiAnalysis: {
      conditions: [
        { name: 'Eczema', confidence: 82, description: 'Atopic dermatitis with characteristic scaly plaques' },
        { name: 'Psoriasis', confidence: 11, description: 'Possible psoriatic presentation' },
        { name: 'Tinea Corporis', confidence: 7, description: 'Fungal infection less likely' },
      ],
      features: ['Scaly Plaques', 'Chronic Duration', 'No Fever', 'Bilateral Distribution'],
      riskLevel: 'medium',
      confidence: 0.82,
    },
    outcome: 'better',
  },
  {
    id: 'CON-002',
    patientId: 'PAT-002',
    doctorId: 'DOC-002',
    date: '2025-10-20',
    status: 'completed',
    diagnosis: 'Tinea Capitis',
    prescription: {
      id: 'PRE-002',
      medicines: [
        { name: 'Griseofulvin', dose: '500mg', frequency: '1-0-1', duration: '6 weeks', instructions: 'Take with fatty food' },
        { name: 'Ketoconazole Shampoo', dose: '2%', frequency: 'Twice weekly', duration: '4 weeks', instructions: 'Leave on scalp for 5 minutes' },
      ],
      instructions: 'Do not share combs or towels. Wash bed linens weekly.',
      followUpDate: '2025-11-20',
      isDigital: true,
    },
    images: [
      { id: 'IMG-002', url: '', bodyPart: 'Scalp', timestamp: '2025-10-20T14:00:00', annotations: ['Patchy hair loss', 'Scaling'] },
    ],
    vitals: {
      heartRate: 82,
      heartRateSTS: 0.92,
      spo2: 97,
      spo2STS: 0.95,
      temperature: 99.1,
      temperatureSTS: 0.89,
      timestamp: '2025-10-20T13:55:00',
    },
    intake: {
      bodyParts: ['Scalp'],
      duration: '2',
      durationUnit: 'months',
      symptoms: ['Hair Loss', 'Itching', 'Scaling'],
      additionalSymptoms: ['Dandruff'],
      previousTreatment: 'Home remedies - coconut oil',
      fever: false,
      allergies: 'None',
      familyHistory: 'None',
    },
    outcome: 'same',
  },
];

export const mockDoctors: Doctor[] = [
  {
    id: 'DOC-001',
    name: 'Dr. Priya Sharma',
    specialty: 'Dermatology',
    languages: ['Hindi', 'English', 'Telugu'],
    rating: 4.8,
    experience: 12,
    available: true,
    currentLoad: 2,
    maxLoad: 5,
  },
  {
    id: 'DOC-002',
    name: 'Dr. Arun Reddy',
    specialty: 'Dermatology',
    languages: ['Telugu', 'English', 'Hindi'],
    rating: 4.6,
    experience: 8,
    available: true,
    currentLoad: 3,
    maxLoad: 5,
  },
  {
    id: 'DOC-003',
    name: 'Dr. Meena Patel',
    specialty: 'General Medicine',
    languages: ['Hindi', 'Gujarati', 'English'],
    rating: 4.9,
    experience: 15,
    available: false,
    currentLoad: 5,
    maxLoad: 5,
  },
  {
    id: 'DOC-004',
    name: 'Dr. Srinivas Rao',
    specialty: 'Dermatology',
    languages: ['Telugu', 'Hindi', 'English'],
    rating: 4.7,
    experience: 10,
    available: true,
    currentLoad: 1,
    maxLoad: 5,
  },
];

export const mockActiveRequest: ConsultationRequest = {
  id: 'REQ-001',
  patientId: 'PAT-001',
  patient: mockPatients[0],
  language: 'Hindi',
  urgency: 'medium',
  symptoms: ['Itching', 'Scaling', 'Redness'],
  bodyParts: ['Left Forearm', 'Right Forearm'],
  specialty: 'Dermatology',
  intake: {
    bodyParts: ['Left Forearm', 'Right Forearm'],
    duration: '3',
    durationUnit: 'months',
    symptoms: ['Itching', 'Scaling'],
    additionalSymptoms: ['Redness has spread'],
    previousTreatment: 'Betamethasone Cream (previous visit)',
    fever: false,
    allergies: 'None known',
    familyHistory: 'Father had eczema',
  },
  timestamp: new Date().toISOString(),
  status: 'waiting',
};

export const mockLiveVitals: Vitals = {
  heartRate: 78,
  heartRateSTS: 0.96,
  spo2: 97,
  spo2STS: 0.94,
  temperature: 98.6,
  temperatureSTS: 0.92,
  timestamp: new Date().toISOString(),
};

export const mockLiveAI: AIAnalysis = {
  conditions: [
    { name: 'Eczema (Atopic Dermatitis)', confidence: 78, description: 'Chronic inflammatory skin condition with characteristic erythematous, scaly patches' },
    { name: 'Psoriasis', confidence: 14, description: 'Autoimmune condition causing rapid skin cell buildup' },
    { name: 'Contact Dermatitis', confidence: 5, description: 'Allergic or irritant reaction' },
    { name: 'Tinea Corporis', confidence: 3, description: 'Fungal infection of the skin' },
  ],
  features: ['Erythematous Patches', 'Scaling', 'Bilateral Distribution', 'Chronic Course', 'No Vesicles'],
  riskLevel: 'medium',
  confidence: 0.78,
};

export const bodyPartQuestions: Record<string, string[]> = {
  'Face': ['Acne?', 'Pigmentation changes?', 'Swelling around eyes?', 'Rash pattern symmetrical?'],
  'Scalp': ['Hair loss?', 'Dandruff?', 'Oily or dry scalp?', 'Any crusting?'],
  'Arms': ['Both arms affected?', 'Inner or outer surface?', 'Near joints?', 'Any blistering?'],
  'Legs': ['Both legs affected?', 'Ankle swelling?', 'Varicose veins present?', 'Open sores?'],
  'Back': ['Upper or lower back?', 'Along spine?', 'Spreading pattern?', 'Any raised bumps?'],
  'Chest': ['Spreading to neck?', 'Around nipple area?', 'Symmetrical rash?', 'Color change?'],
  'Hands': ['Palms or back of hands?', 'Between fingers?', 'Nail changes?', 'Cracking skin?'],
  'Feet': ['Soles or top?', 'Between toes?', 'Nail discoloration?', 'Odor present?'],
  'Neck': ['Front or back?', 'Dark patches?', 'Skin tags?', 'Swollen lymph nodes?'],
  'Groin': ['Both sides?', 'Extending to thighs?', 'Moist or dry?', 'Foul odor?'],
};

export const symptomsList = [
  'Itching', 'Pain', 'Burning', 'Discharge', 'Scaling',
  'Redness', 'Swelling', 'Blistering', 'Crusting', 'Bleeding',
  'Dry Skin', 'Oozing', 'Color Change', 'Thickening', 'Numbness',
];

export const languageOptions = ['Hindi', 'Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Odia', 'English'];

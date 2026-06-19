export type PatientStage =
  | "arrival"
  | "patient-type"
  | "lookup"
  | "registration"
  | "dynamic-intake"
  | "summary"
  | "matching"
  | "session-created";

export const workflowSteps = [
  {
    id: "arrival",
    label: "Arrival",
  },
  {
    id: "patient-type",
    label: "Patient Type",
  },
  {
    id: "lookup",
    label: "Lookup",
  },
  {
    id: "registration",
    label: "Registration",
  },
  {
    id: "dynamic-intake",
    label: "Intake",
  },
  {
    id: "summary",
    label: "Summary",
  },
  {
    id: "matching",
    label: "Matching",
  },
  {
    id: "session-created",
    label: "Session",
  },
];
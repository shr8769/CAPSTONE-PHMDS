import {
  Lightbulb,
  AlertTriangle,
  ListChecks,
} from "lucide-react";

import { Card, Badge } from "@/components/ui";

import type {
  Patient,
  IntakeData,
} from "@/types";

interface ClinicalAssistantProps {
  patient: Patient;
  intake: IntakeData;
}

export default function ClinicalAssistant({
  patient,
  intake,
}: ClinicalAssistantProps) {
  const differentialDiagnoses = [
    {
      name: "Eczema",
      consistency: "High",
    },
    {
      name: "Psoriasis",
      consistency: "Moderate",
    },
    {
      name: "Fungal Infection",
      consistency: "Low",
    },
  ];

  const riskFactors: string[] = [];

  if (
    intake.durationUnit
      ?.toLowerCase()
      .includes("month")
  ) {
    riskFactors.push(
      "Chronic skin condition"
    );
  }

  if (intake.fever) {
    riskFactors.push(
      "Associated fever"
    );
  }

  if (
    intake.familyHistory &&
    intake.familyHistory.trim() !== ""
  ) {
    riskFactors.push(
      "Family history present"
    );
  }

  return (
    <Card className="p-4">
      {/* HEADER */}

      <div className="mb-4 flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-amber-500" />

        <h3 className="font-semibold text-slate-900">
          Clinical Assistant
        </h3>
      </div>

      <div className="space-y-4">
        {/* PATIENT */}

        <div className="rounded-lg bg-slate-50 p-3">
          <p className="text-sm font-medium text-slate-700">
            Patient Context
          </p>

          <div className="mt-2 text-sm text-slate-600">
            <p>
              Name:
              {" "}
              {patient.name}
            </p>

            <p>
              Age:
              {" "}
              {patient.age}
            </p>

            <p>
              Gender:
              {" "}
              {patient.gender}
            </p>

            <p>
              Language:
              {" "}
              {patient.language}
            </p>
          </div>
        </div>

        {/* OBSERVED FEATURES */}

        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
            <ListChecks className="h-4 w-4" />
            Observed Features
          </p>

          <div className="flex flex-wrap gap-2">
            {intake.symptoms.map(
              (symptom) => (
                <Badge
                  key={symptom}
                  variant="info"
                >
                  {symptom}
                </Badge>
              )
            )}

            {intake.bodyParts.map(
              (part) => (
                <Badge
                  key={part}
                  variant="outline"
                >
                  {part}
                </Badge>
              )
            )}
          </div>
        </div>

        {/* DIFFERENTIALS */}

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            Suggested Conditions
          </p>

          <div className="space-y-2">
            {differentialDiagnoses.map(
              (item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <span className="text-sm font-medium">
                    {item.name}
                  </span>

                  <Badge
                    variant={
                      item.consistency ===
                      "High"
                        ? "success"
                        : item.consistency ===
                          "Moderate"
                        ? "warning"
                        : "danger"
                    }
                  >
                    {
                      item.consistency
                    }
                  </Badge>
                </div>
              )
            )}
          </div>
        </div>

        {/* RISK FACTORS */}

        {riskFactors.length > 0 && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4" />
              Risk Factors
            </p>

            <ul className="list-inside list-disc text-sm text-rose-700">
              {riskFactors.map(
                (factor) => (
                  <li key={factor}>
                    {factor}
                  </li>
                )
              )}
            </ul>
          </div>
        )}

        {/* EXTRA DATA */}

        <div className="rounded-lg border border-slate-200 p-3">
          <p className="mb-2 text-sm font-medium text-slate-700">
            Intake Notes
          </p>

          <div className="space-y-1 text-sm text-slate-600">
            <p>
              Previous Treatment:
              {" "}
              {intake.previousTreatment ||
                "None"}
            </p>

            <p>
              Allergies:
              {" "}
              {intake.allergies ||
                "None"}
            </p>

            <p>
              Family History:
              {" "}
              {intake.familyHistory ||
                "None"}
            </p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs italic text-slate-500">
        AI suggestions are for
        clinical assistance only.
        Final diagnosis remains
        the responsibility of the
        consulting doctor.
      </p>
    </Card>
  );
}
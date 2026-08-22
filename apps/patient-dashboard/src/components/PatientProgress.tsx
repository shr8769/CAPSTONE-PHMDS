import { CheckCircle, Circle } from "lucide-react";
import { workflowSteps, PatientStage } from "@/types/patientWorkflow";

interface PatientProgressProps {
  currentStage: PatientStage;
}

export default function PatientProgress({
  currentStage,
}: PatientProgressProps) {
  const currentIndex = workflowSteps.findIndex(
    (step) => step.id === currentStage
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="mb-5 text-lg font-semibold text-slate-900">
        Patient Journey
      </h3>

      <div className="space-y-4">
        {workflowSteps.map((step, index) => {
          const completed = index < currentIndex;
          const active = step.id === currentStage;

          return (
            <div
              key={step.id}
              className={`flex items-center gap-3 rounded-xl p-2 ${
                active ? "bg-indigo-50" : ""
              }`}
            >
              {completed ? (
                <CheckCircle className="h-5 w-5 text-emerald-600" />
              ) : (
                <Circle
                  className={`h-5 w-5 ${
                    active
                      ? "text-indigo-600"
                      : "text-slate-300"
                  }`}
                />
              )}

              <span
                className={`text-sm font-medium ${
                  active
                    ? "text-indigo-700"
                    : completed
                    ? "text-emerald-700"
                    : "text-slate-500"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
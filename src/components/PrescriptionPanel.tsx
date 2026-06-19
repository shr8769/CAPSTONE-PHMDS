import { useState } from "react";
import {
  FileText,
  PenTool,
  Plus,
  CheckCircle,
} from "lucide-react";

import { Card, Button, Badge } from "@/components/ui";

import type {
  Medicine,
  Prescription,
} from "@/types";

interface PrescriptionPanelProps {
  onPrescribed: (
    prescription: Prescription
  ) => void;
}

export default function PrescriptionPanel({
  onPrescribed,
}: PrescriptionPanelProps) {
  const [mode, setMode] = useState<
    "digital" | "handwritten"
  >("digital");

  const [medicines, setMedicines] =
    useState<Medicine[]>([]);

  const [saved, setSaved] =
    useState(false);

  const [instructions, setInstructions] =
    useState("");

  const [form, setForm] =
    useState<Medicine>({
      name: "",
      dose: "",
      frequency: "",
      duration: "",
      instructions: "",
    });

  const addMedicine = () => {
    if (
      !form.name ||
      !form.dose ||
      !form.frequency ||
      !form.duration
    ) {
      alert(
        "Please complete medicine details"
      );
      return;
    }

    setMedicines((prev) => [
      ...prev,
      form,
    ]);

    setForm({
      name: "",
      dose: "",
      frequency: "",
      duration: "",
      instructions: "",
    });
  };

  const savePrescription = () => {
    if (medicines.length === 0) {
      alert(
        "Add at least one medicine"
      );
      return;
    }

    const prescription: Prescription =
      {
        id: `RX-${Date.now()}`,

        medicines,

        instructions,

        isDigital:
          mode === "digital",

        followUpDate: undefined,
      };

    setSaved(true);

    onPrescribed(
      prescription
    );
  };

  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold">
          Prescription
        </h3>

        <div className="flex rounded-lg border border-slate-200 p-1">
          <button
            onClick={() =>
              setMode("digital")
            }
            className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs ${
              mode === "digital"
                ? "bg-indigo-100 text-indigo-700"
                : ""
            }`}
          >
            <FileText className="h-3 w-3" />
            Digital
          </button>

          <button
            onClick={() =>
              setMode("handwritten")
            }
            className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs ${
              mode === "handwritten"
                ? "bg-indigo-100 text-indigo-700"
                : ""
            }`}
          >
            <PenTool className="h-3 w-3" />
            Handwritten
          </button>
        </div>
      </div>

      {mode === "digital" ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Medicine"
              value={form.name}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value,
                })
              }
              className="rounded-lg border p-2 text-sm"
            />

            <input
              placeholder="Dose"
              value={form.dose}
              onChange={(e) =>
                setForm({
                  ...form,
                  dose: e.target.value,
                })
              }
              className="rounded-lg border p-2 text-sm"
            />

            <input
              placeholder="Frequency"
              value={form.frequency}
              onChange={(e) =>
                setForm({
                  ...form,
                  frequency:
                    e.target.value,
                })
              }
              className="rounded-lg border p-2 text-sm"
            />

            <input
              placeholder="Duration"
              value={form.duration}
              onChange={(e) =>
                setForm({
                  ...form,
                  duration:
                    e.target.value,
                })
              }
              className="rounded-lg border p-2 text-sm"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Medicine instructions"
            value={
              form.instructions
            }
            onChange={(e) =>
              setForm({
                ...form,
                instructions:
                  e.target.value,
              })
            }
            className="w-full rounded-lg border p-2 text-sm"
          />

          <Button
            variant="outline"
            onClick={addMedicine}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Upload handwritten prescription
          <br />
          OCR extraction placeholder
        </div>
      )}

      {medicines.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold uppercase">
            Added Medicines
          </p>

          {medicines.map(
            (medicine, index) => (
              <div
                key={index}
                className="rounded-lg border bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {medicine.name}
                  </span>

                  <Badge variant="info">
                    {
                      medicine.frequency
                    }
                  </Badge>
                </div>

                <p className="text-sm text-slate-600">
                  {medicine.dose}
                  {" • "}
                  {
                    medicine.duration
                  }
                </p>

                {medicine.instructions && (
                  <p className="text-xs text-slate-500">
                    {
                      medicine.instructions
                    }
                  </p>
                )}
              </div>
            )
          )}
        </div>
      )}

      <div className="mt-4">
        <textarea
          rows={3}
          placeholder="General prescription instructions"
          value={instructions}
          onChange={(e) =>
            setInstructions(
              e.target.value
            )
          }
          className="w-full rounded-lg border p-2 text-sm"
        />
      </div>

      {saved && (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            Prescription Saved
          </div>
        </div>
      )}

      <Button
        className="mt-4 w-full"
        onClick={savePrescription}
      >
        Save Prescription
      </Button>
    </Card>
  );
}
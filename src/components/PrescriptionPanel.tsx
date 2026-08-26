import { useState, useRef, useEffect } from "react";
import {
  FileText,
  PenTool,
  Plus,
  CheckCircle,
  Upload,
  File,
  X,
} from "lucide-react";

import { Card, Button, Badge } from "@/components/ui";

import type {
  Medicine,
  Prescription,
} from "@/types";
import { OcrResult } from "@/utils/geminiOcr";

interface PrescriptionPanelProps {
  onPrescribed: (
    prescription: Prescription
  ) => void;
  externalOcrResult?: OcrResult | null;
}

export default function PrescriptionPanel({
  onPrescribed,
  externalOcrResult
}: PrescriptionPanelProps) {
  const [mode, setMode] = useState<
    "digital" | "handwritten"
  >("digital");
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: string; dataUrl: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    if (externalOcrResult) {
      if (externalOcrResult.medicines.length > 0) {
        setMedicines((prev) => {
          // Combine existing with new, avoiding exact duplicates
          const newMeds = externalOcrResult.medicines
            .filter((nm) => !prev.some((pm) => pm.name === nm.name))
            .map(nm => ({
              name: nm.name,
              dose: nm.dose,
              frequency: nm.freq,
              duration: nm.duration,
              instructions: ""
            }));
          return [...prev, ...newMeds];
        });
      }
      if (externalOcrResult.advice && externalOcrResult.advice !== "N/A") {
        setInstructions((prev) => 
          prev ? prev + "\n" + externalOcrResult.advice : externalOcrResult.advice
        );
      }
    }
  }, [externalOcrResult]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setUploadedFile({
        name: file.name,
        size: `${(file.size / 1024).toFixed(1)} KB`,
        dataUrl: ev.target?.result as string,
      });
    };
    reader.readAsDataURL(file);
  };

  const removeUploadedFile = () => {
    setUploadedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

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
    if (mode === "digital" && medicines.length === 0) {
      alert("Add at least one medicine");
      return;
    }
    
    if (mode === "handwritten" && !uploadedFile) {
      alert("Please upload a prescription image");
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

        uploadedFile: uploadedFile ? { name: uploadedFile.name, dataUrl: uploadedFile.dataUrl } : undefined,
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
            variant="ghost"
            onClick={addMedicine}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 hover:border-indigo-400 hover:bg-indigo-50/30 cursor-pointer transition-all"
          >
            <Upload className="h-8 w-8 mx-auto mb-2 text-slate-400" />
            <p className="font-semibold">Click to upload handwritten prescription</p>
            <p className="text-[10px] text-slate-400 mt-1">Supports JPG, PNG, PDF</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
          {uploadedFile && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <File className="h-8 w-8 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-emerald-800">{uploadedFile.name}</p>
                  <p className="text-[10px] text-emerald-600">{uploadedFile.size}</p>
                </div>
              </div>
              <button onClick={removeUploadedFile} className="p-1 hover:bg-emerald-100 rounded transition-colors cursor-pointer">
                <X className="h-4 w-4 text-emerald-600" />
              </button>
            </div>
          )}
          {uploadedFile?.dataUrl && (
            <div className="rounded-xl overflow-hidden border border-slate-200 max-h-64">
              <img src={uploadedFile.dataUrl} alt="Uploaded prescription" className="w-full h-48 object-contain bg-slate-50" />
            </div>
          )}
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
                className="rounded-lg border border-slate-700 bg-slate-900/50 p-3"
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

                <p className="text-sm text-slate-400">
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
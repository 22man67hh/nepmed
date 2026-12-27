import React, { useEffect, useState } from "react";
import { Plus, AlertCircle, Edit3, GraduationCap, Trash2, X } from "lucide-react";
import type { Exam } from "../../types";
import ExamImage from "../ExamImage";
import { adminAuthHeaders } from "../../adminApi";

interface ExamsTabProps {
  dbExams: Exam[];
  fetchExams: () => Promise<void>;
  setMessage: (msg: string) => void;
}

const emptyExamForm = { name: "", description: "", status: "active" };
const maxImageSize = 2 * 1024 * 1024;

export const ExamsTab: React.FC<ExamsTabProps> = ({
  dbExams,
  fetchExams,
  setMessage
}) => {
  // Modal / Form States
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [examForm, setExamForm] = useState(emptyExamForm);
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!image) {
      setPreviewUrl(undefined);
      return;
    }

    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const closeExamModal = () => {
    setShowExamModal(false);
    setImage(null);
    setSaveError("");
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null;
    if (file && file.size > maxImageSize) {
      event.currentTarget.value = "";
      setImage(null);
      setSaveError("Choose an exam image that is 2 MB or smaller.");
      return;
    }

    setImage(file);
    setSaveError("");
  };

  const handleExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !examForm.name.trim()) return;

    setSaveError("");
    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.set("name", examForm.name.trim());
      formData.set("description", examForm.description);
      formData.set("status", examForm.status);
      if (image) formData.set("image", image);
      if (editingExam) formData.set("_method", "PUT");

      const res = await fetch(editingExam ? `/api/exams/${editingExam.id}` : "/api/exams", {
        method: "POST",
        headers: adminAuthHeaders(),
        body: formData
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.status) {
        setSaveError(data?.errors?.image?.[0] || data?.message || "Failed to save exam.");
        return;
      }

      await fetchExams();
      setMessage(editingExam ? "Exam updated successfully in database!" : "Exam created successfully in database!");
      closeExamModal();
    } catch (error) {
      console.error("Exam save error:", error);
      setSaveError("Failed to save exam to database.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditExamClick = (exam: Exam) => {
    setEditingExam(exam);
    setExamForm({
      name: exam.name,
      description: exam.description || "",
      status: exam.status || "active"
    });
    setShowExamModal(true);
  };

  const handleDeleteExam = async (id: Exam["id"]) => {
    if (window.confirm("Are you sure you want to delete this Exam from the database?")) {
      try {
        const res = await fetch(`/api/exams/${id}`, {
          method: "DELETE",
          headers: adminAuthHeaders()
        });
        if (res.ok) {
          setMessage("Exam deleted successfully from database!");
          fetchExams();
        }
      } catch (error) {
        console.error("Exam delete error:", error);
        setMessage("Failed to delete exam.");
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 font-sans">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Board Exams List</h3>
          <p className="text-xs text-slate-400 mt-0.5">Manage live board configurations and entrance schemas</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingExam(null);
            setExamForm(emptyExamForm);
            setShowExamModal(true);
          }}
          className="admin-button-primary font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-violet-600/10"
        >
          <Plus className="w-4 h-4" />
          <span>Create Exam</span>
        </button>
      </div>

      {dbExams.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 border-dashed p-10 rounded-2xl text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-400">No exams registered in database.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {dbExams.map((exam) => (
            <div key={exam.id} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-violet-500" />
              <div className="space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-3">
                    <ExamImage
                      image={exam.image}
                      className="size-12 shrink-0 rounded-lg object-cover"
                      fallback={<GraduationCap aria-hidden="true" className="size-7 shrink-0 text-violet-400" />}
                    />
                    <h4 className="font-bold text-sm text-white">{exam.name}</h4>
                  </div>
                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                    exam.status === "active" ? "bg-violet-500/15 text-violet-400" : "bg-slate-800 text-slate-400"
                  }`}>
                    {exam.status || "active"}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{exam.description || "No description provided."}</p>
                <p className="text-[10px] font-mono text-slate-500">Slug: {exam.slug}</p>
              </div>

              <div className="flex gap-2 justify-end border-t border-slate-800/60 pt-4 mt-4">
                <button
                  type="button"
                  onClick={() => handleEditExamClick(exam)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg transition-colors cursor-pointer"
                  title="Edit Exam"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteExam(exam.id)}
                  className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors cursor-pointer"
                  title="Delete Exam"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* EXAMS CREATE/EDIT MODAL */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <form onSubmit={handleExamSubmit} className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-full overflow-y-auto rounded-2xl p-6 shadow-2xl space-y-4 text-slate-100 font-sans">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {editingExam ? "✏️ Edit Target Exam" : "➕ Create Target Exam"}
              </h3>
              <button
                type="button"
                onClick={closeExamModal}
                disabled={isSaving}
                aria-label="Close exam form"
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <fieldset disabled={isSaving} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Exam Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. IOM Entrance Board"
                  value={examForm.name}
                  onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3.5 text-white text-xs placeholder-slate-700 focus:outline-none focus:border-violet-500 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exam-image" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Exam image
                </label>
                <ExamImage
                  image={previewUrl || editingExam?.image}
                  className="h-24 w-full rounded-lg border border-slate-800 bg-slate-950 object-contain"
                />
                <input
                  id="exam-image"
                  type="file"
                  accept=".jpg,.jpeg,.png,.gif"
                  aria-describedby="exam-image-help"
                  onChange={handleImageChange}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-300 file:mr-3 file:cursor-pointer file:bg-slate-800 file:px-3 file:py-2 file:font-semibold file:text-slate-300"
                />
                <p id="exam-image-help" className="text-xs text-slate-400">
                  Optional. JPEG, PNG, or GIF up to 2 MB.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Description</label>
                <textarea
                  placeholder="e.g. Licensing guidelines and general preparatory modules."
                  value={examForm.description}
                  onChange={(e) => setExamForm({ ...examForm, description: e.target.value })}
                  className="w-full h-24 bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-white text-xs placeholder-slate-700 focus:outline-none focus:border-violet-500 resize-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</label>
                <select
                  value={examForm.status}
                  onChange={(e) => setExamForm({ ...examForm, status: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3.5 text-white text-xs focus:outline-none focus:border-violet-500 cursor-pointer"
                >
                  <option value="active" className="bg-slate-950 text-white">Active</option>
                  <option value="inactive" className="bg-slate-950 text-white">Inactive</option>
                </select>
              </div>
            </fieldset>

            {saveError && <p role="alert" className="text-xs text-red-400">{saveError}</p>}

            <div className="flex gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={closeExamModal}
                disabled={isSaving}
                className="flex-1 bg-slate-800 hover:bg-slate-755 text-white font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 admin-button-primary font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? "Saving…" : editingExam ? "Save Changes" : "Create Exam"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

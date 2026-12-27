import React, { useState, useMemo } from "react";
import { adminAuthHeaders } from "../../adminApi";
import { Plus, AlertCircle, Edit3, Trash2, X, Search, Filter, RefreshCw } from "lucide-react";
import type { Exam } from "../../types";

interface SubjectExam extends Exam {
  pivot: { weight: string | number | null };
}

interface AdminSubject {
  uuid: string;
  name: string;
  code?: string | null;
  slug?: string | null;
  status?: "active" | "inactive";
  exam_id?: Exam["id"] | null;
  weight?: string | number | null;
  exams?: SubjectExam[];
}

const emptySubjectForm = { name: "", status: "active" };

function getSubjectExams(subject: AdminSubject, exams: Exam[]): SubjectExam[] {
  if (subject.exams?.length) return subject.exams;
  const legacyExam = exams.find((exam) => String(exam.id) === String(subject.exam_id));
  return legacyExam ? [{ ...legacyExam, pivot: { weight: subject.weight ?? null } }] : [];
}

interface SubjectsTabProps {
  dbSubjects: AdminSubject[];
  dbExams: Exam[];
  dbTopics: any[];
  fetchSubjects: () => Promise<void>;
  fetchTopics: () => Promise<void>;
  setMessage: (msg: string) => void;
}

export const SubjectsTab: React.FC<SubjectsTabProps> = ({
  dbSubjects,
  dbExams,
  dbTopics,
  fetchSubjects,
  fetchTopics,
  setMessage
}) => {
  // Modal / Form States for Subject CRUD
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<AdminSubject | null>(null);
  const [subjectForm, setSubjectForm] = useState(emptySubjectForm);
  const [examWeights, setExamWeights] = useState<Record<string, string>>({});
  const [examToAdd, setExamToAdd] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const availableExams = dbExams.filter((exam) => !(String(exam.id) in examWeights));

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [filterExamId, setFilterExamId] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // Expanded Subject Topics State
  const [expandedSubjectUuid, setExpandedSubjectUuid] = useState<string | null>(null);
  const [localTopics, setLocalTopics] = useState<any[]>([]);

  // Filtered subjects logic
  const filteredSubjects = useMemo(() => {
    return dbSubjects.filter((sub) => {
      // Search Query Match (Name or Slug)
      const matchesSearch =
        sub.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sub.slug?.toLowerCase().includes(searchQuery.toLowerCase());

      // Exam Filter Match
      const matchesExam =
        filterExamId === "all" ||
        getSubjectExams(sub, dbExams).some((exam) => String(exam.id) === filterExamId);

      // Status Filter Match
      const matchesStatus =
        filterStatus === "all" || (sub.status || "active") === filterStatus;

      return matchesSearch && matchesExam && matchesStatus;
    });
  }, [dbSubjects, dbExams, searchQuery, filterExamId, filterStatus]);

  const openSubjectForm = (subject: AdminSubject | null) => {
    setEditingSubject(subject);
    setSubjectForm(subject ? { name: subject.name, status: subject.status ?? "active" } : emptySubjectForm);
    setExamWeights(Object.fromEntries(
      subject ? getSubjectExams(subject, dbExams).map((exam) => [String(exam.id), String(exam.pivot.weight ?? "")]) : []
    ));
    setExamToAdd("");
    setSaveError("");
    setShowSubjectModal(true);
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = subjectForm.name.trim();
    if (isSaving || !name) return;

    const randSuffix = Math.floor(Math.random() * 100000).toString();
    const cleanPrefix = name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5);
    const code = editingSubject?.code || cleanPrefix + randSuffix;
    const token = localStorage.getItem("nepmed_auth_token");
    const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
    if (token) headers.set("Authorization", `Bearer ${token}`);

    setSaveError("");
    setIsSaving(true);
    try {
      const res = await fetch(editingSubject ? `/api/subjects/${editingSubject.uuid}` : "/api/subjects", {
        method: editingSubject ? "PUT" : "POST",
        headers,
        body: JSON.stringify({
          name,
          code,
          status: subjectForm.status,
          exam_assignments: Object.entries(examWeights).map(([exam_id, weight]) => ({
            exam_id,
            weight: weight === "" ? null : weight
          }))
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.status) {
        const errors = data?.errors as Record<string, string[]> | undefined;
        setSaveError(Object.values(errors ?? {})[0]?.[0] || data?.message || "Failed to save subject.");
        return;
      }

      await fetchSubjects();
      setMessage(editingSubject ? "Subject updated successfully!" : "Subject created successfully!");
      setShowSubjectModal(false);
    } catch (error) {
      console.error("Subject save error:", error);
      setSaveError("Failed to save subject.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSubject = async (uuid: string) => {
    if (window.confirm("Are you sure you want to delete this Subject from database?")) {
      try {
        const res = await fetch(`/api/subjects/${uuid}`, {
          method: "DELETE",
          headers: adminAuthHeaders()
        });
        if (res.ok) {
          setMessage("Subject deleted successfully from database!");
          fetchSubjects();
        }
      } catch (error) {
        console.error("Subject delete error:", error);
        setMessage("Failed to delete subject.");
      }
    }
  };

  // Expand / Toggle Managing Topics of a Subject
  const handleToggleExpand = (subjectUuid: string) => {
    if (expandedSubjectUuid === subjectUuid) {
      setExpandedSubjectUuid(null);
      setLocalTopics([]);
    } else {
      setExpandedSubjectUuid(subjectUuid);
      const existing = dbTopics.filter(t => t.subject_id === subjectUuid);
      setLocalTopics(existing.map(t => ({
        id: t.id,
        name: t.name,
        weight: String(t.weight || 0),
        icon: t.icon || "tag"
      })));
    }
  };

  const handleAddTopicRow = () => {
    setLocalTopics([...localTopics, { name: "", weight: "0", icon: "tag" }]);
  };

  const handleUpdateTopicField = (idx: number, field: string, val: string) => {
    const updated = [...localTopics];
    updated[idx] = { ...updated[idx], [field]: val };
    setLocalTopics(updated);
  };

  const handleRemoveTopicRow = (idx: number) => {
    setLocalTopics(localTopics.filter((_, i) => i !== idx));
  };

  const handleSaveTopics = async (subjectUuid: string) => {
    if (localTopics.some(t => !t.name.trim())) {
      alert("All topics must have a name.");
      return;
    }

    try {
      const res = await fetch("/api/topics/bulk", {
        method: "POST",
        headers: adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          subject_id: subjectUuid,
          topics: localTopics.map(t => ({
            id: t.id || null,
            name: t.name,
            weight: parseFloat(t.weight) || 0,
            icon: t.icon || "tag"
          }))
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.status) {
          setMessage("Topics synchronized successfully in database!");
          await fetchTopics();
          if (data.topics) {
            setLocalTopics(data.topics.map((t: any) => ({
              id: t.id,
              name: t.name,
              weight: String(t.weight || 0),
              icon: t.icon || "tag"
            })));
          }
        }
      } else {
        setMessage("Failed to save topics.");
      }
    } catch (e) {
      console.error(e);
      setMessage("Error saving topics.");
    }
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setFilterExamId("all");
    setFilterStatus("all");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 font-sans">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Course Subjects</h3>
          <p className="text-xs text-slate-400 mt-0.5">Manage subject directories linked to target board exams</p>
        </div>
        <button
          type="button"
          onClick={() => openSubjectForm(null)}
          className="admin-button-primary font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg shadow-violet-600/10 shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="flex flex-col md:flex-row items-center gap-3 w-full">
          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject or slug..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors font-sans"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Exam Filter Dropdown */}
          <div className="relative w-full md:w-56">
            <select
              value={filterExamId}
              onChange={(e) => setFilterExamId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-violet-500 cursor-pointer font-sans appearance-none"
            >
              <option value="all">All Board Exams</option>
              {dbExams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.name}
                </option>
              ))}
            </select>
            <Filter className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status Filter Dropdown */}
          <div className="relative w-full md:w-40">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-violet-500 cursor-pointer font-sans appearance-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
            <Filter className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Reset Filters Button */}
          {(searchQuery || filterExamId !== "all" || filterStatus !== "all") && (
            <button
              onClick={handleResetFilters}
              className="text-xs text-violet-400 hover:text-violet-300 font-bold flex items-center gap-1 transition-colors px-2 py-1 shrink-0 cursor-pointer"
              title="Reset Filters"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Counter Badge */}
        <div className="text-[11px] font-semibold text-slate-400 shrink-0 self-end md:self-center font-mono">
          Showing <span className="text-violet-400 font-bold">{filteredSubjects.length}</span> of {dbSubjects.length}
        </div>
      </div>

      {dbSubjects.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 border-dashed p-10 rounded-2xl text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-400">No subjects created in database.</p>
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 p-10 rounded-2xl text-center space-y-3">
          <Search className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-400">No subjects match your selected filters or search query.</p>
          <button
            onClick={handleResetFilters}
            className="text-xs text-violet-400 hover:underline font-bold"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden shadow-lg overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-950 border-b border-slate-800 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <th className="py-4 px-6">Subject Name</th>
                <th className="py-4 px-6">Exam Weights</th>
                <th className="py-4 px-6">Slug</th>
                <th className="py-4 px-6 text-center">Status</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredSubjects.map((sub) => {
                const assignedExams = getSubjectExams(sub, dbExams);
                const subjectTopics = dbTopics.filter(t => t.subject_id === sub.uuid);
                const isExpanded = expandedSubjectUuid === sub.uuid;
                
                return (
                  <React.Fragment key={sub.uuid}>
                    <tr className="hover:bg-slate-800/20 transition-colors border-b border-slate-800/60">
                      <td className="py-4 px-6 font-semibold text-white flex items-center gap-2">
                        <span className="text-violet-400 text-xs">📚</span>
                        <span>{sub.name}</span>
                      </td>
                      <td className="py-4 px-6 text-slate-300">
                        {assignedExams.length === 0 ? "Unassigned" : (
                          <ul className="space-y-1">
                            {assignedExams.map((exam) => (
                              <li key={exam.id} className="flex items-center justify-between gap-3">
                                <span>{exam.name}</span>
                                <span className="font-mono">{exam.pivot.weight ?? "—"}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-4 px-6 font-mono text-slate-500">
                        {sub.slug}
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          sub.status === "active" ? "bg-violet-500/15 text-violet-400" : "bg-slate-800 text-slate-400"
                        }`}>
                          {sub.status || "active"}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex gap-2 justify-end items-center">
                          {/* Manage Topics Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleExpand(sub.uuid)}
                            aria-expanded={isExpanded}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                              isExpanded 
                                ? "admin-button-primary border-violet-500"
                                : "bg-slate-850 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white"
                            }`}
                          >
                            <span>🏷️ Manage Topics ({subjectTopics.length})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openSubjectForm(sub)}
                            aria-label={`Edit ${sub.name}`}
                            className="p-1.5 bg-slate-800 hover:bg-slate-755 text-slate-300 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubject(sub.uuid)}
                            className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    
                    {isExpanded && (
                      <tr className="bg-slate-950/60 border-t border-b border-slate-850">
                        <td colSpan={5} className="p-5">
                          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 animate-in slide-in-from-top-2 duration-150 text-slate-200">
                            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                              <div>
                                <h4 className="text-xs font-bold text-violet-400 uppercase tracking-wider">
                                  Syllabus Topics for: {sub.name}
                                </h4>
                                <p className="text-[10px] text-slate-400 mt-0.5">Add, edit, or remove multiple topics in bulk below. Click Save to apply changes.</p>
                              </div>
                              <button
                                type="button"
                                onClick={handleAddTopicRow}
                                className="admin-button-primary font-bold px-3 py-1.5 rounded-lg text-[10px] flex items-center gap-1 transition-colors cursor-pointer shadow"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Topic Row</span>
                              </button>
                            </div>

                            {localTopics.length === 0 ? (
                              <div className="text-center py-6 text-slate-500 text-xs italic">
                                No topics defined. Click "Add Topic Row" to configure topics.
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="grid grid-cols-12 gap-3 text-[10px] font-bold text-slate-500 uppercase px-2">
                                  <div className="col-span-5">Topic Name</div>
                                  <div className="col-span-3">Weight (%)</div>
                                  <div className="col-span-3">Icon Key</div>
                                  <div className="col-span-1 text-center">Delete</div>
                                </div>
                                
                                {localTopics.map((topic, index) => (
                                  <div key={index} className="grid grid-cols-12 gap-3 items-center bg-slate-950 border border-slate-850 p-2 rounded-xl">
                                    <div className="col-span-5">
                                      <input
                                        type="text"
                                        value={topic.name}
                                        onChange={(e) => handleUpdateTopicField(index, "name", e.target.value)}
                                        placeholder="e.g. Thermodynamics"
                                        className="w-full bg-transparent border-0 text-xs text-white focus:outline-none focus:ring-1 focus:ring-violet-500 rounded p-1"
                                      />
                                    </div>
                                    <div className="col-span-3">
                                      <input
                                        type="number"
                                        step="0.1"
                                        value={topic.weight}
                                        onChange={(e) => handleUpdateTopicField(index, "weight", e.target.value)}
                                        placeholder="e.g. 5.5"
                                        className="w-full bg-transparent border-0 text-xs text-white focus:outline-none focus:ring-1 focus:ring-violet-500 rounded p-1 font-mono"
                                      />
                                    </div>
                                    <div className="col-span-3">
                                      <input
                                        type="text"
                                        value={topic.icon}
                                        onChange={(e) => handleUpdateTopicField(index, "icon", e.target.value)}
                                        placeholder="e.g. tag"
                                        className="w-full bg-transparent border-0 text-xs text-white focus:outline-none focus:ring-1 focus:ring-violet-500 rounded p-1 font-mono"
                                      />
                                    </div>
                                    <div className="col-span-1 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveTopicRow(index)}
                                        className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-500/10 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex gap-2 justify-end border-t border-slate-800/60 pt-3 mt-2">
                              <button
                                type="button"
                                onClick={() => setExpandedSubjectUuid(null)}
                                className="bg-slate-800 hover:bg-slate-755 text-slate-300 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                              >
                                Close Editor
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveTopics(sub.uuid)}
                                className="admin-button-success font-bold px-4 py-1.5 rounded-lg text-xs cursor-pointer shadow"
                              >
                                Save Topics List
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* SUBJECTS CREATE/EDIT MODAL */}
      {showSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-955/80 backdrop-blur-sm animate-in fade-in duration-200">
          <form onSubmit={handleSubjectSubmit} className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-full overflow-y-auto rounded-2xl p-6 shadow-2xl space-y-4 text-slate-100 font-sans">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {editingSubject ? "✏️ Edit Subject" : "➕ Add Subject"}
              </h3>
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                disabled={isSaving}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4 animate-none" />
              </button>
            </div>

            <fieldset disabled={isSaving} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="subject-name" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Subject Name</label>
                <input
                  id="subject-name"
                  type="text"
                  required
                  placeholder="e.g. Pathology"
                  value={subjectForm.name}
                  onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3.5 text-white text-xs placeholder-slate-700 focus:outline-none focus:border-violet-500 transition-colors"
                />
              </div>

              <section aria-labelledby="subject-exam-weights" className="space-y-2">
                <h4 id="subject-exam-weights" className="text-xs font-bold text-slate-200">Exam weights</h4>
                <p className="text-xs text-slate-400">Add each exam that uses this subject. Leave a weight blank if it is unset.</p>
                {Object.entries(examWeights).map(([examId, weight]) => {
                  const examName = dbExams.find((exam) => String(exam.id) === examId)?.name ?? `Exam ${examId}`;
                  return (
                    <div key={examId} className="flex items-center gap-2 rounded-xl border border-slate-800 p-2">
                      <label htmlFor={`exam-weight-${examId}`} className="flex-1 text-xs text-slate-200">
                        {examName}
                      </label>
                      <input
                        id={`exam-weight-${examId}`}
                        aria-label={`Weight for ${examName}`}
                        type="number"
                        min="0"
                        max="999.99"
                        step="0.01"
                        placeholder="Weight"
                        value={weight}
                        onChange={(e) => setExamWeights({ ...examWeights, [examId]: e.target.value })}
                        className="w-24 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${examName}`}
                        onClick={() => {
                          const remaining = { ...examWeights };
                          delete remaining[examId];
                          setExamWeights(remaining);
                        }}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  );
                })}
                {availableExams.length > 0 && (
                  <div className="flex gap-2">
                    <select
                      aria-label="Exam to add"
                      value={examToAdd}
                      onChange={(e) => setExamToAdd(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200"
                    >
                      <option value="">Select an exam</option>
                      {availableExams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={!examToAdd}
                      onClick={() => {
                        setExamWeights({ ...examWeights, [examToAdd]: "" });
                        setExamToAdd("");
                      }}
                      className="rounded-xl bg-slate-800 px-3 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                      Add exam
                    </button>
                  </div>
                )}
                {dbExams.length === 0 && <p className="text-xs text-slate-400">Create an exam in the Exams tab to assign it here.</p>}
              </section>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">Status</label>
                <select
                  value={subjectForm.status}
                  onChange={(e) => setSubjectForm({ ...subjectForm, status: e.target.value })}
                  className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3.5 text-white text-xs focus:outline-none focus:border-violet-500 cursor-pointer font-sans"
                >
                  <option value="active" className="bg-slate-955 text-white">Active</option>
                  <option value="inactive" className="bg-slate-955 text-white">Inactive</option>
                </select>
              </div>
            </fieldset>

            {saveError && <p role="alert" className="text-xs text-rose-400">{saveError}</p>}

            <div className="flex gap-3 pt-4 border-t border-slate-800 font-sans">
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                disabled={isSaving}
                className="flex-1 bg-slate-800 hover:bg-slate-755 text-white font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 admin-button-primary font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer font-sans"
              >
                {isSaving ? "Saving…" : editingSubject ? "Save Changes" : "Create Subject"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
